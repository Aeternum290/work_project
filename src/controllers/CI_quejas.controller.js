const QuejaModel = require('../models/CI_queja.model.js');

const QuejasController = {
  async list(_req, res) {
    try {
      const data = await QuejaModel.findAll();
      res.json({ ok: true, data });
    } catch (e) {
      console.error(e);
      res.status(500).json({ ok: false, message: 'Error listando quejas' });
    }
  },

  // RESIDENTE: historial (requiere req.user.id)
  async listMine(req, res) {
    try {
      const uid = req.user?.id;
      const email = req.user?.email || null;
      if (!uid) return res.status(401).json({ ok: false, message: 'No autenticado' });
      const data = await QuejaModel.findMine({ residente_id: uid, email });
      res.json({ ok: true, data });
    } catch (e) {
      console.error(e);
      res.status(500).json({ ok: false, message: 'Error listando tus quejas' });
    }
  },

  async create(req, res) {
    try {
      const { asunto, descripcion } = req.body;
      if (!asunto?.trim() || !descripcion?.trim()) {
        return res.status(400).json({ ok: false, message: 'asunto y descripcion son requeridos' });
      }
      const created = await QuejaModel.create({
        asunto: asunto.trim(),
        descripcion: descripcion.trim(),
        residente_id: req.user.id,
        contacto_email: req.user.email || null
      });
      res.status(201).json({ ok: true, data: created });
    } catch (e) {
      console.error(e);
      res.status(500).json({ ok: false, message: 'Error creando queja' });
    }
  },

  // ADMIN: responder una queja
  async responder(req, res) {
    try {
      const quejaId = Number(req.params.id);
      const { respuesta } = req.body;
      if (Number.isNaN(quejaId)) return res.status(400).json({ ok: false, message: 'ID inválido' });
      if (!respuesta?.trim()) return res.status(400).json({ ok: false, message: 'respuesta es requerida' });

      const created = await QuejaModel.addRespuesta(quejaId, {
        respuesta: respuesta.trim(),
        admin_id: req.user?.id || null
      });
      res.status(201).json({ ok: true, data: created, message: 'Respuesta registrada' });
    } catch (e) {
      console.error(e);
      res.status(500).json({ ok: false, message: 'Error respondiendo queja' });
    }
  },

  // ADMIN/RESIDENTE: ver respuestas de una queja
  async respuestas(req, res) {
    try {
      const quejaId = Number(req.params.id);
      if (Number.isNaN(quejaId)) return res.status(400).json({ ok: false, message: 'ID inválido' });
      const data = await QuejaModel.listRespuestas(quejaId);
      res.json({ ok: true, data });
    } catch (e) {
      console.error(e);
      res.status(500).json({ ok: false, message: 'Error listando respuestas' });
    }
  }
};

module.exports = QuejasController;