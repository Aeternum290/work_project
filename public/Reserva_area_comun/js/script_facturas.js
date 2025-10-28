// /public/Reserva_area_comun/js/facturas.js
const API_BASE = '/api/ra';
async function cargarFacturas(){
  const { facturas } = await fetchJSON(`${API_BASE}/facturas`);
  const tb = document.querySelector('#tablaFacturas tbody');
  tb.innerHTML = facturas.map(f => {
    const rango = `${toYMD(f.fecha_inicio)} ${toHM(f.fecha_inicio)} — ${toYMD(f.fecha_fin)} ${toHM(f.fecha_fin)}`;
    const btnPay = f.estado==='pendiente' ? `<button data-pay="${f.id_factura}">Pagar</button>` : '';
    const btnPDF = f.estado==='pagada' ? `<button class="ghost" data-pdf="${f.id_factura}">Descargar PDF</button>` : '';
    const btnRefund = f.estado==='pagada' ? `<button class="warn" data-refund="${f.id_factura}">Solicitar devolución</button>` : '';
    return `<tr>
      <td>#${f.id_factura}</td>
      <td>${f.area}</td>
      <td>${rango}</td>
      <td>${money(f.monto_total)}</td>
      <td>${estadoBadge(f.estado)}</td>
      <td class="right">${btnPay} ${btnPDF} ${btnRefund}</td>
    </tr>`;
  }).join('');
}

function modalPago(id_factura){
  openModal(`
    <h2>Pago de factura #${id_factura}</h2>
    <div class="grid grid-2 mt12">
      <div><label>Tarjeta</label><input id="cc-num" placeholder="4111111111111111"></div>
      <div><label>Vencimiento</label><input id="cc-exp" placeholder="MM/AA"></div>
      <div><label>CVV</label><input id="cc-cvv" placeholder="123"></div>
      <div><label>Nombre</label><input id="cc-name" placeholder="Titular"></div>
    </div>
    <div class="row mt16">
      <button id="btnDoPay" class="ok">Pagar</button>
      <button class="ghost right" id="btnCancel">Cerrar</button>
    </div>
  `);
  document.getElementById('btnCancel').addEventListener('click', closeModal);
  document.getElementById('btnDoPay').addEventListener('click', async ()=>{
    try{
      const payload = {
        id_factura,
        tarjeta:{
          numero: document.getElementById('cc-num').value,
          exp: document.getElementById('cc-exp').value,
          cvv: document.getElementById('cc-cvv').value,
          nombre: document.getElementById('cc-name').value,
        }
      };
      await fetchJSON(`${API_BASE}/pagar`, {method:'POST', body: JSON.stringify(payload)});
      closeModal();
      showToast('Pago realizado');
      await cargarFacturas();
    }catch(e){ showToast(e.message||'Error al pagar'); }
  });
}

async function solicitarDevolucion(id_factura){
  try{
    await fetchJSON(`${API_BASE}/reembolso/${id_factura}`, {method:'POST'});
    showToast('Solicitud de devolución enviada');
    await cargarFacturas();
  }catch(e){ showToast(e.message||'No se pudo solicitar devolución'); }
}

async function init(){
  await cargarFacturas();
  document.querySelector('#tablaFacturas').addEventListener('click', (e)=>{
    const pay = e.target?.dataset?.pay;
    const ref = e.target?.dataset?.refund;
    const pdf = e.target?.dataset?.pdf;
    if (pay) modalPago(Number(pay));
    if (ref) solicitarDevolucion(Number(ref));
    if (pdf) window.open(`${API_BASE}/facturas/${Number(pdf)}/pdf`, '_blank'); // descarga
  });
}
window.addEventListener('DOMContentLoaded', init);
