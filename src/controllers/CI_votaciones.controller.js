const VotacionModel = require('../models/CI_votacion.model.js');

const VotacionesController = {
  async list(_req, res) {
    try {
      const data = await VotacionModel.listWithResults();
      res.json({ ok: true, data });
    } catch (e) {
      console.error(e);
      res.status(500).json({ ok: false, message: 'Error listando votaciones' });
    }
  },

  async create(req, res) {
    try {
      const { titulo, opciones } = req.body;
      if (!titulo?.trim()) return res.status(400).json({ ok: false, message: 'titulo es requerido' });
      if (!Array.isArray(opciones) || opciones.length < 2) {
        return res.status(400).json({ ok: false, message: 'Se requieren mínimo 2 opciones' });
      }
      const created = await VotacionModel.create({
        titulo: titulo.trim(),
        opciones,
        creador_id: req.user?.id || null
      });
      res.status(201).json({ ok: true, data: created });
    } catch (e) {
      console.error(e);
      res.status(500).json({ ok: false, message: 'Error creando votación' });
    }
  },

  async votar(req, res) {
    try {
      const votacionId = Number(req.params.id);
      const { opcionId, voterToken } = req.body;
      if (Number.isNaN(votacionId) || !opcionId) {
        return res.status(400).json({ ok: false, message: 'Datos inválidos' });
      }
      await VotacionModel.votar({
        votacionId,
        opcionId,
        usuario_id: req.user?.id || null,
        voter_token: voterToken || null
      });
      res.json({ ok: true, message: 'Voto registrado' });
    } catch (e) {
      console.error(e);
      res.status(400).json({ ok: false, message: e.message || 'Error votando' });
    }
  },

  async remove(req, res) {
    try {
      const id = Number(req.params.id);
      if (Number.isNaN(id)) return res.status(400).json({ ok: false, message: 'ID inválido' });
      const ok = await VotacionModel.remove(id);
      if (!ok) return res.status(404).json({ ok: false, message: 'No encontrado' });
      res.json({ ok: true, message: 'Votación eliminada' });
    } catch (e) {
      console.error(e);
      res.status(500).json({ ok: false, message: 'Error eliminando votación' });
    }
  },

  async publish(req, res) {
    try {
      const id = Number(req.params.id);
      const { published } = req.body; // boolean
      if (Number.isNaN(id)) return res.status(400).json({ ok: false, message: 'ID inválido' });
      const ok = await VotacionModel.setPublished(id, !!published);
      if (!ok) return res.status(404).json({ ok: false, message: 'No encontrado' });
      res.json({ ok: true, message: !!published ? 'Resultados publicados' : 'Resultados ocultos' });
    } catch (e) {
      console.error(e);
      res.status(500).json({ ok: false, message: 'Error al actualizar publicación' });
    }
  }

};

module.exports = VotacionesController;