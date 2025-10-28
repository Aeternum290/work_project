// /public/Reserva_area_comun/js/common.js
// Helpers comunes para todas las pantallas del módulo RA.
// - fetchJSON: wrapper estándar para llamadas al backend.
// - format: fechas/horas y money
// - UI: toast, modal simple

// ============== FETCH WRAPPER ==================
async function fetchJSON(url, opts = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    credentials: 'include', // si usas cookies de sesión
    ...opts,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) {
    const msg = data?.message || data?.error || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data;
}

// ============== DATE/TIME HELPERS ==============
function pad(n){return n<10?`0${n}`:`${n}`;}
function toYMD(d){
  const x = new Date(d);
  return `${x.getFullYear()}-${pad(x.getMonth()+1)}-${pad(x.getDate())}`;
}
function toHM(d){
  const x = new Date(d);
  return `${pad(x.getHours())}:${pad(x.getMinutes())}`;
}
function monthLabel(d){
  const M = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  return `${M[d.getMonth()]} ${d.getFullYear()}`;
}
function addMinutes(dt, minutes){ return new Date(new Date(dt).getTime() + minutes*60000); }
function money(n){ return new Intl.NumberFormat('es-BO',{style:'currency',currency:'BOB'}).format(Number(n||0)); }

// ============== UI: Toast & Modal ==============
function showToast(msg, ms=2600){
  let t = document.querySelector('.toast');
  if(!t){ t = document.createElement('div'); t.className='toast'; document.body.appendChild(t); }
  t.textContent = msg;
  t.style.display = 'block';
  setTimeout(()=> t.style.display='none', ms);
}

// /public/Reserva_area_comun/js/common.js

function openModal(contentHTML){
  let back = document.querySelector('.modal-backdrop');
  if(!back){
    back = document.createElement('div');
    back.className = 'modal-backdrop';
    document.body.appendChild(back);
  }
  if(!back.querySelector('#modal-body')){
    back.innerHTML = `<div class="modal"><div id="modal-body"></div></div>`;
  }
  back.style.display = 'flex';
  const body = back.querySelector('#modal-body');
  body.innerHTML = contentHTML;
}

function closeModal(){
  const back = document.querySelector('.modal-backdrop');
  if(back) back.style.display='none';
}

// ============== BADGE RENDER ===================
function estadoBadge(estado){
  const map = {
    pendiente:'pending', aprobada:'ok', rechazada:'rejected', cancelada:'canceled',
    pagada:'ok', reembolso_pendiente:'pending', reembolsada:'ok'
  };
  const cls = map[estado]||'';
  return `<span class="badge ${cls}">${estado}</span>`;
}

// Export implícito en global scope para uso simple en <script>
