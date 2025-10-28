// src/routes/TK_routes.js
// Endpoints del módulo (residente + admin) en un solo router.

const express = require("express");
const { body, query } = require("express-validator");
const router = express.Router();

const TKController = require("../controllers/TK_controller");
const { requireAuth, requireAdmin } = require("../middleware/auth");

// -------- Validaciones comunes --------
const validEstado = body("estado").optional().isIn(["pendiente","en_progreso","resuelto","cerrado","cancelado"]);
const validUrgencia = body("urgencia").optional().isIn(["baja","media","alta","urgente"]);

// ============ Rutas RESIDENTE (requiere login) ============
router.post(
  "/tickets",
  requireAuth,
  // 1) primero parsear multipart con multer
  TKController.parseCreateTicket,
  // 2) luego validar (ya hay req.body)
  [
    body("categoria").trim().isLength({ min: 2 }).withMessage("Categoría requerida"),
    body("titulo").trim().isLength({ min: 4 }).withMessage("Título requerido"),
    body("descripcion").trim().isLength({ min: 5 }).withMessage("Descripción requerida"),
    body("urgencia").isIn(["baja","media","alta","urgente"]).withMessage("Urgencia inválida"),
    // isPublic llega como "1"/"0" o "true"/"false" en multipart; no uses isBoolean estricto
    body("isPublic")
      .optional()
      .customSanitizer(v => (String(v).toLowerCase() === "true" || v === "1"))
  ],
  // 3) finalmente crear
  TKController.createTicket
);

router.get(
  "/tickets",
  requireAuth,
  [
    query("estado").optional().isIn(["pendiente","en_progreso","resuelto","cerrado","cancelado"]),
    query("desde").optional().isISO8601(),
    query("hasta").optional().isISO8601()
  ],
  TKController.listMyTickets
);

router.get(
  "/tickets/history",
  requireAuth,
  [
    query("estado").optional().isIn(["pendiente","en_progreso","resuelto","cerrado","cancelado"]),
    query("desde").optional().isISO8601(),
    query("hasta").optional().isISO8601()
  ],
  TKController.listMyHistory
);

router.get("/tickets/public", requireAuth, TKController.listPublic);

router.patch(
  "/tickets/:id/visibility",
  requireAuth,
  [ body("is_public").isBoolean().withMessage("is_public debe ser booleano") ],
  TKController.setVisibility
);

router.get("/tickets/:id", requireAuth, TKController.getDetails);

router.post(
  "/tickets/:id/comments",
  requireAuth,
  [ body("comment").trim().isLength({ min: 1 }).withMessage("Comentario requerido") ],
  TKController.addComment
);

// ============ Rutas ADMIN ============
router.get("/admin/summary", requireAdmin, TKController.summary);

router.get(
  "/admin/tickets",
  requireAdmin,
  [
    query("estado").optional().isIn(["pendiente","en_progreso","resuelto","cerrado","cancelado"]),
    query("urgencia").optional().isIn(["baja","media","alta","urgente"]),
    query("limit").optional().isInt({ min: 1, max: 500 }).toInt(),
    query("offset").optional().isInt({ min: 0 }).toInt()
  ],
  TKController.listAdmin
);

router.patch(
  "/admin/tickets/:id/assign",
  requireAdmin,
  [
    body("tecnico").trim().isLength({ min: 3 }).withMessage("Nombre del técnico requerido"),
    body("especialidad").optional().trim().isLength({ min: 2 }),
    body("fecha_envio").optional().trim().isISO8601().withMessage("fecha_envio inválida"),
    body("costo").optional().isFloat({ min: 0 }).withMessage("costo inválido")
  ],
  TKController.assignTech
);

router.patch(
  "/admin/tickets/:id/status",
  requireAdmin,
  [ validEstado ],
  TKController.updateStatus
);

router.post(
  "/admin/tickets/:id/solution-images",
  requireAdmin,
  TKController.addSolutionImages
);

router.post(
  "/admin/tickets/:id/close",
  requireAdmin,
  [ body("reporte_final").optional().isString() ],
  TKController.closeTicket
);

router.get(
  "/admin/tickets/:id/pdf",
  requireAdmin,
  TKController.downloadPdf
);

module.exports = router;
