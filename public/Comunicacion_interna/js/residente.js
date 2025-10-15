import { CI } from './api.js';
import { toast, escapeHTML, fmtDate, loadAndRender } from './ui.js';

// MURO
const listAnuncios = document.getElementById('listAnuncios');
const reloadAnuncios = document.getElementById('reloadAnuncios');
async function cargarAnuncios() {
  listAnuncios.innerHTML = '<li class="item">Cargando…</li>';
  try {
    const { data } = await CI.listAnuncios();
    if (!data?.length) return (listAnuncios.innerHTML = '<li class="item">Sin anuncios</li>');
    listAnuncios.innerHTML = '';
    for (const a of data) {
      const li = document.createElement('li');
      li.className = 'item';
      li.innerHTML = `
        <div><strong>${escapeHTML(a.titulo)}</strong></div>
        <div class="meta">${fmtDate(a.created_at)} · ${escapeHTML(a.autor_nombre || 'Administración')}</div>
        <div>${escapeHTML(a.texto || '')}</div>
      `;
      listAnuncios.appendChild(li);
    }
  } catch (e) {
    listAnuncios.innerHTML = `<li class="item">Error: ${escapeHTML(e.message)}</li>`;
  }
}
reloadAnuncios.addEventListener('click', cargarAnuncios);

// BUZÓN
// ------ MIS QUEJAS ------
const listMisQuejas = document.getElementById('listMisQuejas');
const reloadMisQuejas = document.getElementById('reloadMisQuejas');

async function cargarMisQuejas(){
  if (!listMisQuejas) return;
  listMisQuejas.innerHTML = '<li class="item">Cargando…</li>';
  try{
    const { data } = await CI.listMisQuejas(); // requiere req.user.id en backend
    if (!data?.length) {
      listMisQuejas.innerHTML = '<li class="item">Aún no registraste quejas</li>';
      return;
    }
    listMisQuejas.innerHTML = '';
    for (const q of data) {
      const li = document.createElement('li');
      li.className = 'item';

      // cargar respuestas al abrir
      li.innerHTML = `
        <div class="row" style="justify-content:space-between">
          <div><strong>${escapeHTML(q.asunto)}</strong></div>
          <span class="meta">${fmtDate(q.created_at)}</span>
        </div>
        <div>${escapeHTML(q.descripcion || '')}</div>
        <details style="margin-top:6px">
          <summary>Ver respuestas del administrador</summary>
          <div class="resps">Cargando respuestas…</div>
        </details>
      `;
      const details = li.querySelector('details');
      const box = li.querySelector('.resps');
      details.addEventListener('toggle', async (ev) => {
        if (ev.target.open) {
          try {
            const { data: resp } = await CI.listRespuestas(q.id);
            if (!resp?.length) {
              box.innerHTML = '<div class="meta">Aún sin respuestas</div>';
            } else {
              box.innerHTML = resp.map(r => `
                <div class="item" style="padding:8px">
                  <div>${escapeHTML(r.respuesta)}</div>
                  <div class="meta">${escapeHTML(r.admin_nombre || 'Admin')} · ${fmtDate(r.created_at)}</div>
                </div>
              `).join('');
            }
          } catch (e) {
            box.innerHTML = `<div class="meta">Error cargando respuestas</div>`;
          }
        }
      }, { once: true });

      listMisQuejas.appendChild(li);
    }
  }catch(e){
    if (e.status === 401) {
      listMisQuejas.innerHTML = `
        <li class="item">
          Necesitas iniciar sesión para ver tu historial de quejas.
          <div class="meta">Si ya iniciaste sesión en otra pestaña, recarga esta página.</div>
        </li>`;
    } else {
      listMisQuejas.innerHTML = `<li class="item">Error: ${escapeHTML(e.message)}</li>`;
    }
  }
}
reloadMisQuejas?.addEventListener('click', cargarMisQuejas);
// Envio de Quejas
const quejaAsunto = document.getElementById('quejaAsunto');
const quejaDesc = document.getElementById('quejaDesc');
document.getElementById('btnEnviarQueja').addEventListener('click', async ()=>{
  if (!quejaAsunto.value.trim() || !quejaDesc.value.trim()) return toast('Completa asunto y descripción');

  await CI.createQueja({ 
    asunto: quejaAsunto.value.trim(), 
    descripcion: quejaDesc.value.trim() 
  });
  quejaAsunto.value=''; quejaDesc.value='';
  toast('Queja enviada');

  cargarMisQuejas();
});
cargarMisQuejas();

// VOTACIONES

// Genera/lee un token persistente para voto anónimo por dispositivo
function getVoterToken() {
  const key = 'ci_voter_token';
  let t = localStorage.getItem(key);
  if (!t) {
    t = (crypto?.randomUUID?.() || String(Math.random()).slice(2)) + String(Date.now());
    localStorage.setItem(key, t);
  }
  return t;
}

const listVotaciones = document.getElementById('listVotaciones');
const reloadVotos = document.getElementById('reloadVotos');
async function cargarVotaciones(){
  listVotaciones.innerHTML = '<li class="item">Cargando…</li>';
  try{
    const { data } = await CI.listVotaciones();
    if (!data?.length) return (listVotaciones.innerHTML = '<li class="item">No hay votaciones</li>');
    listVotaciones.innerHTML = '';
    for (const v of data) {
      const li = document.createElement('li');
      li.className = 'item';

      // Si NO está publicada, el residente NO ve resultados, solo opciones para votar
      if (!v.published) {
        const opts = (v.opciones || []).map(o => `
          <label class="row" style="justify-content:space-between">
            <span>${escapeHTML(o.texto)}</span>
            <button class="btn-ghost" data-v="${v.id}" data-o="${o.id}">Votar</button>
          </label>`).join('');
        li.innerHTML = `
          <div><strong>${escapeHTML(v.titulo)}</strong></div>
          <div class="meta">${fmtDate(v.created_at)} · <span class="pill warn">Resultados ocultos</span></div>
          ${opts}
        `;
        li.querySelectorAll('[data-v]').forEach(btn=>{
          btn.addEventListener('click', async ()=>{
            try{
              await CI.votar(btn.dataset.v, btn.dataset.o, getVoterToken());
              toast('Voto registrado');
              cargarVotaciones();
            }catch(e){
              toast(e.message || 'No se pudo votar');
            }
          });
        });
      } else {
        // Publicada: mostrar resultados (sin botones de votar)
        const opcionesHtml = (v.opciones || []).map(o=>{
          const pct = v.total ? Math.round((o.votos / v.total) * 100) : 0;
          return `<div class="row" style="justify-content:space-between">
            <div>${escapeHTML(o.texto)}</div>
            <span class="pill">${o.votos} votos · ${pct}%</span>
          </div>`;
        }).join('');
        li.innerHTML = `
          <div><strong>${escapeHTML(v.titulo)}</strong></div>
          <div class="meta">${fmtDate(v.created_at)} · <span class="pill success">Resultados publicados</span></div>
          ${opcionesHtml}
        `;
      }

      listVotaciones.appendChild(li);
    }
  }catch(e){
    listVotaciones.innerHTML = `<li class="item">Error: ${escapeHTML(e.message)}</li>`;
  }
}
reloadVotos.addEventListener('click', cargarVotaciones);

// CHAT
const chatBox = document.getElementById('chatBox');
const chatMsg = document.getElementById('chatMsg');
const btnSendChat = document.getElementById('btnSendChat');

function renderMsg(m){
  const div = document.createElement('div');
  div.className = 'bubble';
  if (m.rol === 'residente') div.classList.add('me');
  div.innerHTML = `${escapeHTML(m.texto)}
    <div class="time">${escapeHTML(m.autor || 'Residente')} · ${fmtDate(m.created_at)}</div>`;
  chatBox.appendChild(div);
  chatBox.scrollTop = chatBox.scrollHeight;
}

async function loadChat(){
  try{
    const { data } = await CI.listMensajes();
    chatBox.innerHTML = '';
    data?.forEach(renderMsg);
  }catch(e){
    chatBox.innerHTML = `<div class="bubble">Error cargando chat</div>`;
  }
}
btnSendChat.addEventListener('click', async ()=>{
  const text = chatMsg.value.trim(); if(!text) return;
  await CI.sendMensaje({ texto: text, rol:'residente' });
  chatMsg.value='';
  loadChat();
});

//CALENDARIO
function getDeviceToken(){
  const k='ci_device_token';
  let t = localStorage.getItem(k);
  if(!t){ t=(crypto?.randomUUID?.() || String(Math.random()).slice(2))+Date.now(); localStorage.setItem(k,t); }
  return t;
}

const calGridResident = document.getElementById('calGridResident');
if (calGridResident) {
  let cursor = new Date();
  const title = document.getElementById('rcalTitle');
  const fTipo = document.getElementById('rfTipo');

  async function refresh(){
    title.textContent = cursor.toLocaleString('es-BO', { month:'long', year:'numeric' });
    await loadAndRender(calGridResident, 'resident', cursor, { tipo: fTipo.value || undefined });
  }

  document.getElementById('rcalPrev').addEventListener('click', ()=>{ cursor.setMonth(cursor.getMonth()-1); refresh(); });
  document.getElementById('rcalNext').addEventListener('click', ()=>{ cursor.setMonth(cursor.getMonth()+1); refresh(); });
  fTipo.addEventListener('change', refresh);

  // --- Modal de detalle + RSVP ---
  const back = document.getElementById('rEvtModalBack');
  const m = {
    id: null,
    title: document.getElementById('rEvtTitle'),
    when: document.getElementById('rEvtWhen'),
    where: document.getElementById('rEvtWhere'),
    desc: document.getElementById('rEvtDesc'),
/*     btnYes: document.getElementById('rEvtYes'),
    btnNo: document.getElementById('rEvtNo'),
    btnMaybe: document.getElementById('rEvtMaybe'), */
    btnClose: document.getElementById('rEvtClose')
  };
  function open(e){
    m.id = e.id;
    m.title.textContent = e.titulo || 'Evento';
    m.when.textContent = `${fmtDate(e.occ_start)}${e.occ_end ? ' — ' + fmtDate(e.occ_end) : ''} ${e.all_day ? '(todo el día)' : ''}`;
    m.where.textContent = e.location ? `Lugar: ${e.location}` : ' ';
    m.desc.innerHTML = escapeHTML(e.descripcion || e.description || '');
    back.classList.add('show');
  }
  function close(){ back.classList.remove('show'); }
  m.btnClose.addEventListener('click', close);
  back.addEventListener('click', (ev)=>{ if (ev.target === back) close(); });

  async function rsvp(status){
    await CI.rsvpEvento(m.id, status, getDeviceToken());
    toast('Respuesta registrada');
    close();
  }
/*   m.btnYes.addEventListener('click', ()=>rsvp('yes'));
  m.btnNo.addEventListener('click', ()=>rsvp('no'));
  m.btnMaybe.addEventListener('click', ()=>rsvp('maybe')); */

  // Click en evento → abrir modal
  calGridResident.addEventListener('event:click', (ev)=> open(ev.detail));

  refresh();
}


// Init
cargarAnuncios();
cargarVotaciones();
loadChat();
setInterval(loadChat, 5000);
