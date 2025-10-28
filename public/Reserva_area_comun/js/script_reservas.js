// /public/Reserva_area_comun/js/reservas.js
// Lógica de la pantalla RESIDENTE (reservas.html)
const API_BASE = '/api/ra';
// ============= Estado local de calendario =============
let currentMonth = new Date(); // mes visible
currentMonth.setDate(1);
let cacheCal = { reservas: [], bloqueos: [] };
let AREAS = [];

// =================== HELPERS DE ÁREAS ===================
function areaName(id){
  const a = AREAS.find(x => Number(x.id_area) === Number(id));
  return a ? a.nombre : `Área #${id}`;
}

async function cargarAreas(){
  const { areas } = await fetchJSON(`${API_BASE}/areas`);
  AREAS = areas || [];
  const sel = document.getElementById('areaSelect');
  sel.innerHTML = areas.map(a => `<option value="${a.id_area}">${a.nombre} (cap. ${a.capacidad})</option>`).join('');
}

async function cargarHistorial(){
  const { reservas } = await fetchJSON(`${API_BASE}/reservas/mias`);
  const tb = document.querySelector('#tablaHist tbody');
  tb.innerHTML = reservas.map(r => {
    const canCancel = (r.estado==='pendiente' || r.estado==='aprobada') && new Date(r.fecha_inicio) > new Date();
    return `<tr>
      <td>${r.area}</td>
      <td>${toYMD(r.fecha_inicio)} ${toHM(r.fecha_inicio)}</td>
      <td>${toYMD(r.fecha_fin)} ${toHM(r.fecha_fin)}</td>
      <td>${estadoBadge(r.estado)}</td>
      <td class="right">${canCancel? `<button class="danger" data-cancel="${r.id_reserva}">Cancelar</button>`:''}</td>
    </tr>`;
  }).join('');
}

// =================== CALENDARIO ===================
function renderCalHead(){
  const head = document.getElementById('calHead');
  const dias = ['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];
  head.innerHTML = dias.map(d => `<div class="cal-head-cell">${d}</div>`).join('');
}

function buildCalendarGrid(){
  const grid = document.getElementById('calGrid');
  const y = currentMonth.getFullYear();
  const m = currentMonth.getMonth();
  const firstDow = new Date(y,m,1).getDay();
  const startPad = (firstDow+6)%7;
  const daysInMonth = new Date(y, m+1, 0).getDate();
  
  const cells = [];
  for(let i=0;i<startPad;i++) cells.push(`<div class="cal-cell"></div>`);
  for(let d=1; d<=daysInMonth; d++){
    const dayISO = `${y}-${pad(m+1)}-${pad(d)}`;
    const dayStart = new Date(`${dayISO}T00:00:00`);
    const dayEnd = new Date(`${dayISO}T23:59:59`);

    const dayRes = cacheCal.reservas.filter(r => {
      const s = new Date(r.fecha_inicio), e = new Date(r.fecha_fin);
      return s <= dayEnd && e >= dayStart;
    });
    const dayBlk = cacheCal.bloqueos.filter(b => {
      const s = new Date(b.fecha_inicio), e = new Date(b.fecha_fin);
      return s <= dayEnd && e >= dayStart;
    });

    const chips = [];
    if(dayRes.length){
      chips.push(`<span class="cal-chip busy">${dayRes.length} reservado(s)</span>`);
    }
    if(dayBlk.length){
      chips.push(`<span class="cal-chip block">${dayBlk.length} bloqueo(s)</span>`);
    }
    const clickable = (dayRes.length || dayBlk.length) ? 'clickable' : 'clickable'; // *siempre* clicable para ver detalle
    cells.push(`<div class="cal-cell ${clickable}" data-date="${dayISO}">
      <div class="date">${dayISO}</div>
      ${chips.join('')}
    </div>`);
  }
  grid.innerHTML = cells.join('');
  document.getElementById('mesLabel').textContent = monthLabel(currentMonth);
  renderCalHead();
}

async function cargarCalendario(){
  const mes = `${currentMonth.getFullYear()}-${pad(currentMonth.getMonth()+1)}`;
  const area_id = document.getElementById('areaSelect').value || '';
  const url = `${API_BASE}/disponibilidad?mes=${mes}${area_id?`&area_id=${area_id}`:''}`;
  const { reservas, bloqueos } = await fetchJSON(url);
  cacheCal.reservas = reservas || [];
  cacheCal.bloqueos = bloqueos || [];
  buildCalendarGrid();
}

// =================== MODAL DETALLE POR DÍA ===================
async function openDayModal(dayISO){
  try{
    // Traer TODAS las áreas para ese día (sin filtro area_id)
    const { reservas, bloqueos } = await fetchJSON(`${API_BASE}/disponibilidad?fecha=${dayISO}`);

    // Ordenar por hora de inicio
    const byStart = (a,b) => new Date(a.fecha_inicio) - new Date(b.fecha_inicio);
    reservas.sort(byStart);
    bloqueos.sort(byStart);

    const rowsRes = reservas.map(r => `
      <tr>
        <td>Reservado</td>
        <td>${areaName(r.id_area)}</td>
        <td>${toHM(r.fecha_inicio)} - ${toHM(r.fecha_fin)}</td>
        <td>${estadoBadge(r.estado)}</td>
      </tr>
    `).join('');

    const rowsBlk = bloqueos.map(b => `
      <tr>
        <td>Bloqueo</td>
        <td>${areaName(b.id_area)}</td>
        <td>${toHM(b.fecha_inicio)} - ${toHM(b.fecha_fin)}</td>
        <td><span class="badge rejected">${b.motivo}</span></td>
      </tr>
    `).join('');

    const empty = (!reservas.length && !bloqueos.length)
      ? `<tr><td colspan="4"><span class="badge">Sin eventos</span></td></tr>` : '';

    openModal(`
      <h2>Detalle del día — ${dayISO}</h2>
      <table class="table mt12">
        <thead><tr><th>Tipo</th><th>Área</th><th>Horario</th><th>Estado/Motivo</th></tr></thead>
        <tbody>
          ${rowsRes}${rowsBlk}${empty}
        </tbody>
      </table>
      <div class="row mt16">
        <button class="ghost right" id="btnCancel">Cerrar</button>
      </div>
    `);
    document.getElementById('btnCancel').addEventListener('click', closeModal);
  }catch(e){
    showToast(e.message || 'No se pudo cargar el detalle del día');
  }
}

// ============= Crear Reserva =============
async function onReservar(){
  const payload = {
    id_area: Number(document.getElementById('areaSelect').value),
    fecha: document.getElementById('fecha').value,
    hora_inicio: document.getElementById('hora').value,
    duracion_min: Number(document.getElementById('duracion').value||0),
    asistentes: Number(document.getElementById('asistentes').value||1),
    telefono_ref: document.getElementById('telefono').value || null,
    notas: document.getElementById('notas').value || null,
  };
  if(!payload.id_area || !payload.fecha || !payload.hora_inicio || !payload.duracion_min){
    showToast('Completa los campos requeridos'); return;
  }
  try{
    await fetchJSON(`${API_BASE}/reservas`, { method:'POST', body: JSON.stringify(payload) });
    showToast('Reserva creada en estado PENDIENTE');
    await cargarHistorial();
    await cargarCalendario();
  }catch(e){
    showToast(e.message||'Error al reservar');
  }
}

// ============= Cancelar Reserva =============
async function onCancelar(id){
  try{
    await fetchJSON(`${API_BASE}/reservas/${id}/cancelar`, { method:'POST' });
    showToast('Reserva cancelada');
    await cargarHistorial();
    await cargarCalendario();
  }catch(e){
    showToast(e.message||'No se pudo cancelar');
  }
}

// ============= Inicialización =============
async function init(){
  document.getElementById('fecha').value = toYMD(new Date());
  document.getElementById('hora').value = `${pad(new Date().getHours())}:00`;

  await cargarAreas();
  await cargarCalendario();
  await cargarHistorial();

  document.getElementById('btnReservar').addEventListener('click', onReservar);
  document.getElementById('areaSelect').addEventListener('change', cargarCalendario);
  document.getElementById('prevMes').addEventListener('click', async ()=>{
    currentMonth.setMonth(currentMonth.getMonth()-1); await cargarCalendario();
  });
  document.getElementById('nextMes').addEventListener('click', async ()=>{
    currentMonth.setMonth(currentMonth.getMonth()+1); await cargarCalendario();
  });
  document.getElementById('refreshCal').addEventListener('click', cargarCalendario);

  document.getElementById('calGrid').addEventListener('click', (e)=>{
    const cell = e.target.closest('.cal-cell');
    if(!cell) return;
    const day = cell.getAttribute('data-date');
    if(day) openDayModal(day);
  });

  document.querySelector('#tablaHist').addEventListener('click', (e)=>{
    const id = e.target?.dataset?.cancel;
    if(id) onCancelar(id);
  });
}

window.addEventListener('DOMContentLoaded', init);
