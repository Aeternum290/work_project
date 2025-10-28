// /src/models/RAModel.js
// Modelo único (Areas, Reservas, Bloqueos, Facturas, Pagos) para el módulo RA.
// Mantiene las queries y reglas de negocio críticas (solapes, transacciones).

const pool = require('../config/database'); // promisePool
const mysql = require('mysql2/promise');
const { cifrar, descifrar } = require("../utils/crypto");

// Utilidad: normalizar rangos datetime y validar solapes
function toDateTime(s) {
  // admite "YYYY-MM-DD HH:mm" o ISO
  return new Date(s);
}

function overlap(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

const RAModel = {
  /* ========================= AREAS ========================= */
  getAreas: async () => {
    const sql = `SELECT id_area, nombre, descripcion, capacidad, estado_operativo
                 FROM area_comun
                 WHERE activo = 1
                 ORDER BY nombre`;
    const [rows] = await pool.query(sql);
    return rows;
  },

  /* ===================== DISPONIBILIDAD ===================== */
  // Devuelve reservas aprobadas/cancelables y bloqueos por fecha (día o mes),
  // y opcionalmente por área.
  getCalendario: async ({ area_id, desde, hasta }) => {
    const params = [];
    let areaFilter = '';
    if (area_id) {
      areaFilter = 'AND r.id_area = ?';
      params.push(area_id);
    }

    // Reservas aprobadas o pendientes (para que el user vea "ocupadas" potenciales)
    const sqlReservas = `
      SELECT r.id_reserva, r.id_area, r.id_usuario, r.fecha_inicio, r.fecha_fin, r.estado
      FROM reserva r
      WHERE r.fecha_inicio < ? AND r.fecha_fin > ?
      ${areaFilter}
      AND r.estado IN ('pendiente','aprobada')
    `;

    const sqlBloqueos = `
      SELECT b.id_bloqueo, b.id_area, b.fecha_inicio, b.fecha_fin, b.motivo
      FROM bloqueo_area b
      WHERE b.fecha_inicio < ? AND b.fecha_fin > ?
      ${area_id ? 'AND b.id_area = ?' : ''}
    `;

    const [reservas] = await pool.query(sqlReservas, [hasta, desde, ...(area_id ? [area_id] : [])]);
    const [bloqueos] = await pool.query(sqlBloqueos, [hasta, desde, ...(area_id ? [area_id] : [])]);

    return { reservas, bloqueos };
  },

  // Chequea disponibilidad dura contra reservas aprobadas/pendientes y bloqueos
  isDisponible: async ({ id_area, inicio, fin, exclude_reserva_id = null }) => {
    let sqlRes = `
      SELECT 1
      FROM reserva
      WHERE id_area = ?
        AND estado IN ('pendiente','aprobada')
        AND fecha_inicio < ? AND fecha_fin > ?
    `;
    const paramsRes = [id_area, fin, inicio];

    if (exclude_reserva_id) {
      sqlRes += ` AND id_reserva <> ?`;
      paramsRes.push(exclude_reserva_id);
    }

    const [r1] = await pool.query(sqlRes, paramsRes);
    if (r1.length) return false;

    const sqlBloq = `
      SELECT 1
      FROM bloqueo_area
      WHERE id_area = ?
        AND fecha_inicio < ? AND fecha_fin > ?
      LIMIT 1
    `;
    const [r2] = await pool.query(sqlBloq, [id_area, fin, inicio]);
    if (r2.length) return false;

    return true;
  },

  /* ========================= RESERVAS ======================= */
  crearReserva: async ({
    id_usuario,
    id_area,
    fecha,         // 'YYYY-MM-DD'
    hora_inicio,   // 'HH:mm'
    duracion_min,  // integer
    asistentes,
    telefono_ref,
    notas,
  }) => {
    const inicio = toDateTime(`${fecha} ${hora_inicio}`);
    const fin = new Date(inicio.getTime() + duracion_min * 60000);

    // validar disponibilidad
    const ok = await RAModel.isDisponible({ id_area, inicio, fin });
    if (!ok) {
      const err = new Error('El área no está disponible (bloqueada o reservada) en ese horario.');
      err.code = 'NO_DISPONIBLE';
      throw err;
    }

    const sql = `
      INSERT INTO reserva
      (id_usuario, id_area, fecha_inicio, fecha_fin, asistentes, telefono_ref, notas, estado, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'pendiente', NOW())
    `;
    const params = [
      id_usuario, id_area,
      inicio, fin,
      asistentes, telefono_ref || null, notas || null,
    ];
    const [result] = await pool.query(sql, params);
    return { id_reserva: result.insertId, fecha_inicio: inicio, fecha_fin: fin };
  },

  misReservas: async (id_usuario) => {
    const sql = `
      SELECT r.id_reserva, a.nombre AS area, r.fecha_inicio, r.fecha_fin,
             r.asistentes, r.telefono_ref, r.notas, r.estado
      FROM reserva r
      JOIN area_comun a ON a.id_area = r.id_area
      WHERE r.id_usuario = ?
      ORDER BY r.fecha_inicio DESC
    `;
    const [rows] = await pool.query(sql, [id_usuario]);
    return rows;
  },

  cancelarReservaUsuario: async ({ id_reserva, id_usuario }) => {
    // Solo si es del usuario y está en estado pendiente o aprobada futura
    const [rows] = await pool.query(
      `SELECT estado, fecha_inicio FROM reserva WHERE id_reserva = ? AND id_usuario = ?`,
      [id_reserva, id_usuario]
    );
    if (!rows.length) {
      const err = new Error('Reserva no encontrada.');
      err.code = 'NOT_FOUND';
      throw err;
    }
    const { estado, fecha_inicio } = rows[0];
    const ahora = new Date();
    if (!['pendiente', 'aprobada'].includes(estado) || new Date(fecha_inicio) <= ahora) {
      const err = new Error('No es posible cancelar esta reserva.');
      err.code = 'NO_CANCELABLE';
      throw err;
    }

    await pool.query(
      `UPDATE reserva SET estado = 'cancelada', updated_at = NOW() WHERE id_reserva = ?`,
      [id_reserva]
    );
    return true;
  },

  /* =================== APROBACIÓN (ADMIN) =================== */
  reservasPendientes: async () => {
    const sql = `
      SELECT r.id_reserva, u.nombre, u.apellido, a.nombre AS area,
             r.fecha_inicio, r.fecha_fin, r.asistentes, r.telefono_ref, r.notas, r.estado
      FROM reserva r
      JOIN usuario u ON u.id_usuario = r.id_usuario
      JOIN area_comun a ON a.id_area = r.id_area
      WHERE r.estado = 'pendiente'
      ORDER BY r.fecha_inicio ASC
    `;
    const [rows] = await pool.query(sql);
    return rows;
  },

  aprobarReserva: async ({ id_reserva, precio_total = 0 }) => {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      // 1) Validar que siga disponible
      const [[res]] = await conn.query(
        `SELECT id_area, fecha_inicio, fecha_fin, estado, id_usuario
         FROM reserva WHERE id_reserva = ? FOR UPDATE`,
        [id_reserva]
      );
      if (!res) throw Object.assign(new Error('Reserva no existe'), { code: 'NOT_FOUND' });
      if (res.estado !== 'pendiente')
        throw Object.assign(new Error('La reserva no está pendiente'), { code: 'BAD_STATE' });

      // Chequeo de disponibilidad final (con lock de línea para minimizar carrera)
      const disponible = await RAModel.isDisponible({
        id_area: res.id_area,
        inicio: new Date(res.fecha_inicio),
        fin: new Date(res.fecha_fin),
        exclude_reserva_id: Number(id_reserva), // <--- clave del fix
      });
      if (!disponible) throw Object.assign(new Error('Ya no hay disponibilidad'), { code: 'NO_DISPONIBLE' });

      // 2) Aprobar reserva
      await conn.query(
        `UPDATE reserva SET estado = 'aprobada', updated_at = NOW() WHERE id_reserva = ?`,
        [id_reserva]
      );

      // 3) Crear factura "pendiente"
      const [fact] = await conn.query(
        `INSERT INTO factura (id_reserva, id_usuario, monto_total, estado, created_at)
         VALUES (?, ?, ?, 'pendiente', NOW())`,
        [id_reserva, res.id_usuario, precio_total]
      );

      await conn.commit();
      return { id_factura: fact.insertId };
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }
  },

  rechazarReserva: async ({ id_reserva, motivo = null }) => {
    await pool.query(
      `UPDATE reserva SET estado = 'rechazada', motivo_rechazo = ?, updated_at = NOW()
       WHERE id_reserva = ? AND estado = 'pendiente'`,
      [motivo, id_reserva]
    );
    return true;
  },

  /* ========================= BLOQUEOS (ADMIN) ========================= */
  crearBloqueo: async ({ id_area, fecha_inicio, fecha_fin, motivo }) => {
    // Verificar que no solape con reservas aprobadas/pendientes
    const ok = await RAModel.isDisponible({
      id_area,
      inicio: new Date(fecha_inicio),
      fin: new Date(fecha_fin),
    });
    if (!ok) {
      const err = new Error('No se puede bloquear: existe reserva o bloqueo en el rango.');
      err.code = 'NO_DISPONIBLE';
      throw err;
    }

    const [result] = await pool.query(
      `INSERT INTO bloqueo_area (id_area, fecha_inicio, fecha_fin, motivo, created_at)
       VALUES (?, ?, ?, ?, NOW())`,
      [id_area, fecha_inicio, fecha_fin, motivo]
    );
    return { id_bloqueo: result.insertId };
  },

  listarBloqueos: async ({ id_area, desde, hasta }) => {
    const params = [hasta, desde];
    let filter = '';
    if (id_area) {
      filter = 'AND id_area = ?';
      params.push(id_area);
    }
    const [rows] = await pool.query(
      `SELECT id_bloqueo, id_area, fecha_inicio, fecha_fin, motivo
       FROM bloqueo_area
       WHERE fecha_inicio < ? AND fecha_fin > ? ${filter}
       ORDER BY fecha_inicio ASC`,
      params
    );
    return rows;
  },

  eliminarBloqueo: async (id_bloqueo) => {
    await pool.query(`DELETE FROM bloqueo_area WHERE id_bloqueo = ?`, [id_bloqueo]);
    return true;
  },

  /* ==================== FACTURAS / PAGOS (USER/ADMIN) ==================== */
  facturasDeUsuario: async (id_usuario) => {
    const [rows] = await pool.query(
      `SELECT f.id_factura, f.id_reserva, f.monto_total, f.estado, f.created_at,
              r.fecha_inicio, r.fecha_fin, a.nombre AS area
       FROM factura f
       JOIN reserva r ON r.id_reserva = f.id_reserva
       JOIN area_comun a ON a.id_area = r.id_area
       WHERE f.id_usuario = ?
       ORDER BY f.created_at DESC`,
      [id_usuario]
    );
    return rows;
  },

  pagarFactura: async ({ id_factura, id_usuario, tarjeta }) => {
    // Simulación: validación superficial de tarjeta
    if (!tarjeta || !tarjeta.numero || !tarjeta.cvv || !tarjeta.exp) {
      const err = new Error('Datos de tarjeta incompletos');
      err.code = 'TARJETA_INVALIDA';
      throw err;
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [[f]] = await conn.query(
        `SELECT id_factura, estado, monto_total FROM factura WHERE id_factura = ? AND id_usuario = ? FOR UPDATE`,
        [id_factura, id_usuario]
      );
      if (!f) throw Object.assign(new Error('Factura no encontrada'), { code: 'NOT_FOUND' });
      if (f.estado !== 'pendiente')
        throw Object.assign(new Error('La factura no está pendiente'), { code: 'BAD_STATE' });

      // marcar como pagada
      await conn.query(
        `UPDATE factura SET estado = 'pagada', updated_at = NOW() WHERE id_factura = ?`,
        [id_factura]
      );

      // registrar pago
      await conn.query(
        `INSERT INTO pago (id_factura, monto, metodo, ref_externa, created_at)
         VALUES (?, ?, 'tarjeta_simulada', ?, NOW())`,
        [id_factura, f.monto_total, `SIM-${Date.now()}`]
      );

      await conn.commit();
      return true;
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }
  },

  solicitarReembolso: async ({ id_factura, id_usuario }) => {
    // Pasa a "reembolso_pendiente" y cancela la reserva asociada si es futura
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [[f]] = await conn.query(
        `SELECT f.id_factura, f.estado, r.id_reserva, r.fecha_inicio, r.estado AS estado_reserva
         FROM factura f
         JOIN reserva r ON r.id_reserva = f.id_reserva
         WHERE f.id_factura = ? AND f.id_usuario = ? FOR UPDATE`,
        [id_factura, id_usuario]
      );
      if (!f) throw Object.assign(new Error('Factura no encontrada'), { code: 'NOT_FOUND' });
      if (f.estado !== 'pagada')
        throw Object.assign(new Error('Solo se puede pedir reembolso de una factura pagada'), { code: 'BAD_STATE' });

      // cancelar reserva si es futura y estaba aprobada
      const ahora = new Date();
      if (['aprobada', 'pendiente'].includes(f.estado_reserva) && new Date(f.fecha_inicio) > ahora) {
        await conn.query(
          `UPDATE reserva SET estado = 'cancelada', updated_at = NOW() WHERE id_reserva = ?`,
          [f.id_reserva]
        );
      }

      await conn.query(
        `UPDATE factura SET estado = 'reembolso_pendiente', updated_at = NOW() WHERE id_factura = ?`,
        [id_factura]
      );

      await conn.commit();
      return true;
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }
  },

  // ADMIN procesa el reembolso
  reembolsar: async ({ id_factura }) => {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [[f]] = await conn.query(
        `SELECT id_factura, estado FROM factura WHERE id_factura = ? FOR UPDATE`,
        [id_factura]
      );
      if (!f) throw Object.assign(new Error('Factura no encontrada'), { code: 'NOT_FOUND' });
      if (f.estado !== 'reembolso_pendiente')
        throw Object.assign(new Error('La factura no está en reembolso pendiente'), { code: 'BAD_STATE' });

      await conn.query(
        `UPDATE factura SET estado = 'reembolsada', updated_at = NOW() WHERE id_factura = ?`,
        [id_factura]
      );

      await conn.query(
        `INSERT INTO pago (id_factura, monto, metodo, ref_externa, created_at)
         SELECT id_factura, -monto_total, 'devolucion', CONCAT('DEV-', UNIX_TIMESTAMP()), NOW()
         FROM factura WHERE id_factura = ?`,
        [id_factura]
      );

      await conn.commit();
      return true;
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }
  },

  // (Opcional) tablero de pagos reciente para admin
pagosRecientes: async (limit = 20) => {
  const [rows] = await pool.query(
    `SELECT 
        p.id_pago, p.id_factura, p.monto, p.metodo, p.ref_externa, p.created_at,
        f.estado AS estado_factura,
        u.nombre  AS user_nombre,
        u.apellido AS user_apellido,
        a.nombre AS area_nombre
     FROM pago p
     JOIN factura f   ON f.id_factura = p.id_factura
     JOIN reserva r   ON r.id_reserva = f.id_reserva
     JOIN area_comun a ON a.id_area = r.id_area
     JOIN usuario u   ON u.id_usuario = f.id_usuario
     ORDER BY p.created_at DESC
     LIMIT ?`,
    [Number(limit) || 20]
  );
  return rows;
},


  getFacturaByIdForUser: async (id_factura, id_usuario) => {
    const [rows] = await pool.query(
      `SELECT f.id_factura, f.id_reserva, f.monto_total, f.estado, f.created_at,
              r.fecha_inicio, r.fecha_fin, r.asistentes, r.telefono_ref, r.notas,
              a.id_area, a.nombre AS area_nombre,
              u.id_usuario, u.nombre AS user_nombre, u.apellido AS user_apellido, u.correo AS user_email
        FROM factura f
        JOIN reserva r ON r.id_reserva = f.id_reserva
        JOIN area_comun a ON a.id_area = r.id_area
        JOIN usuario u ON u.id_usuario = f.id_usuario
        WHERE f.id_factura = ? AND f.id_usuario = ?`,
      [id_factura, id_usuario]
    );
    rows[0].user_email = descifrar(rows[0].user_email);
    return rows[0] || null;
  },

};

module.exports = RAModel;
