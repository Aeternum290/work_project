// src/controllers/TK_controller.js
// Orquesta validaciones, llamadas al modelo, subida de archivos y generación de PDF.

const path = require("path");
const fs = require("fs");
const { validationResult } = require("express-validator");
const multer = require("multer");
const PDFDocument = require("pdfkit");
const dayjs = require("dayjs");
const pool = require("../config/database");
const TKModel = require("../models/TK_model");

// -------- Multer (uploads) --------
const UPLOAD_DIR = path.join(process.cwd(), "public", "Tickets_mantenimiento", "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const parseCreateTicket = (req, res, next) => {
  uploadTicketImages(req, res, (err) => (err ? next(err) : next()));
};

const storage = multer.diskStorage({
  destination: (_req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    // prefijo con timestamp para evitar colisiones
    const safe = file.originalname.replace(/[^\w.\-]/g, "_");
    cb(null, `${Date.now()}_${safe}`);
  }
});

const fileFilter = (_req, file, cb) => {
  // imágenes comunes
  if (/^image\/(png|jpe?g|webp)$/i.test(file.mimetype)) return cb(null, true);
  cb(new Error("Tipo de archivo no permitido. Solo imágenes PNG/JPG/WEBP"));
};

// Residentes: máx 5 fotos por ticket
const uploadTicketImages = multer({ storage, fileFilter, limits: { files: 5, fileSize: 5 * 1024 * 1024 } }).array("fotos", 5);
// Admin: máx 10 fotos de solución
const uploadSolutionImages = multer({ storage, fileFilter, limits: { files: 10, fileSize: 6 * 1024 * 1024 } }).array("fotos_solucion", 10);

// -------- Helpers --------
function handleValidation(req) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const e = new Error("Validación falló");
    e.status = 422;
    e.details = errors.array();
    throw e;
  }
}
function ensureOwnerOrPublicOrAdmin(req, details) {
  const isAdmin = req.user?.role === "admin";
  const isOwner = req.user?.id === details.ticket.id_usuario;
  const isPublic = !!details.ticket.is_public;
  if (!isAdmin && !isOwner && !isPublic) {
    const e = new Error("No autorizado para ver este ticket");
    e.status = 403;
    throw e;
  }
}


// -------- Controlador --------
const TKController = {
    parseCreateTicket,

    // Crear ticket (residente)
    createTicket: async (req, res, next) => {
        try {

            handleValidation(req);

            const { categoria, titulo, descripcion, urgencia, isPublic } = req.body;

            const id_ticket = await TKModel.createTicket({
            userId: req.user.id,
            categoria, titulo, descripcion, urgencia,
            isPublic: String(isPublic) === "1" || String(isPublic).toLowerCase() === "true"
            });

            if (req.files?.length) await TKModel.addImages(id_ticket, req.files);

            const details = await TKModel.getTicketDetails(id_ticket);
            res.status(201).json({ ok: true, ticket: details });
        } catch (err) { next(err); }
    },


  // Listado propio + filtros
  listMyTickets: async (req, res, next) => {
    try {
      const rows = await TKModel.listTicketsByUser(req.user.id, {
        estado: req.query.estado || null,
        desde: req.query.desde || null,
        hasta: req.query.hasta || null
      });
      res.json({ ok: true, data: rows });
    } catch (err) { next(err); }
  },

  // Historial propio (alias del anterior con más filtros por fechas)
  listMyHistory: async (req, res, next) => {
    try {
      const rows = await TKModel.listTicketsByUser(req.user.id, {
        estado: req.query.estado || null,
        desde: req.query.desde || null,
        hasta: req.query.hasta || null
      });
      res.json({ ok: true, data: rows });
    } catch (err) { next(err); }
  },

  // Listado público (para modal del header del residente)
  listPublic: async (req, res, next) => {
    try {
      const rows = await TKModel.listPublicTickets({
        estado: req.query.estado || null,
        categoria: req.query.categoria || null,
        urgencia: req.query.urgencia || null,
        desde: req.query.desde || null,
        hasta: req.query.hasta || null
      });
      res.json({ ok: true, data: rows });
    } catch (err) { next(err); }
  },

  // Cambiar visibilidad (residente dueño del ticket)
  setVisibility: async (req, res, next) => {
    try {
      const ticketId = Number(req.params.id);
      const isPublic = String(req.body.is_public) === "1" || String(req.body.is_public).toLowerCase() === "true";

      const details = await TKModel.getTicketDetails(ticketId);
      if (!details) return res.status(404).json({ ok: false, msg: "Ticket no encontrado" });
      if (details.ticket.id_usuario !== req.user.id) return res.status(403).json({ ok: false, msg: "No autorizado" });

      await TKModel.setVisibility(ticketId, isPublic);
      res.json({ ok: true });
    } catch (err) { next(err); }
  },

  // Detalle (según permisos)
  getDetails: async (req, res, next) => {
    try {
      const ticketId = Number(req.params.id);
      const details = await TKModel.getTicketDetails(ticketId);
      if (!details) return res.status(404).json({ ok: false, msg: "Ticket no encontrado" });
      ensureOwnerOrPublicOrAdmin(req, details);
      res.json({ ok: true, data: details });
    } catch (err) { next(err); }
  },

  // Agregar comentario (residente o admin)
  addComment: async (req, res, next) => {
    try {
      handleValidation(req);
      const ticketId = Number(req.params.id);
      const details = await TKModel.getTicketDetails(ticketId);
      if (!details) return res.status(404).json({ ok: false, msg: "Ticket no encontrado" });

      const byAdmin = req.user?.role === "admin";
      // Permiso: dueño, admin o ticket público
      ensureOwnerOrPublicOrAdmin(req, details);

      const id = await TKModel.addComment({
        ticketId,
        userId: byAdmin ? null : req.user.id, // si es admin, opcional referenciar usuario null o id_admin
        comment: req.body.comment,
        byAdmin
      });
      res.status(201).json({ ok: true, id_comment: id });
    } catch (err) { next(err); }
  },

  // --------- ADMIN ---------

    summary: async (_req, res, next) => {
        try {
            const [rows] = await pool.query(`
            SELECT 
                SUM(estado='pendiente')    AS pendientes,
                SUM(estado='en_progreso')  AS en_progreso,
                SUM(urgencia='urgente')    AS urgentes
            FROM tk_ticket
            `);
            res.json({ ok: true, resumen: rows[0] });
        } catch (err) { next(err); }
    },


  listAdmin: async (req, res, next) => {
    try {
      const data = await TKModel.listAdminTickets({
        estado: req.query.estado || null,
        categoria: req.query.categoria || null,
        urgencia: req.query.urgencia || null,
        tecnico: req.query.tecnico || null,
        limit: req.query.limit || 100,
        offset: req.query.offset || 0
      });
      res.json({ ok: true, data });
    } catch (err) { next(err); }
  },

  assignTech: async (req, res, next) => {
    try {
      handleValidation(req);
      const ticketId = Number(req.params.id);
      const { tecnico, especialidad, fecha_envio, costo } = req.body;
      await TKModel.assignTech(ticketId, { tecnico, especialidad, fecha_envio, costo });
      // Cambiar estado a "en_progreso" si estaba pendiente
      await TKModel.updateStatus(ticketId, "en_progreso");
      res.json({ ok: true });
    } catch (err) { next(err); }
  },

  updateStatus: async (req, res, next) => {
    try {
      handleValidation(req);
      const ticketId = Number(req.params.id);
      await TKModel.updateStatus(ticketId, req.body.estado);
      res.json({ ok: true });
    } catch (err) { next(err); }
  },

  addSolutionImages: async (req, res, next) => {
    try {
      await new Promise((resolve, reject) => uploadSolutionImages(req, res, (err) => err ? reject(err) : resolve()));
      const ticketId = Number(req.params.id);
      await TKModel.addSolutionImages(ticketId, req.files || []);
      res.status(201).json({ ok: true, files: (req.files || []).map(f => f.filename) });
    } catch (err) { next(err); }
  },

  closeTicket: async (req, res, next) => {
    try {
      handleValidation(req);
      const ticketId = Number(req.params.id);
      await TKModel.closeTicket(ticketId, req.body.reporte_final || null);
      res.json({ ok: true });
    } catch (err) { next(err); }
  },

  // Generar y servir PDF del reporte final
  downloadPdf: async (req, res, next) => {
    try {
      const ticketId = Number(req.params.id);
      const data = await TKModel.getTicketForPdf(ticketId);
      if (!data) return res.status(404).json({ ok: false, msg: "Ticket no encontrado" });

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `attachment; filename="ticket_${ticketId}.pdf"`);

      const doc = new PDFDocument({ margin: 40 });
      doc.pipe(res);

      // Encabezado
      doc.fontSize(18).text("Reporte Final de Ticket", { align: "center" });
      doc.moveDown(0.5);
      doc.fontSize(12).text(`Ticket #${ticketId}  |  Estado: ${data.ticket.estado}  |  Fecha: ${dayjs(data.ticket.created_at).format("YYYY-MM-DD HH:mm")}`);
      doc.moveDown();

      // Datos principales
      doc.fontSize(14).text(`${data.ticket.titulo}`, { underline: true });
      doc.moveDown(0.5);
      doc.fontSize(12).text(`Categoría: ${data.ticket.categoria}`);
      doc.text(`Urgencia: ${data.ticket.urgencia}`);
      doc.text(`Visible públicamente: ${data.ticket.is_public ? "Sí" : "No"}`);
      doc.moveDown();
      doc.text(`Descripción:`);
      doc.fontSize(11).text(data.ticket.descripcion || "-", { align: "justify" });
      doc.moveDown();

      // Asignación
      if (data.assignment) {
        doc.fontSize(12).text(`Técnico asignado: ${data.assignment.tecnico} (${data.assignment.especialidad || "-"})`);
        doc.text(`Programado para: ${data.assignment.fecha_envio || "-"}`);
        if (data.assignment.costo != null) doc.text(`Costo: ${Number(data.assignment.costo).toFixed(2)}`);
        doc.moveDown();
      }

      // Comentarios (resumen)
      if (data.comments?.length) {
        doc.fontSize(12).text("Comentarios:");
        data.comments.forEach(c => {
          const autor = c.by_admin ? "[ADMIN]" : `${c.nombre || ""} ${c.apellido || ""}`.trim() || "Usuario";
          doc.fontSize(10).text(`- ${autor}: ${c.comment} (${dayjs(c.created_at).format("YYYY-MM-DD HH:mm")})`);
        });
        doc.moveDown();
      }

      // Reporte final
      if (data.ticket.reporte_final) {
        doc.fontSize(12).text("Reporte final:");
        doc.fontSize(11).text(data.ticket.reporte_final, { align: "justify" });
        doc.moveDown();
      }

      // (Nota: por simplicidad no embebemos imágenes en el PDF; se listan rutas)
      if (data.solutionImages?.length) {
        doc.fontSize(12).text("Imágenes de solución:");
        data.solutionImages.forEach(img => {
          doc.fontSize(10).text(`• ${img.original_name} — ${img.path}`);
        });
      }

      doc.end();
    } catch (err) { next(err); }
  }
};

module.exports = TKController;
