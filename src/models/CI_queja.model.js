const pool = require('../config/database.js');
const { cifrar, descifrar } = require("../utils/crypto");

const QuejaModel = {
  async findAll() {
    const [rows] = await pool.query(
      `SELECT q.id, q.asunto, q.descripcion, q.created_at,
              q.residente_id, q.contacto_email,
              u.nombre, u.apellido, u.correo,
              TRIM(CONCAT(COALESCE(u.nombre,''),' ',COALESCE(u.apellido,''))) AS residente_nombre,
              u.correo AS residente_email
         FROM quejas q
      LEFT JOIN usuario u ON u.id_usuario = q.residente_id
      ORDER BY q.id DESC`
    );
    // Para el admin, si no hay usuario ligado, usar contacto_email como fallback de correo
    rows[0].residente_email = descifrar(rows[0].residente_email);
    return rows.map(r => ({
      ...r,
      residente_nombre: r.residente_id ? r.residente_nombre : null,
      residente_email: r.residente_id ? r.residente_email : r.contacto_email
    }));
  },

  // Residente: historial por id y (rescate) por email
  async findMine({ residente_id, email = null }) {
    const params = [residente_id];
    let sql = `
      SELECT q.id, q.asunto, q.descripcion, q.created_at,
             q.residente_id, q.contacto_email
        FROM quejas q
       WHERE q.residente_id = ?
    `;
    if (email) {
      sql += ` OR (q.residente_id IS NULL AND q.contacto_email = ?)`;
      params.push(email);
    }
    sql += ` ORDER BY q.id DESC`;
    const [rows] = await pool.query(sql, params);
    return rows;
  },

  async findByUser(residente_id) {
    const [rows] = await pool.query(
      `SELECT q.id, q.asunto, q.descripcion, q.created_at,
              q.residente_id, q.contacto_email
        FROM quejas q
        WHERE q.residente_id = ?
        ORDER BY q.id DESC`,
        [residente_id]
    );
    return rows;
  },

  async create({ asunto, descripcion, residente_id = null, contacto_email = null }) {
    const [res] = await pool.query(
      'INSERT INTO quejas (asunto, descripcion, residente_id, contacto_email) VALUES (?,?,?,?)',
      [asunto, descripcion, residente_id, contacto_email]
    );
    return { id: res.insertId, asunto, descripcion, residente_id, contacto_email };
  }, 

  // ---- Respuestas ----
  async addRespuesta(queja_id, { respuesta, admin_id = null }) {
    const [res] = await pool.query(
      `INSERT INTO queja_respuestas (queja_id, admin_id, respuesta)
      VALUES (?,?,?)`,
      [queja_id, admin_id, respuesta]
    );
    return { id: res.insertId, queja_id, admin_id, respuesta };
  },

  async listRespuestas(queja_id) {
    const [rows] = await pool.query(
      `SELECT r.id, r.queja_id, r.respuesta, r.created_at,
              u.nombre AS admin_nombre, u.correo AS admin_email
        FROM queja_respuestas r
        LEFT JOIN usuario u ON u.id_usuario = r.admin_id
        WHERE r.queja_id = ?
        ORDER BY r.id ASC`,
        [queja_id]
    );
    return rows;
  }
};

module.exports = QuejaModel;