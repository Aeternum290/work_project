const AnuncioModel = require("../models/CI_anuncio.model.js"); 
const pool = require("../config/database.js");
const { sendMail } = require("../config/mailer.js");
const { tplAnuncio } = require("./CI_correo_template.js");
const { cifrar, descifrar } = require("../utils/crypto");

function parseGmails(rows) {
  // Solo Gmail (requisito)
  const emails = rows
    .map(r => r.email?.trim().toLowerCase())
    .filter(Boolean)
    .filter(e => e.endsWith('@gmail.com'));
  // Deduplicar
  return [...new Set(emails)];
}

const AnunciosController = {
  async list(_req, res) {
    try {
      const data = await AnuncioModel.findAll();
      res.json({ ok: true, data });
    } catch (e) {
      console.error(e);
      res.status(500).json({ ok: false, message: 'Error listando anuncios' });
    }
  },

    async create(req, res) {
    try {
      const { titulo, texto } = req.body;
      if (!titulo?.trim()) return res.status(400).json({ ok: false, message: 'titulo es requerido' });

      const created = await AnuncioModel.create({
        titulo: titulo.trim(),
        texto: (texto || '').trim(),
        autor_id: req.user?.id || null
      });

      // === Envío de email a residentes (solo Gmail) ===
      try {
        // Ajusta la consulta a tu esquema de usuarios:
        // Idealmente filtrar por rol residente si tienes columna `rol`.
        //Al añadir rol residente a la tabla rol, usar esta consulta//
        /* const [users] = await pool.query(
          `SELECT u.correo AS userCorreo FROM usuario u
          JOIN usuariorol ur ON ur.id_usuario = u.id_usuario
          JOIN rol r ON r.id_rol = ur.id_rol
          WHERE r.nombre != 'admin' AND u.correo IS NOT NULL`
        ); */
        const [users] = await pool.query(
          `SELECT u.correo AS userCorreo FROM usuario u
          JOIN usuariorol ur ON ur.id_usuario != u.id_usuario
          WHERE u.correo IS NOT NULL`
        );
        console.log(users);
        // Descifrar los correos antes de procesarlos
        const decryptedEmails = users.map(user => {
          try {
            // Asumiendo que user.userCorreo está cifrado
            return descifrar(user.userCorreo);
          } catch (error) {
            console.error('Error descifrando correo:', user.userCorreo, error);
            return null;
          }
        }).filter(email => email !== null); // Filtrar correos que no se pudieron descifrar
        
        console.log('Correos descifrados:', decryptedEmails);

        // Reemplaza parseGmails temporalmente con una versión más simple
        const gmails = decryptedEmails.filter(email => {
          if (typeof email !== 'string') return false;
          const cleanEmail = email.trim().toLowerCase();
          console.log(`Procesando correo: "${cleanEmail}"`);
          
          // Aceptar cualquier email que tenga @ (no solo Gmail)
          return cleanEmail.includes('@');
        });
        if (gmails.length) {
          // Recomiendo enviar TO: a uno y BCC: al resto, para no exponer la lista
          const [to, ...bcc] = gmails;
          await sendMail({
            to,
            bcc: bcc.length ? bcc : undefined,
            subject: `[Anuncio] ${titulo.trim()}`,
            html: tplAnuncio({ titulo, texto }),
            text: `${titulo}\n\n${texto || ''}`
          });
        } else {
          console.warn('[anuncios] No hay destinatarios Gmail');
        }
      } catch (mailErr) {
        console.error('[anuncios] Error enviando correos:', mailErr?.message);
        // No cortamos la creación del anuncio si falla el correo
      }

      res.status(201).json({ ok: true, data: created });
    } catch (e) {
      console.error(e);
      res.status(500).json({ ok: false, message: 'Error creando anuncio' });
    }
  },

  async update(req, res) {
    try {
      const id = Number(req.params.id);
      if (Number.isNaN(id)) return res.status(400).json({ ok: false, message: 'ID inválido' });

      let { titulo, texto } = req.body;
      titulo = typeof titulo === 'string' ? titulo.trim() : null;
      texto  = typeof texto  === 'string' ? texto.trim()  : null;

      if (titulo === null && texto === null) {
        return res.status(400).json({ ok: false, message: 'Nada que actualizar' });
      }

      const ok = await AnuncioModel.update(id, { titulo, texto });
      if (!ok) return res.status(404).json({ ok: false, message: 'No encontrado' });

      const updated = await AnuncioModel.findById(id);
      res.json({ ok: true, data: updated });
    } catch (e) {
      console.error(e);
      res.status(500).json({ ok: false, message: 'Error actualizando anuncio' });
    }
  },

  async remove(req, res) {
    try {
      const id = Number(req.params.id);
      if (Number.isNaN(id)) return res.status(400).json({ ok: false, message: 'ID inválido' });
      const ok = await AnuncioModel.remove(id);
      if (!ok) return res.status(404).json({ ok: false, message: 'No encontrado' });
      res.json({ ok: true, message: 'Eliminado' });
    } catch (e) {
      console.error(e);
      res.status(500).json({ ok: false, message: 'Error eliminando anuncio' });
    }
  }

};

module.exports = AnunciosController;
