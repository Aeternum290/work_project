// src/controllers/RCController.js
// Controlador único para Recursos y Consumo (CommonJS)

const RCModel = require('../models/RC_model');
const dayjs = require('dayjs');

// Clientes SSE conectados para notificaciones live
const sseClients = new Set();

function sseBroadcast(payload) {
  const data = `data: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try { res.write(data); } catch (_) {}
  }
}

const RCController = {
  // ======== Funciones para el RESIDENTE ========

  async residenteRealtimeCards(req, res, next) {
    try {
      const userId = await RCModel.resolveUserId(req.user);
      if (!userId) return res.status(401).json({ error: 'No autenticado' });

      const depId = await RCModel.getDepartamentoIdByUser(userId);
      if (!depId) return res.status(404).json({ error: 'Departamento no asignado.' });

      const data = await RCModel.getRealtimeCards(depId);
      const now = dayjs();
      const current = data.current.map(item => ({
        ...item,
        secondsAgo: now.diff(dayjs(item.fecha), 'second')
      }));
      return res.json({ current, spark: data.series });
    } catch (err) { next(err); }
  },

  async residenteMainGraph(req, res, next) {
    try {
      const userId = await RCModel.resolveUserId(req.user);
      if (!userId) return res.status(401).json({ error: 'No autenticado' });

      const depId = await RCModel.getDepartamentoIdByUser(userId);
      if (!depId) return res.status(404).json({ error: 'Departamento no asignado.' });

      const { servicio = 'todos', rango = 'hoy' } = req.query;
      const result = await RCModel.getMainGraph(depId, servicio, rango);
      return res.json(result);
    } catch (err) { next(err); }
  },

  async residenteAlerts(req, res, next) {
    try {
      const userId = await RCModel.resolveUserId(req.user);
      if (!userId) return res.status(401).json({ error: 'No autenticado' });

      const depId = await RCModel.getDepartamentoIdByUser(userId);
      if (!depId) return res.status(404).json({ error: 'Departamento no asignado.' });

      const { limit = 20 } = req.query;
      const result = await RCModel.getResidenteAlerts(depId, limit);
      return res.json(result);
    } catch (err) { next(err); }
  },

  async residenteMarkAlertRead(req, res, next) {
    try {
      const userId = await RCModel.resolveUserId(req.user);
      if (!userId) return res.status(401).json({ error: 'No autenticado' });

      const depId = await RCModel.getDepartamentoIdByUser(userId);
      if (!depId) return res.status(404).json({ error: 'Departamento no asignado.' });

      const { id } = req.params;
      await RCModel.markAlertRead(id, depId);
      return res.json({ ok: true });
    } catch (err) { next(err); }
  },

  // SSE stream (residente/admin)
  sseStream(req, res) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no'
    });
    res.write('\n');
    sseClients.add(res);
    res.write(`event: ping\ndata: ${JSON.stringify({ t: Date.now() })}\n\n`);
    req.on('close', () => { sseClients.delete(res); });
  },

  // ======== Funciones para el ADMINISTRADOR ========

  async adminKPIs(req, res, next) {
    try { return res.json(await RCModel.getAdminKPIs()); }
    catch (err) { next(err); }
  },

  async adminHeatmap(req, res, next) {
    try { return res.json(await RCModel.getHeatmap()); }
    catch (err) { next(err); }
  },

  async adminTable(req, res, next) {
    try {
      const { page = 1, size = 20, sort = 'consumo_desc' } = req.query;
      return res.json(await RCModel.getAdminTable(Number(page), Number(size), String(sort)));
    } catch (err) { next(err); }
  },

  async adminAlerts(req, res, next) {
    try {
      const { tipo = 'todas', limit = 50 } = req.query;
      return res.json(await RCModel.getAdminAlerts(tipo, limit));
    } catch (err) { next(err); }
  },

  async adminAlertAction(req, res, next) {
    try {
      const { id, action } = req.params; // resolver|silenciar|leer
      await RCModel.setAlertState(id, action);
      sseBroadcast({ type: 'alert:update', id: Number(id), action });
      return res.json({ ok: true });
    } catch (err) { next(err); }
  },

  async adminTendencias(req, res, next) {
    try {
      // Agregado del edificio en ventana requerida
      const { servicio = 'todos', rango = 'semana' } = req.query;
      const dayjs = require('dayjs');
      const pool = require('../config/database');
      const now = dayjs();

      const from =
        rango === 'hoy' ? now.startOf('day') :
        rango === 'mes' ? now.subtract(30, 'day') :
        now.subtract(7, 'day');

      const fromStr = from.format('YYYY-MM-DD HH:mm:ss');
      const servicioFilter = servicio === 'todos' ? '' : 'AND s.nombre = ?';

      const paramsEd = [fromStr];
      if (servicio !== 'todos') paramsEd.push(servicio);

      const [serieEdificio] = await pool.query(
        `
        SELECT s.nombre AS servicio, s.unidad, SUM(c.valor) AS valor_total, c.fecha
        FROM consumos c
        JOIN servicios s ON s.id = c.servicio_id
        WHERE c.fecha >= ? ${servicioFilter}
        GROUP BY s.nombre, s.unidad, c.fecha
        ORDER BY c.fecha ASC
        `,
        paramsEd
      );

      // Para referencia, periodo anterior del mismo tamaño (simplificado)
      const windowDays = rango === 'mes' ? 30 : (rango === 'hoy' ? 1 : 7);
      const fromPrevStr = now.subtract(windowDays * 2, 'day').format('YYYY-MM-DD HH:mm:ss');

      const [serieEdificioPrev] = await pool.query(
        `
        SELECT s.nombre AS servicio, s.unidad, SUM(c.valor) AS valor_total, c.fecha
        FROM consumos c
        JOIN servicios s ON s.id = c.servicio_id
        WHERE c.fecha >= ? ${servicioFilter}
        GROUP BY s.nombre, s.unidad, c.fecha
        ORDER BY c.fecha ASC
        `,
        [fromPrevStr].concat(servicio !== 'todos' ? [servicio] : [])
      );

      return res.json({ serieEdificio, serieEdificioPrev });
    } catch (err) { next(err); }
  },

  async adminGetUmbrales(req, res, next) {
    try { return res.json(await RCModel.getUmbrales()); }
    catch (err) { next(err); }
  },

  async adminSetUmbral(req, res, next) {
    try {
      const { servicio, periodo, advertencia, critico } = req.body;
      await RCModel.upsertUmbral(servicio, periodo, advertencia, critico);
      sseBroadcast({ type: 'umbrales:update', servicio, periodo });
      return res.json({ ok: true });
    } catch (err) { next(err); }
  },

  async adminExport(req, res, next) {
    try {
      const { format = 'json', from, to, servicio = 'todos' } = req.query;
      const rows = await RCModel.exportConsumos(format, from, to, servicio);

      if (format === 'csv') {
        const header = 'departamento,servicio,unidad,valor,fecha';
        const csv = [
          header,
          ...rows.map(r => `${r.departamento},${r.servicio},${r.unidad},${r.valor},${dayjs(r.fecha).toISOString()}`)
        ].join('\n');
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="consumos.csv"');
        return res.send(csv);
      }
      return res.json(rows);
    } catch (err) { next(err); }
  },

  async adminIngesta(req, res, next) {
    try {
      const { departamentoNumero, servicio, valor, fecha } = req.body;
      if (!departamentoNumero || !servicio || typeof valor !== 'number') {
        return res.status(400).json({ error: 'Parámetros inválidos' });
      }
      const result = await RCModel.insertMedicion({ departamentoNumero, servicio, valor, fecha });

      // Notificaciones live
      sseBroadcast({ type: 'consumo:nuevo', departamentoNumero, servicio, valor, fecha: fecha || Date.now() });
      if (result.alert) {
        sseBroadcast({
          type: 'alert:nueva',
          servicio,
          severidad: result.alert,
          total: result.total,
          unidad: result.unidad,
          departamentoNumero
        });
      }
      return res.json({ ok: true, alert: result.alert || null });
    } catch (err) { next(err); }
  },

  async adminDeptoCards(req, res, next) {
    try {
      const { numero } = req.params;
      const depId = await RCModel.getDepartamentoIdByNumero(numero);
      if (!depId) return res.status(404).json({ error: 'Departamento no encontrado' });

      const data = await RCModel.getRealtimeCards(depId);
      return res.json(data);
    } catch (err) { next(err); }
  },

  async adminDeptoGrafico(req, res, next) {
    try {
      const { numero } = req.params;
      const depId = await RCModel.getDepartamentoIdByNumero(numero);
      if (!depId) return res.status(404).json({ error: 'Departamento no encontrado' });

      const { servicio = 'todos', rango = 'hoy' } = req.query;
      const result = await RCModel.getMainGraph(depId, servicio, rango);
      return res.json(result);
    } catch (err) { next(err); }
  },

  async adminDeptoAlertas(req, res, next) {
    try {
      const { numero } = req.params;
      const depId = await RCModel.getDepartamentoIdByNumero(numero);
      if (!depId) return res.status(404).json({ error: 'Departamento no encontrado' });

      const { limit = 20 } = req.query;
      const result = await RCModel.getResidenteAlerts(depId, limit);
      return res.json(result);
    } catch (err) { next(err); }
  },
  
};

module.exports = RCController;
