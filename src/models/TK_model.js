// src/models/TKModel.js
// Compacto: todo lo relativo a tickets, imágenes, comentarios y asignaciones aquí.

const pool = require("../config/database"); // mysql2 promise pool

// Estados y urgencias permitidos (útil para validación de negocio)
const ALLOWED_STATUS = ["pendiente", "en_progreso", "resuelto", "cerrado", "cancelado"];
const ALLOWED_URGENCY = ["baja", "media", "alta", "urgente"];
function formatDateForMySQL(dateValue) {
    if (!dateValue) return null;
    
    if (typeof dateValue === 'string') {
        // Si ya es string en formato MySQL, retornar tal cual
        if (dateValue.match(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)) {
            return dateValue;
        }
        // Convertir formato ISO
        return dateValue.replace('T', ' ').replace('Z', '').split('.')[0];
    }
    
    if (dateValue instanceof Date) {
        // Si es objeto Date, convertir a formato MySQL
        return dateValue.toISOString().slice(0, 19).replace('T', ' ');
    }
    
    return dateValue;
}
const TKModel = {
  // Crear ticket base (residente)
  async createTicket({ userId, categoria, titulo, descripcion, urgencia, isPublic }) {
    const sql = `
      INSERT INTO tk_ticket (id_usuario, categoria, titulo, descripcion, urgencia, estado, is_public)
      VALUES (?, ?, ?, ?, ?, 'pendiente', ?)
    `;
    const [res] = await pool.query(sql, [
      userId, categoria, titulo, descripcion, urgencia, isPublic ? 1 : 0,
    ]);
    return res.insertId;
  },

  // Insertar imágenes asociadas
  async addImages(ticketId, files) {
    if (!files?.length) return;
    const sql = `INSERT INTO tk_ticket_image (id_ticket, path, original_name, mime) VALUES ?`;
    const values = files.map(f => [ticketId, f.path.replace(/\\/g, "/"), f.originalname, f.mimetype]);
    await pool.query(sql, [values]);
  },

  // Listado propio (residente) con filtros simples
  async listTicketsByUser(userId, { estado, desde, hasta }) {
    let sql = `SELECT t.*, 
                  (SELECT COUNT(*) FROM tk_ticket_image i WHERE i.id_ticket = t.id_ticket) AS images_count
               FROM tk_ticket t WHERE t.id_usuario = ?`;
    const params = [userId];

    if (estado) { sql += ` AND t.estado = ?`; params.push(estado); }
    if (desde)  { sql += ` AND DATE(t.created_at) >= ?`; params.push(desde); }
    if (hasta)  { sql += ` AND DATE(t.created_at) <= ?`; params.push(hasta); }

    sql += ` ORDER BY t.created_at DESC`;
    const [rows] = await pool.query(sql, params);
    return rows;
  },

  // Listado público (visible para todos)
  async listPublicTickets({ estado, categoria, urgencia, desde, hasta }) {
    let sql = `SELECT t.*, u.nombre, u.apellido
               FROM tk_ticket t 
               JOIN usuario u ON u.id_usuario = t.id_usuario
               WHERE t.is_public = 1`;
    const params = [];
    if (estado)    { sql += ` AND t.estado = ?`; params.push(estado); }
    if (categoria) { sql += ` AND t.categoria = ?`; params.push(categoria); }
    if (urgencia)  { sql += ` AND t.urgencia = ?`; params.push(urgencia); }
    if (desde)     { sql += ` AND DATE(t.created_at) >= ?`; params.push(desde); }
    if (hasta)     { sql += ` AND DATE(t.created_at) <= ?`; params.push(hasta); }

    sql += ` ORDER BY t.created_at DESC`;
    const [rows] = await pool.query(sql, params);
    return rows;
  },

  // Detalle de ticket (con imágenes, comentarios y última asignación)
  async getTicketDetails(ticketId) {
    const [[ticket]] = await pool.query(
      `SELECT t.*, u.nombre, u.apellido 
       FROM tk_ticket t 
       JOIN usuario u ON u.id_usuario = t.id_usuario
       WHERE t.id_ticket = ?`,
      [ticketId]
    );
    if (!ticket) return null;

    const [images] = await pool.query(
      `SELECT id_image, path, original_name, mime FROM tk_ticket_image WHERE id_ticket = ? ORDER BY id_image ASC`,
      [ticketId]
    );
    const [comments] = await pool.query(
      `SELECT c.*, u.nombre, u.apellido 
       FROM tk_ticket_comment c 
       LEFT JOIN usuario u ON u.id_usuario = c.id_usuario
       WHERE c.id_ticket = ? ORDER BY c.created_at ASC`,
      [ticketId]
    );
    const [assign] = await pool.query(
      `SELECT * FROM tk_ticket_assignment WHERE id_ticket = ? ORDER BY assigned_at DESC LIMIT 1`,
      [ticketId]
    );

    return { ticket, images, comments, assignment: assign[0] || null };
  },

  // Comentarios (residente y admin)
  async addComment({ ticketId, userId, comment, byAdmin }) {
    const sql = `
      INSERT INTO tk_ticket_comment (id_ticket, id_usuario, comment, by_admin)
      VALUES (?, ?, ?, ?)
    `;
    const [res] = await pool.query(sql, [ticketId, userId || null, comment, byAdmin ? 1 : 0]);
    return res.insertId;
  },

  // Listado admin con filtros
  async listAdminTickets({ estado, categoria, urgencia, tecnico, limit = 100, offset = 0 }) {
    let sql = `
      SELECT 
        t.*,
        u.nombre, u.apellido,
        (
          SELECT JSON_OBJECT(
            'tecnico', a.tecnico,
            'especialidad', a.especialidad,
            'fecha_envio', a.fecha_envio
          )
          FROM tk_ticket_assignment a
          WHERE a.id_ticket = t.id_ticket
          ORDER BY a.assigned_at DESC
          LIMIT 1
        ) AS asignacion
      FROM tk_ticket t
      JOIN usuario u ON u.id_usuario = t.id_usuario
      WHERE 1=1
    `;
    const params = [];
    if (estado)    { sql += ` AND t.estado = ?`; params.push(estado); }
    if (categoria) { sql += ` AND t.categoria = ?`; params.push(categoria); }
    if (urgencia)  { sql += ` AND t.urgencia = ?`; params.push(urgencia); }
    if (tecnico)   { 
      sql += ` AND EXISTS (
        SELECT 1 FROM tk_ticket_assignment a
        WHERE a.id_ticket = t.id_ticket AND a.tecnico LIKE ?
      )`;
      params.push(`%${tecnico}%`);
    }
    sql += `
      ORDER BY 
        CASE t.estado 
          WHEN 'pendiente'    THEN 1 
          WHEN 'en_progreso'  THEN 2 
          WHEN 'resuelto'     THEN 3
          WHEN 'cerrado'      THEN 4
          WHEN 'cancelado'    THEN 5
          ELSE 9 
        END, t.created_at ASC
      LIMIT ? OFFSET ?
    `;
    params.push(Number(limit), Number(offset));
    const [rows] = await pool.query(sql, params);
    return rows;
  },

  // Asignar técnico
  async assignTech(ticketId, { tecnico, especialidad, fecha_envio, costo }) {
    const sql = `
      INSERT INTO tk_ticket_assignment (id_ticket, tecnico, especialidad, fecha_envio, costo)
      VALUES (?, ?, ?, ?, ?)
    `;
    await pool.query(sql, [ticketId, tecnico, especialidad, formatDateForMySQL(fecha_envio), costo ?? null]);
  },

  // Cambiar estado
  async updateStatus(ticketId, nuevoEstado) {
    if (!ALLOWED_STATUS.includes(nuevoEstado)) {
      const err = new Error("Estado no permitido");
      err.status = 400;
      throw err;
    }
    await pool.query(`UPDATE tk_ticket SET estado = ?, updated_at = NOW() WHERE id_ticket = ?`, [nuevoEstado, ticketId]);
  },

  // Subir imágenes de solución (admin)
  async addSolutionImages(ticketId, files) {
    if (!files?.length) return;
    const sql = `INSERT INTO tk_ticket_solution_image (id_ticket, path, original_name, mime) VALUES ?`;
    const values = files.map(f => [ticketId, f.path.replace(/\\/g, "/"), f.originalname, f.mimetype]);
    await pool.query(sql, [values]);
  },

  // Cerrar ticket y guardar reporte final
  async closeTicket(ticketId, reporteFinal) {
    await pool.query(
      `UPDATE tk_ticket SET estado = 'cerrado', reporte_final = ?, closed_at = NOW(), updated_at = NOW() WHERE id_ticket = ?`,
      [reporteFinal, ticketId]
    );
  },

  // Cambiar visibilidad
  async setVisibility(ticketId, isPublic) {
    await pool.query(`UPDATE tk_ticket SET is_public = ?, updated_at = NOW() WHERE id_ticket = ?`, [isPublic ? 1 : 0, ticketId]);
  },

  // Datos para PDF final
  async getTicketForPdf(ticketId) {
    const details = await this.getTicketDetails(ticketId);
    if (!details) return null;
    const [solImgs] = await pool.query(
      `SELECT id_image, path, original_name FROM tk_ticket_solution_image WHERE id_ticket = ? ORDER BY id_image ASC`,
      [ticketId]
    );
    return { ...details, solutionImages: solImgs };
  },

  ALLOWED_STATUS,
  ALLOWED_URGENCY
};

module.exports = TKModel;
