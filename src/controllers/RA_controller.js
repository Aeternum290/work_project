// /src/controllers/RAController.js
// Controlador único del módulo RA: valida input, llama al modelo y formatea la respuesta.

const { message } = require('statuses');
const RA = require('../models/RA_model');
const PDFDocument = require('pdfkit'); // npm i pdfkit

function fmtMoney(n){ return new Intl.NumberFormat('es-BO',{style:'currency',currency:'BOB'}).format(Number(n||0)); }
function pad(n){ return n<10?`0${n}`:`${n}`; }
function toYMD(d){ const x=new Date(d); return `${x.getFullYear()}-${pad(x.getMonth()+1)}-${pad(x.getDate())}`; }
function toHM(d){ const x=new Date(d); return `${pad(x.getHours())}:${pad(x.getMinutes())}`; }
// helper local
function getUserId(req){
  return (
    req.user?.id_usuario ??
    req.session?.user?.id_usuario ??
    req.user?.id ??
    req.user?.idUser ??
    null
  );
}
// helpers mínimos de validación
function required(body, fields) {
  for (const f of fields) {
    if (body[f] === undefined || body[f] === null || body[f] === '') {
      const err = new Error(`Falta el campo requerido: ${f}`);
      err.code = 'VALIDATION';
      throw err;
    }
  }
}

function toMonthRange(yyyyMM) {
  // yyyy-MM -> [desde, hasta)
  const [y, m] = yyyyMM.split('-').map(Number);
  const desde = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0));
  const hasta = new Date(Date.UTC(y, m, 1, 0, 0, 0));
  return { desde, hasta };
}

const RAController = {
  /* ========================= RESIDENTE ========================= */
  getAreas: async (req, res) => {
    const areas = await RA.getAreas();
    res.json({ ok: true, areas });
  },

  getDisponibilidad: async (req, res) => {
    const { area_id, fecha, mes } = req.query;

    let rango;
    if (fecha) {
      // día específico
      const d = new Date(`${fecha} 00:00`);
      const desde = new Date(d);
      const hasta = new Date(d);
      hasta.setDate(hasta.getDate() + 1);
      rango = { desde, hasta };
    } else if (mes) {
      rango = toMonthRange(mes);
    } else {
      // rango default: 7 días
      const desde = new Date();
      const hasta = new Date();
      hasta.setDate(hasta.getDate() + 7);
      rango = { desde, hasta };
    }

    const data = await RA.getCalendario({
      area_id: area_id ? Number(area_id) : undefined,
      ...rango,
    });
    res.json({ ok: true, ...data });
  },

  crearReserva: async (req, res) => {
    const id_usuario = getUserId(req); // viene de requireAuth
    if (!id_usuario){
      return res.status(401).json({ok:false, error: 'AUTH', message: 'No autenticado'});
    }
    try {
      required(req.body, ['id_area', 'fecha', 'hora_inicio', 'duracion_min', 'asistentes']);
      const data = await RA.crearReserva({
        id_usuario: Number(id_usuario),
        id_area: Number(req.body.id_area),
        fecha: req.body.fecha,
        hora_inicio: req.body.hora_inicio,
        duracion_min: Number(req.body.duracion_min),
        asistentes: Number(req.body.asistentes),
        telefono_ref: req.body.telefono_ref,
        notas: req.body.notas,
      });
      res.json({ ok: true, reserva: data });
    } catch (e) {
      res.status(400).json({ ok: false, error: e.code || 'ERROR', message: e.message });
    }
  },

  misReservas: async (req, res) => {
    const id_usuario = getUserId(req);
    const items = await RA.misReservas(id_usuario);
    res.json({ ok: true, reservas: items });
  },

  cancelarMiReserva: async (req, res) => {
    const id_usuario = getUserId(req);
    try {
      await RA.cancelarReservaUsuario({
        id_reserva: Number(req.params.id),
        id_usuario: Number(id_usuario),
      });
      res.json({ ok: true });
    } catch (e) {
      res.status(400).json({ ok: false, error: e.code || 'ERROR', message: e.message });
    }
  },

  facturasUsuario: async (req, res) => {
    const id_usuario = getUserId(req);
    const facturas = await RA.facturasDeUsuario(id_usuario);
    res.json({ ok: true, facturas });
  },

  pagarFactura: async (req, res) => {
    const id_usuario = getUserId(req);
    try {
      required(req.body, ['id_factura', 'tarjeta']);
      await RA.pagarFactura({
        id_factura: Number(req.body.id_factura),
        id_usuario: Number(id_usuario),
        tarjeta: req.body.tarjeta,
      });
      res.json({ ok: true });
    } catch (e) {
      res.status(400).json({ ok: false, error: e.code || 'ERROR', message: e.message });
    }
  },

  solicitarReembolso: async (req, res) => {
    const id_usuario = getUserId(req);
    try {
      await RA.solicitarReembolso({ id_factura: Number(req.params.id), id_usuario: Number(id_usuario) });
      res.json({ ok: true });
    } catch (e) {
      res.status(400).json({ ok: false, error: e.code || 'ERROR', message: e.message });
    }
  },

  facturaPdf: async (req, res) => {
    try {
      const id_usuario = getUserId(req);
      const id_factura = Number(req.params.id);
      if (!id_usuario) return res.status(401).json({ ok:false, message:'No autenticado' });

      const fac = await RA.getFacturaByIdForUser(id_factura, id_usuario);
      if (!fac) return res.status(404).json({ ok:false, message:'Factura no encontrada' });
      if (fac.estado !== 'pagada') {
        return res.status(400).json({ ok:false, message:'La factura debe estar pagada para descargar el PDF' });
      }

      // === Generar PDF en ORIENTACIÓN HORIZONTAL ===
      const doc = new PDFDocument({ 
        size: 'A4', 
        layout: 'landscape',
        margin: 36 
      });
      
      const filename = `factura_${fac.id_factura}.pdf`;
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      doc.pipe(res);

      // Paleta
      const primary = '#0EA5E9';
      const muted = '#64748B';

      // Encabezado
      doc
        .fontSize(20).fillColor(primary).text('Edificio Aeternum', { continued:false })
        .moveDown(0.2)
        .fontSize(11).fillColor(muted).text('Factura electrónica')
        .moveDown(0.6);

      // Barra superior
      doc.moveTo(36, doc.y).lineTo(755, doc.y).strokeColor(primary).lineWidth(1.2).stroke().moveDown(0.6);

      // Datos de Factura y Cliente
      const yTop = doc.y;
      doc
        .fontSize(12).fillColor('#111827').text(`Factura Nº: #${fac.id_factura}`)
        .fontSize(10).fillColor(muted).text(`Fecha de emisión: ${toYMD(fac.created_at)} ${toHM(fac.created_at)}`)
        .text(`Estado: ${fac.estado.toUpperCase()}`);
      
      doc
        .moveUp(3)
        .fontSize(12).fillColor('#111827').text('Cliente:', 450, yTop)
        .fontSize(10).fillColor(muted)
        .text(`${fac.user_nombre || ''} ${fac.user_apellido || ''}`, 450)
        .text(`${fac.user_email || ''}`, 450);

      doc.moveDown(1);

      // Detalle de la reserva
      const encabezadosY = doc.y + 6;
      doc
        .fontSize(11).fillColor('#111827')
        .text('Detalle', 36, encabezadosY)
        .text('Inicio', 250, encabezadosY)
        .text('Fin', 400, encabezadosY)
        .text('Asistentes', 550, encabezadosY, { width: 80, align:'right' })
        .text('Total', 680, encabezadosY, { width: 80, align:'right' });

      doc.moveTo(36, encabezadosY + 16).lineTo(755, encabezadosY + 16).strokeColor('#CBD5E1').lineWidth(0.8).stroke();
      
      const rowY = encabezadosY + 24;

      const rangoInicio = `${toYMD(fac.fecha_inicio)} ${toHM(fac.fecha_inicio)}`;
      const rangoFin = `${toYMD(fac.fecha_fin)} ${toHM(fac.fecha_fin)}`;
      doc
        .fontSize(10).fillColor(muted)
        .text(`${fac.area_nombre}`, 36, rowY, { width: 200 })
        .text(rangoInicio, 250, rowY, { width: 140 })
        .text(rangoFin, 400, rowY, { width: 140 })
        .text(String(fac.asistentes || 0), 550, rowY, { width: 80, align:'right' })
        .fontSize(11).fillColor('#111827')
        .text(fmtMoney(fac.monto_total), 680, rowY, { width: 80, align:'right' });

      // Totales
      doc.moveTo(36, rowY + 20).lineTo(755, rowY + 20).strokeColor('#E2E8F0').lineWidth(0.8).stroke();
      doc
        .fontSize(12).fillColor('#111827')
        .text('Total', 550, rowY + 28, { width: 80, align:'right' })
        .text(fmtMoney(fac.monto_total), 680, rowY + 28, { width: 80, align:'right' });

      // ===== SECCIÓN OBSERVACIONES - POSICIONADA CORRECTAMENTE =====
      const observacionesY = rowY + 60;
      
      doc
        .fontSize(11).fillColor('#111827').text('Observaciones', 36, observacionesY)
        .fontSize(10).fillColor(muted)
        .text(
          'Reserva aprobada y pagada mediante pasarela simulada. Para cualquier consulta o reprogramación, contacte a la administración.',
          36, 
          observacionesY + 15,
          { 
            width: 700,
            lineGap: 4
          }
        );

      // Pie de página
      const pieY = observacionesY + 45;
      
      doc
        .fontSize(9).fillColor(muted)
        .text('Este documento es generado automáticamente por el sistema de reservas y no reemplaza una factura fiscal.', 
              36, pieY, { width: 700 });

      doc.end();
    } catch (e) {
      res.status(500).json({ ok:false, message:e.message || 'No se pudo generar el PDF' });
    }
  },

  /* ========================= ADMIN ========================= */
  adminReservasPendientes: async (_req, res) => {
    const items = await RA.reservasPendientes();
    res.json({ ok: true, pendientes: items });
  },

  adminAprobar: async (req, res) => {
    try {
      required(req.body, ['precio_total']);
      const out = await RA.aprobarReserva({
        id_reserva: Number(req.params.id),
        precio_total: Number(req.body.precio_total),
      });
      res.json({ ok: true, ...out });
    } catch (e) {
      res.status(400).json({ ok: false, error: e.code || 'ERROR', message: e.message });
    }
  },

  adminRechazar: async (req, res) => {
    try {
      await RA.rechazarReserva({
        id_reserva: Number(req.params.id),
        motivo: req.body?.motivo || null,
      });
      res.json({ ok: true });
    } catch (e) {
      res.status(400).json({ ok: false, error: e.code || 'ERROR', message: e.message });
    }
  },

  adminCrearBloqueo: async (req, res) => {
    try {
      required(req.body, ['id_area', 'fecha_inicio', 'fecha_fin', 'motivo']);
      const out = await RA.crearBloqueo({
        id_area: Number(req.body.id_area),
        fecha_inicio: req.body.fecha_inicio,
        fecha_fin: req.body.fecha_fin,
        motivo: req.body.motivo,
      });
      res.json({ ok: true, ...out });
    } catch (e) {
      res.status(400).json({ ok: false, error: e.code || 'ERROR', message: e.message });
    }
  },

  adminListarBloqueos: async (req, res) => {
    let { area_id, desde, hasta, mes } = req.query;
    if (mes && (!desde || !hasta)) {
      const r = toMonthRange(mes);
      desde = r.desde.toISOString();
      hasta = r.hasta.toISOString();
    }
    const items = await RA.listarBloqueos({
      id_area: area_id ? Number(area_id) : undefined,
      desde: desde ? new Date(desde) : new Date(),
      hasta: hasta ? new Date(hasta) : new Date(Date.now() + 7 * 86400000),
    });
    res.json({ ok: true, bloqueos: items });
  },

  adminEliminarBloqueo: async (req, res) => {
    await RA.eliminarBloqueo(Number(req.params.id));
    res.json({ ok: true });
  },

  adminPagos: async (req, res) => {
    const limit = Number(req.query.limit) || 20;
    const items = await RA.pagosRecientes(limit);
    res.json({ ok: true, pagos: items });
  },

  adminReembolsar: async (req, res) => {
    try {
      await RA.reembolsar({ id_factura: Number(req.params.id) });
      res.json({ ok: true });
    } catch (e) {
      res.status(400).json({ ok: false, error: e.code || 'ERROR', message: e.message });
    }
  },
};

module.exports = RAController;
