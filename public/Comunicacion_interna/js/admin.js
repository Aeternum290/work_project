import { CI } from './api.js';
import { toast, escapeHTML, fmtDate, loadAndRender } from './ui.js';

// ANUNCIOS
const listAnuncios = document.getElementById('listAnuncios');
const formAnuncio = document.getElementById('formAnuncio');
const anuncioTitulo = document.getElementById('anuncioTitulo');
const anuncioTexto = document.getElementById('anuncioTexto');
const reloadAnuncios = document.getElementById('reloadAnuncios');

async function cargarAnuncios() {
  listAnuncios.innerHTML = '<li class="item">Cargando…</li>';
  try {
    const { data } = await CI.listAnuncios();
    listAnuncios.innerHTML = '';
    if (!data?.length) {
      listAnuncios.innerHTML = '<li class="item">No hay anuncios publicados</li>';
      return;
    }
    for (const a of data) {
        const li = document.createElement('li');
        li.className = 'item';
        li.innerHTML = `
            <div><strong class="view-t">${escapeHTML(a.titulo)}</strong></div>
            <div class="meta view-m">${fmtDate(a.created_at)} · ${escapeHTML(a.autor_nombre || 'Admin')}</div>
            <div class="view-x">${escapeHTML(a.texto || '')}</div>

            <!-- Formulario inline oculto para editar -->
            <div class="edit" style="display:none">
            <div class="row"><input class="e-titulo" type="text" value="${escapeHTML(a.titulo)}" /></div>
            <textarea class="e-texto">${escapeHTML(a.texto || '')}</textarea>
            <div class="row" style="justify-content:flex-end; gap:8px; margin-top:6px">
                <button class="btn-ghost btn-cancel">Cancelar</button>
                <button class="btn btn-save">Guardar</button>
            </div>
            </div>

            <div class="row" style="justify-content:flex-end; gap:8px; margin-top:6px">
            <button class="btn-ghost btn-edit">Editar</button>
            <button class="btn-ghost btn-del">Eliminar</button>
            </div>
        `;

        // Acciones
        const btnDel   = li.querySelector('.btn-del');
        const btnEdit  = li.querySelector('.btn-edit');
        const btnSave  = li.querySelector('.btn-save');
        const btnCancel= li.querySelector('.btn-cancel');

        const editBox  = li.querySelector('.edit');
        const viewT    = li.querySelector('.view-t');
        const viewX    = li.querySelector('.view-x');
        const eTitulo  = li.querySelector('.e-titulo');
        const eTexto   = li.querySelector('.e-texto');

        const setEditMode = (on) => {
            editBox.style.display = on ? '' : 'none';
            viewT.parentElement.style.display = on ? 'none' : '';
            li.querySelector('.view-m').style.display = on ? 'none' : '';
            viewX.style.display = on ? 'none' : '';
        };

        btnEdit.addEventListener('click', () => setEditMode(true));
        btnCancel.addEventListener('click', () => {
            // Restituye valores originales (por si cancelan tras escribir)
            eTitulo.value = a.titulo;
            eTexto.value  = a.texto || '';
            setEditMode(false);
        });

        btnSave.addEventListener('click', async () => {
            const titulo = eTitulo.value.trim();
            const texto  = eTexto.value.trim();
            if (!titulo) return toast('El título es requerido');
            await CI.updateAnuncio(a.id, { titulo, texto });
            toast('Anuncio actualizado');
            cargarAnuncios();
        });

        btnDel.addEventListener('click', async () => {
            if (!confirm('¿Eliminar este anuncio?')) return;
            await CI.deleteAnuncio(a.id);
            toast('Anuncio eliminado');
            cargarAnuncios();
        });

        listAnuncios.appendChild(li);
    }
  } catch (e) {
    listAnuncios.innerHTML = `<li class="item">Error: ${escapeHTML(e.message)}</li>`;
  }
}

formAnuncio.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!anuncioTitulo.value.trim()) return;
  await CI.createAnuncio({
    titulo: anuncioTitulo.value.trim(),
    texto: anuncioTexto.value.trim()
  });
  anuncioTitulo.value = ''; anuncioTexto.value = '';
  toast('Anuncio publicado');
  cargarAnuncios();
});
reloadAnuncios.addEventListener('click', cargarAnuncios);

// ---- CORREOS MASIVOS ----
const correoPara = document.getElementById('correoPara');
const correoAsunto = document.getElementById('correoAsunto');
const correoMensaje = document.getElementById('correoMensaje');
const correoCC = document.getElementById('correoCC');

document.getElementById('btnSendCorreo').addEventListener('click', async () => {
  if (!correoPara.value.trim()) return toast('Agrega al menos un Gmail en "Para"');
  if (!correoAsunto.value.trim() || !correoMensaje.value.trim()) return toast('Asunto y mensaje son requeridos');

  await CI.sendCorreo({
    para: correoPara.value.trim(),
    asunto: correoAsunto.value.trim(),
    mensaje: correoMensaje.value.trim(),
    cc: correoCC.value.trim() || ''
  });

  toast('Correos enviados');
  correoPara.value = '';
  correoAsunto.value = '';
  correoMensaje.value = '';
  correoCC.value = '';
});

// BUZÓN DE QUEJAS
const tablaQuejas = document.querySelector('#tablaQuejas tbody');
const reloadQuejas = document.getElementById('reloadQuejas');
async function cargarQuejas(){
  tablaQuejas.innerHTML = `<tr><td colspan="5">Cargando…</td></tr>`;
  try{
    const { data } = await CI.listQuejas();
    if (!data?.length) {
      tablaQuejas.innerHTML = `<tr><td colspan="5">Sin quejas</td></tr>`;
      return;
    }
    
    tablaQuejas.innerHTML = '';
    for (const q of data) {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${q.id}</td>
        <td>
          ${q.residente_nombre ? `<strong>${escapeHTML(q.residente_nombre)}</strong>` : 'N/D'}
          <div class="meta">${escapeHTML(q.residente_email || q.contacto_email || 'Sin correo')}</div>
        </td>
        <td>${escapeHTML(q.asunto || '')}</td>
        <td>${fmtDate(q.created_at)}</td>
        <td>
          <button class="btn-ghost" data-ver="${q.id}">Ver</button>
          <button class="btn-ghost" data-resp="${q.id}">Responder</button>
        </td>
      `;

      tr.querySelector('[data-ver]').addEventListener('click', async () => {
        const { data: respuestas } = await CI.listRespuestas(q.id);
        const cuerpo = `${q.descripcion || '(sin descripción)'}\n\n--- Respuestas ---\n${
          (respuestas || []).map(r => `• ${r.respuesta}  · ${r.admin_nombre || 'Admin'} · ${fmtDate(r.created_at)}`).join('\n') || '(aún sin respuestas)'
        }`;
        alert(`Queja #${q.id} - ${q.asunto}\n\n${cuerpo}`);
      });

      tr.querySelector('[data-resp]').addEventListener('click', async () => {
        const r = prompt(`Responder a la queja #${q.id} (${q.asunto}):`);
        if (!r || !r.trim()) return;
        await CI.responderQueja(q.id, r.trim());
        alert('Respuesta registrada');
      });

      tablaQuejas.appendChild(tr);
    }

  }catch(e){
    tablaQuejas.innerHTML = `<tr><td colspan="5">Error: ${escapeHTML(e.message)}</td></tr>`;
  }
}
reloadQuejas.addEventListener('click', cargarQuejas);

// VOTACIONES
const formVotacion = document.getElementById('formVotacion');
const votTitulo = document.getElementById('votTitulo');
const votOpciones = document.getElementById('votOpciones');
const listVotaciones = document.getElementById('listVotaciones');
const reloadVotos = document.getElementById('reloadVotos');

formVotacion.addEventListener('submit', async (e)=>{
  e.preventDefault();
  const opciones = votOpciones.value.split(',').map(s=>s.trim()).filter(Boolean);
  if (!votTitulo.value.trim() || opciones.length < 2) {
    return toast('Mínimo 2 opciones');
  }
  await CI.createVotacion({ titulo: votTitulo.value.trim(), opciones });
  votTitulo.value=''; votOpciones.value='';
  toast('Votación creada');
  cargarVotaciones();
});

async function cargarVotaciones(){
  listVotaciones.innerHTML = '<li class="item">Cargando…</li>';
  try{
    const { data } = await CI.listVotaciones();
    if (!data?.length) return (listVotaciones.innerHTML = '<li class="item">No hay votaciones</li>');
    listVotaciones.innerHTML = '';
    for (const v of data) {
      const li = document.createElement('li');
      li.className = 'item';

      const opcionesHtml = (v.opciones || []).map(o=>{
        const pct = v.total ? Math.round((o.votos / v.total) * 100) : 0;
        return `<div class="row" style="justify-content:space-between">
          <div>${escapeHTML(o.texto)}</div>
          <span class="pill">${o.votos} votos · ${pct}%</span>
        </div>`;
      }).join('');
      
      li.innerHTML = `
        <div class="row" style="justify-content:space-between">
          <div><strong>${escapeHTML(v.titulo)}</strong></div>
          <div class="row" style="gap:8px">
            <button class="btn-ghost" data-pub="${v.id}" data-state="${v.published ? 1 : 0}">
              ${v.published ? 'Ocultar resultados' : 'Publicar resultados'}
            </button>
            <button class="btn-ghost" data-del="${v.id}">Eliminar</button>
          </div>
        </div>
        <div class="meta">Creada: ${fmtDate(v.created_at)} · ${v.published ? '<span class="pill success">Publicado</span>' : '<span class="pill warn">No publicado</span>'}</div>
        ${opcionesHtml}
      `;

      li.querySelector('[data-del]').addEventListener('click', async ()=>{
        if(!confirm('¿Eliminar esta votación?')) return;
        await CI.deleteVotacion(v.id);
        toast('Votación eliminada');
        cargarVotaciones();
      });

      li.querySelector('[data-pub]').addEventListener('click', async (ev)=>{
        const current = Number(ev.currentTarget.dataset.state) === 1;
        await CI.publishVotacion(v.id, !current);
        toast(!current ? 'Resultados publicados' : 'Resultados ocultos');
        cargarVotaciones();
      });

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
  if (m.rol === 'admin') div.classList.add('me');
  div.innerHTML = `${escapeHTML(m.texto)}
    <div class="time">${escapeHTML(m.autor || 'Admin')} · ${fmtDate(m.created_at)}</div>`;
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
  await CI.sendMensaje({ texto: text, rol:'admin' });
  chatMsg.value='';
  loadChat();
});

//CALENDARIO
const calGridAdmin = document.getElementById('calGridAdmin');
if (calGridAdmin) {
  let cursor = new Date();
  const title = document.getElementById('calTitle');
  const fTipo = document.getElementById('fTipo');

  // --- Modal elements ---
  const back = document.getElementById('evtModalBack');
  const closeBtn = document.getElementById('evtModalClose');
  const btnCancel = document.getElementById('evtCancel');
  const btnSave = document.getElementById('evtSave');
  const btnDelete = document.getElementById('evtDelete');

  const M = {
    id: null, // null = crear; number = editar
    titleEl: document.getElementById('evtModalTitle'),
    titulo: document.getElementById('evtTitulo'),
    tipo: document.getElementById('evtTipo'),
    fecha: document.getElementById('evtFecha'),
    hora: document.getElementById('evtHora'),
    dur: document.getElementById('evtDur'),
    allDay: document.getElementById('evtAllDay'),
    vis: document.getElementById('evtVis'),
    loc: document.getElementById('evtLoc'),
    rec: document.getElementById('evtRec'),
    interval: document.getElementById('evtInterval'),
    byweek: document.getElementById('evtByWeek'),
    until: document.getElementById('evtUntil'),
    remind: document.getElementById('evtRemind'),
    desc: document.getElementById('evtDesc')
  };

  function openModalCreate(dateISO){
    M.id = null;
    M.titleEl.textContent = 'Nuevo evento';
    M.titulo.value = '';
    M.tipo.value = 'administrativo';
    M.fecha.value = dateISO;
    M.hora.value = '10:00';
    //M.dur.value = 60;
    //M.allDay.value = '0';
    M.vis.value = 'public';
    M.loc.value = '';
    //M.rec.value = 'NONE';
    //M.interval.value = 1;
    //M.byweek.value = '';
    //M.until.value = '';
    //M.remind.value = '';
    M.desc.value = '';
    btnDelete.style.display = 'none';
    back.classList.add('show');
  }

  function openModalEdit(ev){
    M.id = ev.id;
    M.titleEl.textContent = 'Editar evento';
    M.titulo.value = ev.titulo || '';
    M.tipo.value = ev.tipo || 'otro';
    M.fecha.value = (ev.occ_start || ev.start_dt).slice(0,10);
    M.hora.value = (ev.occ_start || ev.start_dt).slice(11,16);
    //M.dur.value = ev.occ_end ? Math.round((new Date(ev.occ_end) - new Date(ev.occ_start))/60000) : 60;
    //M.allDay.value = String(ev.all_day ? 1 : 0);
    M.vis.value = ev.visibility || 'public';
    M.loc.value = ev.location || '';
    //M.rec.value = ev.recurrence || 'NONE';
    //M.interval.value = ev.rec_interval || 1;
    //M.byweek.value = ev.rec_byweekday || '';
    //M.until.value = ev.rec_until ? ev.rec_until.replace('Z','') : '';
    //M.remind.value = ev.remind_minutes ?? '';
    M.desc.value = ev.descripcion || ev.description || '';
    btnDelete.style.display = 'inline-block';
    back.classList.add('show');
  }

  function closeModal(){ back.classList.remove('show'); }

  closeBtn.addEventListener('click', closeModal);
  btnCancel.addEventListener('click', closeModal);
  back.addEventListener('click', (e)=>{ if(e.target === back) closeModal(); });

  btnSave.addEventListener('click', async ()=>{
    const titulo = M.titulo.value.trim(); if(!titulo) return toast('Título requerido');
    const start_dt = `${M.fecha.value}T${(M.hora.value || '00:00')}:00`;
    let end_dt = null;
/*     if (M.allDay.value === '1') {
      end_dt = null;
    } else {
      const dur = Math.max(0, parseInt(M.dur.value || '0',10));
      end_dt = new Date(new Date(start_dt).getTime() + dur*60000).toISOString();
    } */
    const payload = {
      titulo, tipo:M.tipo.value, location:M.loc.value || null,
      start_dt, end_dt, //all_day: M.allDay.value === '1',
      visibility: M.vis.value,
      //recurrence: M.rec.value,
      //rec_interval: parseInt(M.interval.value || '1',10),
      //rec_byweekday: M.byweek.value || null,
      //rec_until: M.until.value ? new Date(M.until.value).toISOString() : null,
      //remind_minutes: M.remind.value ? parseInt(M.remind.value,10) : null,
      descripcion: M.desc.value || null
    };
    if (M.id == null) {
      await CI.createEvento(payload);
      toast('Evento creado');
    } else {
      await CI.updateEvento(M.id, payload);
      toast('Evento actualizado');
    }
    closeModal();
    refresh();
  });

  btnDelete.addEventListener('click', async ()=>{
    if (M.id == null) return;
    if (!confirm('¿Eliminar este evento?')) return;
    await CI.deleteEvento(M.id);
    toast('Evento eliminado');
    closeModal();
    refresh();
  });

  async function refresh() {
    title.textContent = cursor.toLocaleString('es-BO', { month:'long', year:'numeric' });
    await loadAndRender(calGridAdmin, 'admin', cursor, { tipo: fTipo.value || undefined });
  }

  document.getElementById('calPrev').addEventListener('click', () => { cursor.setMonth(cursor.getMonth()-1); refresh(); });
  document.getElementById('calNext').addEventListener('click', () => { cursor.setMonth(cursor.getMonth()+1); refresh(); });
  fTipo.addEventListener('change', refresh);

  // NUEVO: click en día → abrir modal de creación
  calGridAdmin.addEventListener('day:click', (e)=> openModalCreate(e.detail.date));

  // Click en evento → abre modal de edición
  calGridAdmin.addEventListener('event:click', (e)=> openModalEdit(e.detail));

  refresh();
}


// Inicialización
cargarAnuncios();
cargarQuejas();
cargarVotaciones();
loadChat();
setInterval(loadChat, 5000);
