// /public/Reserva_area_comun/js/admin_reservas.js
const API_BASE = '/api/ra';
let AREAS = [];

async function getAreas(){
  const { areas } = await fetchJSON(`${API_BASE}/areas`);
  AREAS = areas;
  const s = document.getElementById('blk-area');
  s.innerHTML = areas.map(a => `<option value="${a.id_area}">${a.nombre}</option>`).join('');
}

function areaName(id){ const a = AREAS.find(x=>x.id_area===id); return a? a.nombre : `#${id}`; }

async function cargarPendientes(){
  const { pendientes } = await fetchJSON(`${API_BASE}/admin/reservas/pendientes`);
  const tb = document.querySelector('#tablaPend tbody');
  tb.innerHTML = pendientes.map(p => {
    const rango = `${toYMD(p.fecha_inicio)} ${toHM(p.fecha_inicio)} — ${toYMD(p.fecha_fin)} ${toHM(p.fecha_fin)}`;
    return `<tr>
      <td>${p.nombre} ${p.apellido||''}</td>
      <td>${p.area}</td>
      <td>${rango}</td>
      <td>${p.asistentes}</td>
      <td>${p.notas||''}</td>
      <td class="right">
        <button class="ok" data-approve="${p.id_reserva}">Aprobar</button>
        <button class="danger" data-reject="${p.id_reserva}">Rechazar</button>
      </td>
    </tr>`;
  }).join('');
}

function modalAprobar(id_reserva){
  openModal(`
    <h2>Aprobar reserva #${id_reserva}</h2>
    <div class="grid">
      <div><label>Precio total (BOB)</label><input id="aprob-precio" type="number" min="0" step="0.01" value="0"></div>
    </div>
    <div class="row mt16">
      <button class="ok" id="btnDoApprove">Confirmar</button>
      <button class="ghost right" id="btnCancel">Cancelar</button>
    </div>
  `);
  document.getElementById('btnCancel').addEventListener('click', closeModal);
  document.getElementById('btnDoApprove').addEventListener('click', async ()=>{
    const precio_total = Number(document.getElementById('aprob-precio').value||0);
    try{
      await fetchJSON(`${API_BASE}/admin/reservas/${id_reserva}/aprobar`, { method:'POST', body: JSON.stringify({precio_total}) });
      closeModal(); showToast('Reserva aprobada y factura creada');
      await cargarPendientes();
    }catch(e){ showToast(e.message||'No se pudo aprobar'); }
  });
}

async function rechazar(id_reserva){
  const motivo = prompt('Motivo de rechazo:') || '';
  try{
    await fetchJSON(`${API_BASE}/admin/reservas/${id_reserva}/rechazar`, { method:'POST', body: JSON.stringify({motivo}) });
    showToast('Reserva rechazada');
    await cargarPendientes();
  }catch(e){ showToast(e.message||'No se pudo rechazar'); }
}

// === Bloqueos ===
async function crearBloqueo(){
  const payload = {
    id_area: Number(document.getElementById('blk-area').value),
    fecha_inicio: document.getElementById('blk-inicio').value,
    fecha_fin: document.getElementById('blk-fin').value,
    motivo: document.getElementById('blk-motivo').value,
  };
  if(!payload.id_area || !payload.fecha_inicio || !payload.fecha_fin || !payload.motivo){
    showToast('Completa todos los campos de bloqueo'); return;
  }
  try{
    await fetchJSON(`${API_BASE}/admin/bloqueos`, { method:'POST', body: JSON.stringify(payload) });
    showToast('Bloqueo creado');
    await listarBloqueos();
  }catch(e){ showToast(e.message||'No se pudo bloquear'); }
}

async function listarBloqueos(){
  const { bloqueos } = await fetchJSON(`${API_BASE}/admin/bloqueos?desde=${encodeURIComponent(new Date().toISOString())}`);
  const tb = document.querySelector('#tablaBloq tbody');
  tb.innerHTML = bloqueos.map(b => `
    <tr>
      <td>${areaName(b.id_area)}</td>
      <td>${toYMD(b.fecha_inicio)} ${toHM(b.fecha_inicio)}</td>
      <td>${toYMD(b.fecha_fin)} ${toHM(b.fecha_fin)}</td>
      <td>${b.motivo}</td>
      <td class="right"><button class="danger" data-delblk="${b.id_bloqueo}">Eliminar</button></td>
    </tr>
  `).join('');
}

async function eliminarBloqueo(id){
  try{
    await fetchJSON(`${API_BASE}/admin/bloqueos/${id}`, { method:'DELETE' });
    showToast('Bloqueo eliminado');
    await listarBloqueos();
  }catch(e){ showToast(e.message||'No se pudo eliminar bloqueo'); }
}

// === Pagos recientes / Reembolso ===
async function cargarPagos(){
  const { pagos } = await fetchJSON(`${API_BASE}/admin/pagos?limit=20`);
  const tb = document.querySelector('#tablaPagos tbody');
  tb.innerHTML = pagos.map(p => {
    const canRefund = p.estado_factura === 'reembolso_pendiente'
      ? `<button class="warn" data-refund="${p.id_factura}">Reembolsar</button>` 
      : '';
    const responsable = `${p.user_nombre || ''} ${p.user_apellido || ''}`.trim() || '—';
    const area = p.area_nombre || '—';
    return `<tr>
      <td>#${p.id_pago}</td>
      <td>#${p.id_factura}</td>
      <td>${responsable}</td>
      <td>${area}</td>
      <td>${money(p.monto)}</td>
      <td>${p.metodo}</td>
      <td>${p.ref_externa || ''}</td>
      <td>${estadoBadge(p.estado_factura)}</td>
      <td class="right">${canRefund}</td>
    </tr>`;
  }).join('');
}

async function hacerReembolso(id_factura){
  try{
    await fetchJSON(`${API_BASE}/admin/reembolsar/${id_factura}`, { method:'POST' });
    showToast('Reembolso procesado');
    await cargarPagos();
  }catch(e){ showToast(e.message||'No se pudo reembolsar'); }
}

async function init(){
  await getAreas();
  await cargarPendientes();
  await listarBloqueos();
  await cargarPagos();

  document.getElementById('btnBlk').addEventListener('click', crearBloqueo);
  document.getElementById('btnBlkReload').addEventListener('click', listarBloqueos);

  document.querySelector('#tablaPend').addEventListener('click', (e)=>{
    const a = e.target?.dataset?.approve;
    const r = e.target?.dataset?.reject;
    if(a) modalAprobar(Number(a));
    if(r) rechazar(Number(r));
  });
  document.querySelector('#tablaBloq').addEventListener('click', (e)=>{
    const id = e.target?.dataset?.delblk;
    if(id) eliminarBloqueo(Number(id));
  });
  document.querySelector('#tablaPagos').addEventListener('click', (e)=>{
    const id = e.target?.dataset?.refund;
    if(id) hacerReembolso(Number(id));
  });
}
window.addEventListener('DOMContentLoaded', init);
