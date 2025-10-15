const pool = require('../config/database.js');

const VotacionModel = {
  async create({ titulo, opciones = [], creador_id = null }) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [r] = await conn.query(
        'INSERT INTO votaciones (titulo, creador_id, published) VALUES (?,?,0)',
        [titulo, creador_id]
      );
      const votacionId = r.insertId;

      // Insertar opciones
      if (!Array.isArray(opciones) || opciones.length < 2) {
        throw new Error('Se requieren al menos 2 opciones');
      }
      const values = opciones.map(op => [votacionId, op]);
      await conn.query(
        'INSERT INTO votacion_opciones (votacion_id, texto) VALUES ?',
        [values]
      );

      await conn.commit();
      return { id: votacionId, titulo };
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }
  },

  async listWithResults() {
    // Devuelve votaciones con sus opciones y conteos
    const [votaciones] = await pool.query(
      `SELECT v.id, v.titulo, v.created_at, v.published
       FROM votaciones v
       ORDER BY v.id DESC`
    );
    if (!votaciones.length) return [];

    const ids = votaciones.map(v => v.id);
    const [opciones] = await pool.query(
      `SELECT o.id, o.votacion_id, o.texto,
              (SELECT COUNT(*) FROM votacion_votos vv WHERE vv.opcion_id = o.id) AS votos
       FROM votacion_opciones o
       WHERE o.votacion_id IN (${ids.map(()=>'?').join(',')})
       ORDER BY o.id ASC`, ids
    );

    // Agrupar
    const map = new Map(votaciones.map(v => [v.id, { ...v, opciones: [], total: 0 }]));
    for (const o of opciones) {
      const v = map.get(o.votacion_id);
      const votos = Number(o.votos);
      v.opciones.push({ id: o.id, texto: o.texto, votos });
      v.total += votos;
    }
    return [...map.values()];
  },

  async remove(id) {
    const [res] = await pool.query('DELETE FROM votaciones WHERE id = ?', [id]);
    return res.affectedRows > 0;
  },

  async setPublished(id, published) {
    const [res] = await pool.query(
      'UPDATE votaciones SET published = ? WHERE id = ?',
      [published ? 1 : 0, id]
    );
    return res.affectedRows > 0;
  },

  async isPublished(id) {
    const [[row]] = await pool.query('SELECT published FROM votaciones WHERE id = ?', [id]);
    return row ? !!row.published : false;
  },

  async votar({ votacionId, opcionId, usuario_id = null, voter_token = null }) {
    // Evita votos duplicados por usuario en la misma votación
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      // Obtener opcion y su votacion
      const [[op]] = await conn.query(
        'SELECT id, votacion_id FROM votacion_opciones WHERE id = ?',
        [opcionId]
      );
      if (!op || op.votacion_id !== Number(votacionId)) {
        throw new Error('Opción inválida para esta votación');
      }

      // No permitir votos si la votación ya fue publicada
      const [[v]] = await conn.query('SELECT published FROM votaciones WHERE id = ?', [votacionId]);
      if (!v) throw new Error('Votación no existe');
      if (v.published) throw new Error('La votación ya fue publicada y está cerrada');

      // Insert con llaves ÚNICAS (usuario o token); si viola unique => error de duplicado
      const voterToken = voter_token ? String(voter_token).slice(0, 64) : null;
      await conn.query(
        `INSERT INTO votacion_votos (opcion_id, usuario_id, votacion_id, voter_token)
        VALUES (?,?,?,?)`,
        [opcionId, usuario_id || null, votacionId, voterToken]
      );

      await conn.commit();
      return true;
    } catch (e) {
      await conn.rollback();

      // Distinguir duplicado por constraint
      if (e && e.code === 'ER_DUP_ENTRY') {
        throw new Error('Ya votaste en esta votación');
      }
      throw e;
    } finally {
      conn.release();
    }
  }
};

module.exports = VotacionModel;