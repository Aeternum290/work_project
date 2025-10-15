const CalendarioModel = require('../models/CI_calendario.model.js') ;

const CalendarioController = {
  async list(req, res) {
    try {
      const { from, to, scope } = req.query; // scope=admin|resident
      const includePrivate = scope === 'admin';
      const data = await CalendarioModel.listWindow({ from, to, includePrivate });
      res.json({ ok: true, data });
    } catch (e) {
      console.error(e);
      res.status(500).json({ ok: false, message: 'Error listando eventos' });
    }
  },

  async create(req, res) {
    try {
      const evt = req.body;
      if (!evt.titulo?.trim() || !evt.start_dt) {
        return res.status(400).json({ ok: false, message: 'titulo y start_dt son requeridos' });
      }
      evt.created_by = req.user?.id || null;
      const created = await CalendarioModel.create(evt);
      res.status(201).json({ ok: true, data: created });
    } catch (e) {
      console.error(e);
      res.status(500).json({ ok: false, message: 'Error creando evento' });
    }
  },

  async update(req, res) {
    try {
      const id = Number(req.params.id);
      if (Number.isNaN(id)) return res.status(400).json({ ok: false, message: 'ID inválido' });
      const ok = await CalendarioModel.update(id, req.body || {});
      if (!ok) return res.status(404).json({ ok: false, message: 'No encontrado' });
      res.json({ ok: true, message: 'Evento actualizado' });
    } catch (e) {
      console.error(e);
      res.status(500).json({ ok: false, message: 'Error actualizando evento' });
    }
  },

  async remove(req, res) {
    try {
      const id = Number(req.params.id);
      if (Number.isNaN(id)) return res.status(400).json({ ok: false, message: 'ID inválido' });
      const ok = await CalendarioModel.remove(id);
      if (!ok) return res.status(404).json({ ok: false, message: 'No encontrado' });
      res.json({ ok: true, message: 'Evento eliminado' });
    } catch (e) {
      console.error(e);
      res.status(500).json({ ok: false, message: 'Error eliminando evento' });
    }
  },

  async rsvp(req, res) {
    try {
      const id = Number(req.params.id);
      const { status, deviceToken } = req.body;
      if (!['yes','no','maybe'].includes(status)) {
        return res.status(400).json({ ok: false, message: 'status inválido' });
      }
      await CalendarioModel.rsvp({
        event_id: id,
        user_id: req.user?.id || null,
        device_token: req.user?.id ? null : (deviceToken || null),
        status
      });
      res.json({ ok: true, message: 'Asistencia registrada' });
    } catch (e) {
      console.error(e);
      res.status(500).json({ ok: false, message: 'Error registrando asistencia' });
    }
  }
};

module.exports = CalendarioController;