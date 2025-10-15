const pool = require('../config/database.js');

const ChatModel = {
  async findAll(limit = 100) {
    const [rows] = await pool.query(
      `SELECT id, texto, autor, rol, created_at
       FROM chat_mensajes
       ORDER BY id DESC
       LIMIT ?`, [limit]
    );
    return rows.reverse(); // mostrar del antiguo al nuevo
  },

  async create({ texto, autor = null, rol = 'residente' }) {
    const [res] = await pool.query(
      'INSERT INTO chat_mensajes (texto, autor, rol) VALUES (?,?,?)',
      [texto, autor, rol]
    );
    return { id: res.insertId, texto, autor, rol };
  }
};

module.exports = ChatModel;