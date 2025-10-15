const ChatModel = require('../models/CI_chat.model.js');
const pool = require("../config/database.js");

const ChatController = {
  async list(_req, res) {
    try {
      const data = await ChatModel.findAll(150);
      res.json({ ok: true, data });
    } catch (e) {
      console.error(e);
      res.status(500).json({ ok: false, message: 'Error listando mensajes' });
    }
  },

  async create(req, res) {
    try {
      const { texto, rol = 'residente' } = req.body;
      if (!texto?.trim()) return res.status(400).json({ ok: false, message: 'texto es requerido' });

      let autor = null;
      if (req.user?.id) {
        const [[u]] = await pool.query(
          'SELECT nombre, apellido FROM usuario WHERE id_usuario = ? LIMIT 1',
          [req.user.id]
        );
        if (u) autor = [u.nombre, u.apellido].filter(Boolean).join(' ').trim() || null;
      }

      const created = await ChatModel.create({
        texto: texto.trim(),
        rol,
        autor
      });
      res.status(201).json({ ok: true, data: created });
    } catch (e) {
      console.error(e);
      res.status(500).json({ ok: false, message: 'Error enviando mensaje' });
    }
  }
};

module.exports = ChatController;
