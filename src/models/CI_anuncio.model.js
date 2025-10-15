const pool = require("../config/database");

const AnuncioModel = {
  async findAll() {
    const [rows] = await pool.query(
      `SELECT a.id, a.titulo, a.texto, a.created_at,
              u.nombre AS autor_nombre, a.autor_id
       FROM anuncios a
       LEFT JOIN usuario u ON u.id_usuario = a.autor_id
       ORDER BY a.id DESC`
    );
    return rows;
  },

  async findById(id) {
    const [rows] = await pool.query(
      `SELECT a.id, a.titulo, a.texto, a.created_at,
              u.nombre AS autor_nombre, a.autor_id
       FROM anuncios a
       LEFT JOIN usuario u ON u.id_usuario = a.autor_id
       WHERE a.id = ? LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  },

  async create({ titulo, texto, autor_id = null }) {
    const [res] = await pool.query(
      'INSERT INTO anuncios (titulo, texto, autor_id) VALUES (?,?,?)',
      [titulo, texto, autor_id]
    );
    return { id: res.insertId, titulo, texto, autor_id };
  },

  async update(id, { titulo = null, texto = null }) {
    // Actualiza solo los campos provistos (IFNULL mantiene el valor anterior)
    const [res] = await pool.query(
      `UPDATE anuncios
         SET titulo = IFNULL(?, titulo),
             texto  = IFNULL(?, texto)
       WHERE id = ?`,
      [titulo, texto, id]
    );
    return res.affectedRows > 0;
  },

  async remove(id) {
    const [res] = await pool.query('DELETE FROM anuncios WHERE id = ?', [id]);
    return res.affectedRows > 0;
  }
};

module.exports = AnuncioModel;