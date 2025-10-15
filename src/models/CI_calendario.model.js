const pool = require('../config/database.js') ;

const WEEK_MAP = { MO:1, TU:2, WE:3, TH:4, FR:5, SA:6, SU:0 };

function inRange(date, from, to) {
  return (!from || date >= from) && (!to || date <= to);
}

function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function addWeeks(d, n) { return addDays(d, 7*n); }
function addMonths(d, n) { const x = new Date(d); x.setMonth(x.getMonth() + n); return x; }

function clone(o){ return JSON.parse(JSON.stringify(o)); }

/**
 * Expande recurrences básicas (NONE/DAILY/WEEKLY/MONTHLY) dentro de [from,to]
 * Devuelve ocurrencias con campos: id, start, end, base_id (id original), etc.
 */
function expandRecurrences(events, fromISO, toISO) {
  const from = fromISO ? new Date(fromISO) : null;
  const to   = toISO   ? new Date(toISO)   : null;

  const out = [];
  for (const ev of events) {
    const baseStart = new Date(ev.start_dt);
    const baseEnd   = ev.end_dt ? new Date(ev.end_dt) : null;
    const until     = ev.rec_until ? new Date(ev.rec_until) : null;
    const limitTo   = to && until ? (to < until ? to : until) : (to || until);

    if (ev.recurrence === 'NONE') {
      if ((!from || baseStart >= from) && (!to || baseStart <= to)) {
        out.push({ ...ev, base_id: ev.id, occ_start: baseStart, occ_end: baseEnd });
      }
      continue;
    }

    const interval = Math.max(1, Number(ev.rec_interval || 1));
    if (ev.recurrence === 'DAILY') {
      let curS = new Date(baseStart);
      let curE = baseEnd ? new Date(baseEnd) : null;
      while (from && curS < from) {
        curS.setDate(curS.getDate() + interval);
        if (curE) curE.setDate(curE.getDate() + interval);
        if (until && curS > until) break;
      }
      while (!limitTo || curS <= limitTo) {
        if ((!from || curS >= from) && (!to || curS <= to)) {
          out.push({ ...ev, base_id: ev.id, occ_start: new Date(curS), occ_end: curE ? new Date(curE) : null });
        }
        curS.setDate(curS.getDate() + interval);
        if (curE) curE.setDate(curE.getDate() + interval);
        if (until && curS > until) break;
      }
    } else if (ev.recurrence === 'WEEKLY') {
      const WEEK_MAP = { MO:1, TU:2, WE:3, TH:4, FR:5, SA:6, SU:0 };
      const by = (ev.rec_byweekday || '').split(',').map(s=>s.trim()).filter(Boolean);
      let weekStart = new Date(baseStart);
      const d = weekStart.getDay(); const diffToMonday = (d === 0 ? -6 : 1 - d);
      weekStart.setDate(weekStart.getDate() + diffToMonday);

      while (from && weekStart < new Date(from.getFullYear(), from.getMonth(), from.getDate() - 7)) {
        weekStart.setDate(weekStart.getDate() + 7 * interval);
        if (until && weekStart > until) break;
      }
      while (!limitTo || weekStart <= limitTo) {
        for (const code of by.length ? by : ['MO']) {
          const dayIdx = WEEK_MAP[code] ?? 1;
          const curS = new Date(weekStart); curS.setDate(weekStart.getDate() + (dayIdx - 1));
          let curE = null;
          if (baseEnd) curE = new Date(curS.getTime() + (baseEnd - baseStart));
          if (until && curS > until) continue;
          if ((!from || curS >= from) && (!to || curS <= to)) {
            out.push({ ...ev, base_id: ev.id, occ_start: curS, occ_end: curE });
          }
        }
        weekStart.setDate(weekStart.getDate() + 7 * interval);
        if (until && weekStart > until) break;
      }
    }

    // MONTHLY
    else if (ev.recurrence === 'MONTHLY') {
      let curS = new Date(baseStart);
      let curE = baseEnd ? new Date(baseEnd) : null;
      while (from && curS < from) {
        curS.setMonth(curS.getMonth() + interval);
        if (curE) curE.setMonth(curE.getMonth() + interval);
        if (until && curS > until) break;
      }
      while (!limitTo || curS <= limitTo) {
        if ((!from || curS >= from) && (!to || curS <= to)) {
          out.push({ ...ev, base_id: ev.id, occ_start: new Date(curS), occ_end: curE ? new Date(curE) : null });
        }
        curS.setMonth(curS.getMonth() + interval);
        if (curE) curE.setMonth(curE.getMonth() + interval);
        if (until && curS > until) break;
      }
    }
  }

  out.sort((a,b)=> a.occ_start - b.occ_start);

  // IMPORTANT: NO usar JSON stringify; mantén Date y convierte a ISO aquí
  return out.map(e => {
    const r = { ...e };
    r.occ_start = r.occ_start instanceof Date ? r.occ_start.toISOString() : new Date(r.occ_start).toISOString();
    r.occ_end   = r.occ_end   ? (r.occ_end instanceof Date ? r.occ_end.toISOString() : new Date(r.occ_end).toISOString()) : null;
    return r;
  });
}

const CalendarioModel = {
    async create(evt) {
        const {
        titulo, descripcion=null, tipo='otro', location=null,
        start_dt, end_dt=null, all_day=false,
        visibility='public', seg_torre=null, seg_piso=null,
        recurrence='NONE', rec_interval=1, rec_byweekday=null, rec_until=null,
        remind_minutes=null, created_by=null
        } = evt;

        // Función para convertir fechas al formato MySQL
        const formatDateForMySQL = (dateString) => {
            if (!dateString) return null;
            return dateString.replace('T', ' ').replace('Z', '').split('.')[0];
        };

        const [r] = await pool.query(
        `INSERT INTO eventos
        (titulo, descripcion, tipo, location, start_dt, end_dt, all_day,
            visibility, seg_torre, seg_piso,
            recurrence, rec_interval, rec_byweekday, rec_until,
            remind_minutes, created_by)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
            titulo, 
            descripcion, 
            tipo, 
            location, 
            formatDateForMySQL(start_dt),  // Convertido
            formatDateForMySQL(end_dt),    // Convertido
            all_day ? 1 : 0,
            visibility, 
            seg_torre, 
            seg_piso,
            recurrence, 
            rec_interval, 
            rec_byweekday, 
            formatDateForMySQL(rec_until), // Convertido
            remind_minutes, 
            created_by
        ]
        );
        return { id: r.insertId };
    },

    async update(id, evt) {
        const fields = [], vals = [];
        
        // Función para convertir fechas al formato MySQL
        const formatDateForMySQL = (dateString) => {
            if (!dateString) return null;
            // Convierte "2025-10-16T01:00:00.000Z" a "2025-10-16 01:00:00"
            return dateString.replace('T', ' ').replace('Z', '').split('.')[0];
        };

        for (const k of [
        'titulo','descripcion','tipo','location','start_dt','end_dt','all_day',
        'visibility','seg_torre','seg_piso','recurrence','rec_interval','rec_byweekday','rec_until','remind_minutes'
        ]) {
        if (k in evt) { 
            fields.push(`${k} = ?`); 
            
            // Convierte campos de fecha específicos
            if (['start_dt', 'end_dt', 'rec_until'].includes(k) && evt[k]) {
                vals.push(formatDateForMySQL(evt[k]));
            } else {
                vals.push(evt[k]);
            }
        }
        }
        if (!fields.length) return false;
            vals.push(id);
            const [r] = await pool.query(`UPDATE eventos SET ${fields.join(', ')} WHERE id = ?`, vals);
            return r.affectedRows > 0;
    },

  async remove(id) {
    const [r] = await pool.query('DELETE FROM eventos WHERE id = ?', [id]);
    return r.affectedRows > 0;
  },

  async listRaw() {
    const [rows] = await pool.query(
      `SELECT * FROM eventos ORDER BY start_dt ASC, id ASC`
    );
    return rows;
  },

  async listWindow({ from, to, includePrivate=false }) {
    // En esta versión devolvemos TODOS (el filtro de privacidad/segmentos lo puedes afinar con req.user)
    const [rows] = await pool.query(
      `SELECT * FROM eventos
       WHERE (start_dt <= ? OR ? IS NULL)
         AND (recurrence <> 'NONE' OR end_dt >= ? OR ? IS NULL OR end_dt IS NULL)
         OR (recurrence <> 'NONE')  -- para considerar expansión
       ORDER BY start_dt ASC, id ASC`,
      [to || null, to || null, from || null, from || null]
    );
    const expanded = expandRecurrences(rows, from, to);
    // Si no se deben incluir privados (vista residente), filtramos aquí
    const filtered = includePrivate ? expanded : expanded.filter(e => e.visibility !== 'private');
    return filtered;
  },

  async rsvp({ event_id, user_id=null, device_token=null, status }) {
    try {
      await pool.query(
        `INSERT INTO evento_rsvps (event_id, user_id, device_token, status)
         VALUES (?,?,?,?)
         ON DUPLICATE KEY UPDATE status=VALUES(status)`,
        [event_id, user_id, device_token, status]
      );
      return true;
    } catch (e) {
      throw e;
    }
  }
};

module.exports = CalendarioModel;