// src/models/RCModel.js
// Modelo único para Recursos y Consumo (consultas compactas)
// CommonJS

const pool = require('../config/database'); // Tu pool mysql2/promise
const dayjs = require('dayjs');

const RCModel = {
  // =============== UTILIDADES ===============

  async resolveUserId(reqUser) {
    // Compatibilidad con tu auth: puede ser id_usuario o id
    return reqUser?.id_usuario ?? reqUser?.id ?? null;
  },

  // =============== RESIDENTE ===============

  async getDepartamentoIdByUser(userId) {
    // Tu User.js no maneja departamento_id, por eso buscamos mapeo en departamentos.residente_user_id
    const [rows] = await pool.query(
      'SELECT id FROM departamentos WHERE residente_user_id = ? LIMIT 1',
      [userId]
    );
    return rows.length ? rows[0].id : null;
  },

  async getDepartamentoIdByNumero(numero) {
    const [[row]] = await pool.query('SELECT id FROM departamentos WHERE numero = ? LIMIT 1', [numero]);
    return row ? row.id : null;
  },

  async getRealtimeCards(departamentoId) {
    // Últimos 30 minutos por servicio + valor reciente
    const since = dayjs().subtract(30, 'minute').format('YYYY-MM-DD HH:mm:ss');

    const [rows] = await pool.query(
      `
      SELECT s.id AS servicio_id, s.nombre AS servicio, s.unidad, c.valor, c.fecha
      FROM (
        SELECT servicio_id, MAX(fecha) AS max_fecha
        FROM consumos
        WHERE departamento_id = ?
        GROUP BY servicio_id
      ) t
      JOIN consumos c ON c.servicio_id = t.servicio_id AND c.fecha = t.max_fecha AND c.departamento_id = ?
      JOIN servicios s ON s.id = c.servicio_id
      ORDER BY s.id ASC
      `,
      [departamentoId, departamentoId]
    );

    const [series] = await pool.query(
      `
      SELECT s.nombre AS servicio, s.unidad, c.valor, c.fecha
      FROM consumos c
      JOIN servicios s ON s.id = c.servicio_id
      WHERE c.departamento_id = ? AND c.fecha >= ?
      ORDER BY c.fecha ASC
      `,
      [departamentoId, since]
    );

    return { current: rows, series };
  },

  async getMainGraph(departamentoId, servicio, rango) {
    let from;
    const now = dayjs();
    if (rango === 'hoy') from = now.startOf('day');
    else if (rango === 'semana') from = now.subtract(7, 'day');
    else if (rango === 'mes') from = now.subtract(30, 'day');
    else from = now.subtract(1, 'day');

    const fromStr = from.format('YYYY-MM-DD HH:mm:ss');
    const servicioFilter = servicio === 'todos' ? '' : 'AND s.nombre = ?';

    const params = [departamentoId, fromStr];
    if (servicio !== 'todos') params.push(servicio);

    // Serie A: consumo del departamento
    const [serieDepto] = await pool.query(
      `
      SELECT s.nombre AS servicio, s.unidad, c.valor, c.fecha
      FROM consumos c
      JOIN servicios s ON s.id = c.servicio_id
      WHERE c.departamento_id = ? AND c.fecha >= ? ${servicioFilter}
      ORDER BY c.fecha ASC
      `,
      params
    );

    // Serie B: promedio histórico del departamento (agregado por hora)
    const [serieDeptoProm] = await pool.query(
      `
      SELECT s.nombre AS servicio, s.unidad,
             AVG(c.valor) AS valor_prom, DATE_FORMAT(c.fecha, '%Y-%m-%d %H:00:00') AS fecha_hora
      FROM consumos c
      JOIN servicios s ON s.id = c.servicio_id
      WHERE c.departamento_id = ? AND c.fecha >= ? ${servicioFilter}
      GROUP BY s.nombre, s.unidad, fecha_hora
      ORDER BY fecha_hora ASC
      `,
      params
    );

    // Serie C: promedio del edificio (misma ventana)
    const paramsEd = [fromStr];
    if (servicio !== 'todos') paramsEd.push(servicio);

    const [serieEdificioProm] = await pool.query(
      `
      SELECT s.nombre AS servicio, s.unidad,
             AVG(c.valor) AS valor_prom, DATE_FORMAT(c.fecha, '%Y-%m-%d %H:00:00') AS fecha_hora
      FROM consumos c
      JOIN servicios s ON s.id = c.servicio_id
      WHERE c.fecha >= ? ${servicioFilter}
      GROUP BY s.nombre, s.unidad, fecha_hora
      ORDER BY fecha_hora ASC
      `,
      paramsEd
    );

    return { serieDepto, serieDeptoProm, serieEdificioProm };
  },

  async getResidenteAlerts(departamentoId, limit = 20) {
    const [rows] = await pool.query(
      `
      SELECT a.id, a.severidad, a.mensaje, a.estado, a.fecha, s.nombre AS servicio
      FROM alertas a
      LEFT JOIN servicios s ON s.id = a.servicio_id
      WHERE (a.departamento_id = ? OR a.departamento_id IS NULL)
      ORDER BY a.fecha DESC
      LIMIT ?
      `,
      [departamentoId, Number(limit)]
    );

    const [unreadRows] = await pool.query(
      `SELECT COUNT(*) AS unread FROM alertas WHERE (departamento_id = ? OR departamento_id IS NULL) AND estado = 'nueva'`,
      [departamentoId]
    );

    return { items: rows, unread: unreadRows[0].unread || 0 };
  },

  async markAlertRead(alertId, departamentoId) {
    await pool.query(
      `
      UPDATE alertas
      SET estado = 'leida'
      WHERE id = ? AND (departamento_id = ? OR departamento_id IS NULL)
      `,
      [alertId, departamentoId]
    );
  },

  // =============== ADMIN ===============

  async getAdminKPIs() {
    const [[totalActual]] = await pool.query(
      `
      SELECT SUM(c.valor) AS consumo_total_actual
      FROM (
        SELECT departamento_id, servicio_id, MAX(fecha) AS max_fecha
        FROM consumos
        GROUP BY departamento_id, servicio_id
      ) t
      JOIN consumos c
        ON c.departamento_id = t.departamento_id
       AND c.servicio_id = t.servicio_id
       AND c.fecha = t.max_fecha
      `
    );

    const [[activos]] = await pool.query(`SELECT COUNT(*) AS activos FROM departamentos WHERE activo = 1`);
    const [[tot]] = await pool.query(`SELECT COUNT(*) AS total FROM departamentos`);

    const [[alertasActivas]] = await pool.query(
      `
      SELECT
        SUM(CASE WHEN severidad='critica' AND estado IN ('nueva','leida') THEN 1 ELSE 0 END) AS criticas,
        SUM(CASE WHEN severidad='advertencia' AND estado IN ('nueva','leida') THEN 1 ELSE 0 END) AS advertencias
      FROM alertas
      `
    );

    // Ahorro mensual (comparado con mes anterior)
    const now = dayjs();
    const iniMes = now.startOf('month').format('YYYY-MM-DD HH:mm:ss');
    const iniMesPrev = now.subtract(1, 'month').startOf('month').format('YYYY-MM-DD HH:mm:ss');
    const iniMesPrevFin = now.startOf('month').format('YYYY-MM-DD HH:mm:ss');

    const [[consMes]] = await pool.query(
      `SELECT SUM(valor) AS total_mes FROM consumos WHERE fecha >= ?`,
      [iniMes]
    );
    const [[consMesPrev]] = await pool.query(
      `SELECT SUM(valor) AS total_mes_prev FROM consumos WHERE fecha >= ? AND fecha < ?`,
      [iniMesPrev, iniMesPrevFin]
    );

    const ahorroMensual = (consMesPrev.total_mes_prev || 0) - (consMes.total_mes || 0);

    return {
      consumoTotalActual: Number(totalActual.consumo_total_actual || 0),
      departamentos: { activos: activos.activos || 0, total: tot.total || 0 },
      alertas: {
        criticas: Number(alertasActivas.criticas || 0),
        advertencias: Number(alertasActivas.advertencias || 0)
      },
      ahorroMensual: Number(ahorroMensual || 0)
    };
  },

  async getHeatmap() {
    const [rows] = await pool.query(
      `
      SELECT d.id AS departamento_id, d.numero,
             s.nombre AS servicio, c.valor
      FROM (
        SELECT departamento_id, servicio_id, MAX(fecha) AS max_fecha
        FROM consumos
        GROUP BY departamento_id, servicio_id
      ) t
      JOIN consumos c ON c.departamento_id = t.departamento_id AND c.servicio_id = t.servicio_id AND c.fecha = t.max_fecha
      JOIN servicios s ON s.id = c.servicio_id
      JOIN departamentos d ON d.id = c.departamento_id
      ORDER BY d.numero ASC, s.id ASC
      `
    );

    const map = new Map();
    for (const r of rows) {
      if (!map.has(r.departamento_id)) {
        map.set(r.departamento_id, { departamentoId: r.departamento_id, numero: r.numero, servicios: {} });
      }
      map.get(r.departamento_id).servicios[r.servicio] = Number(r.valor);
    }
    return Array.from(map.values());
  },

  async getAdminTable(page = 1, size = 20, sort = 'consumo_desc') {
    const offset = (page - 1) * size;

    const [rows] = await pool.query(
      `
      SELECT d.id AS departamento_id, d.numero,
             MAX(CASE WHEN s.nombre='agua' THEN c.valor END) AS agua,
             MAX(CASE WHEN s.nombre='luz'  THEN c.valor END) AS luz,
             MAX(CASE WHEN s.nombre='gas'  THEN c.valor END) AS gas,
             MAX(a.severidad) AS severidad, MAX(a.estado) AS estado_alerta
      FROM departamentos d
      LEFT JOIN (
        SELECT c1.*
        FROM consumos c1
        JOIN (
          SELECT departamento_id, servicio_id, MAX(fecha) AS max_fecha
          FROM consumos
          GROUP BY departamento_id, servicio_id
        ) t ON t.departamento_id = c1.departamento_id AND t.servicio_id = c1.servicio_id AND t.max_fecha = c1.fecha
      ) c ON c.departamento_id = d.id
      LEFT JOIN servicios s ON s.id = c.servicio_id
      LEFT JOIN (
        SELECT departamento_id, MAX(fecha) AS max_fecha
        FROM alertas
        GROUP BY departamento_id
      ) ax ON ax.departamento_id = d.id
      LEFT JOIN alertas a ON a.departamento_id = d.id AND a.fecha = ax.max_fecha
      GROUP BY d.id, d.numero
      ORDER BY
        CASE WHEN ? = 'consumo_desc' THEN (IFNULL(agua,0)+IFNULL(luz,0)+IFNULL(gas,0)) END DESC,
        d.numero ASC
      LIMIT ? OFFSET ?
      `,
      [sort, Number(size), Number(offset)]
    );

    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM departamentos`);
    return { items: rows, page: Number(page), size: Number(size), total: Number(total) };
  },

  async getAdminAlerts(tipo = 'todas', limit = 50) {
    const where =
      tipo === 'criticas' ? "severidad = 'critica'"
      : tipo === 'advertencias' ? "severidad = 'advertencia'"
      : '1=1';

    const [rows] = await pool.query(
      `
      SELECT a.id, a.severidad, a.mensaje, a.estado, a.fecha, a.departamento_id, d.numero, s.nombre AS servicio
      FROM alertas a
      LEFT JOIN departamentos d ON d.id = a.departamento_id
      LEFT JOIN servicios s ON s.id = a.servicio_id
      WHERE ${where}
      ORDER BY a.fecha DESC
      LIMIT ?
      `,
      [Number(limit)]
    );
    return rows;
  },

  async setAlertState(alertId, action) {
    const next =
      action === 'resolver' ? 'resuelta' :
      action === 'silenciar' ? 'silenciada' :
      action === 'leer' ? 'leida' : null;
    if (!next) return;
    await pool.query(`UPDATE alertas SET estado = ? WHERE id = ?`, [next, alertId]);
  },

  async getUmbrales() {
    const [rows] = await pool.query(
      `SELECT u.id, s.nombre AS servicio, u.periodo, u.advertencia, u.critico
       FROM umbrales u JOIN servicios s ON s.id = u.servicio_id
       ORDER BY s.id, FIELD(u.periodo,'hora','dia','mes')`
    );
    return rows;
  },

  async upsertUmbral(servicio, periodo, advertencia, critico) {
    const [[srv]] = await pool.query(`SELECT id FROM servicios WHERE nombre = ?`, [servicio]);
    if (!srv) throw new Error('Servicio no válido');

    await pool.query(
      `
      INSERT INTO umbrales (servicio_id, periodo, advertencia, critico)
      VALUES (?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE advertencia = VALUES(advertencia), critico = VALUES(critico)
      `,
      [srv.id, periodo, advertencia, critico]
    );
  },

  async exportConsumos(format = 'json', from, to, servicio = 'todos') {
    let where = '1=1';
    const params = [];
    if (from) { where += ' AND c.fecha >= ?'; params.push(from); }
    if (to)   { where += ' AND c.fecha <= ?'; params.push(to); }
    if (servicio !== 'todos') { where += ' AND s.nombre = ?'; params.push(servicio); }

    const [rows] = await pool.query(
      `
      SELECT d.numero AS departamento, s.nombre AS servicio, s.unidad, c.valor, c.fecha
      FROM consumos c
      JOIN departamentos d ON d.id = c.departamento_id
      JOIN servicios s ON s.id = c.servicio_id
      WHERE ${where}
      ORDER BY c.fecha ASC
      `,
      params
    );
    return rows; // el controller convierte a CSV si se pide
  },

  // =============== INGESTA + ALERTADO ===============

  async insertMedicion({ departamentoNumero, servicio, valor, fecha = null }) {
    const [[dep]] = await pool.query(`SELECT id FROM departamentos WHERE numero = ?`, [departamentoNumero]);
    if (!dep) throw new Error('Departamento no encontrado');

    const [[srv]] = await pool.query(`SELECT id, unidad FROM servicios WHERE nombre = ?`, [servicio]);
    if (!srv) throw new Error('Servicio no válido');

    const when = fecha ? dayjs(fecha).format('YYYY-MM-DD HH:mm:ss') : dayjs().format('YYYY-MM-DD HH:mm:ss');

    await pool.query(
      `INSERT INTO consumos (departamento_id, servicio_id, valor, fecha) VALUES (?, ?, ?, ?)`,
      [dep.id, srv.id, valor, when]
    );

    // Umbrales 'hora'
    const oneHourAgo = dayjs(when).subtract(1, 'hour').format('YYYY-MM-DD HH:mm:ss');
    const [[sumHour]] = await pool.query(
      `
      SELECT SUM(valor) AS total
      FROM consumos
      WHERE departamento_id = ? AND servicio_id = ? AND fecha >= ? AND fecha <= ?
      `,
      [dep.id, srv.id, oneHourAgo, when]
    );

    const [[umb]] = await pool.query(
      `
      SELECT advertencia, critico FROM umbrales
      WHERE servicio_id = ? AND periodo = 'hora' LIMIT 1
      `,
      [srv.id]
    );

    if (umb) {
      const total = Number(sumHour.total || 0);
      if (total >= Number(umb.critico)) {
        await pool.query(
          `INSERT INTO alertas (departamento_id, servicio_id, severidad, mensaje) VALUES (?, ?, 'critica', ?)`,
          [dep.id, srv.id, `Consumo alto (${servicio}) en la última hora: ${total} ${srv.unidad}`]
        );
        return { alert: 'critica', total, unidad: srv.unidad };
      } else if (total >= Number(umb.advertencia)) {
        await pool.query(
          `INSERT INTO alertas (departamento_id, servicio_id, severidad, mensaje) VALUES (?, ?, 'advertencia', ?)`,
          [dep.id, srv.id, `Consumo elevado (${servicio}) en la última hora: ${total} ${srv.unidad}`]
        );
        return { alert: 'advertencia', total, unidad: srv.unidad };
      }
    }
    return { alert: null };
  }
};

module.exports = RCModel;
