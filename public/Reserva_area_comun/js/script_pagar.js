// /public/Reserva_area_comun/js/pagar.js
const API_BASE = '/api/ra';
let allFacts = [];

async function cargarFacturas(){
  const { facturas } = await fetchJSON(`${API_BASE}/facturas`);
  allFacts = facturas;
  const sel = document.getElementById('factSelect');
  const monto = document.getElementById('factMonto');
  sel.innerHTML = facturas.map(f => `<option value="${f.id_factura}">#${f.id_factura} • ${f.area} • ${estadoBadge(f.estado)}</option>`).join('');
  monto.innerHTML = facturas.map(f => `<option value="${f.monto_total}</option>`);
  sel.dispatchEvent(new Event('change'));
  monto.dispatchEvent(new Event('change'));
}

function actualizarMonto(){
  const id = Number(document.getElementById('factSelect').value);
  const f = allFacts.find(x => x.id_factura===id);
  document.getElementById('factMonto').value = f ? money(f.monto_total) : '';
}

async function pagar(){
  const id_factura = Number(document.getElementById('factSelect').value);
  try{
    await fetchJSON(`${API_BASE}/pagar`, {
      method:'POST',
      body: JSON.stringify({
        id_factura,
        tarjeta:{
          numero: document.getElementById('cc-num').value,
          exp: document.getElementById('cc-exp').value,
          cvv: document.getElementById('cc-cvv').value,
          nombre: document.getElementById('cc-name').value,
        }
      })
    });
    showToast('Pago realizado');
    await cargarFacturas();
  }catch(e){ showToast(e.message||'No se pudo pagar'); }
}

async function pedirDevolucion(){
  const id_factura = Number(document.getElementById('factSelect').value);
  try{
    await fetchJSON(`${API_BASE}/reembolso/${id_factura}`, { method:'POST' });
    showToast('Devolución solicitada');
    await cargarFacturas();
  }catch(e){ showToast(e.message||'No se pudo solicitar devolución'); }
}

async function init(){
  await cargarFacturas();
  document.getElementById('factSelect').addEventListener('change', actualizarMonto);
  document.getElementById('btnPay').addEventListener('click', pagar);
  document.getElementById('btnRefund').addEventListener('click', pedirDevolucion);
}
window.addEventListener('DOMContentLoaded', init);
