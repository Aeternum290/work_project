// /src/routes/RA_routes.js
// Un solo archivo de rutas para el módulo RA.
// Aplica requireAuth para residente y requireAdmin para endpoints administrativos.

const express = require('express');
const router = express.Router();
const RA = require('../controllers/RA_controller');
const { requireAuth, requireAdmin } = require('../middleware/auth');

// --------- RESIDENTE (auth requerido) ------------
router.get('/areas', requireAuth, RA.getAreas);
router.get('/disponibilidad', requireAuth, RA.getDisponibilidad);

router.post('/reservas', requireAuth, RA.crearReserva);
router.get('/reservas/mias', requireAuth, RA.misReservas);
router.post('/reservas/:id/cancelar', requireAuth, RA.cancelarMiReserva);

router.get('/facturas', requireAuth, RA.facturasUsuario);
router.post('/pagar', requireAuth, RA.pagarFactura);
router.post('/reembolso/:id', requireAuth, RA.solicitarReembolso);

router.get('/facturas/:id/pdf', requireAuth, RA.facturaPdf);

// --------- ADMINISTRADOR -------------------------
router.get('/admin/reservas/pendientes', requireAdmin, RA.adminReservasPendientes);
router.post('/admin/reservas/:id/aprobar', requireAdmin, RA.adminAprobar);
router.post('/admin/reservas/:id/rechazar', requireAdmin, RA.adminRechazar);

// Bloqueos
router.post('/admin/bloqueos', requireAdmin, RA.adminCrearBloqueo);
router.get('/admin/bloqueos', requireAdmin, RA.adminListarBloqueos);
router.delete('/admin/bloqueos/:id', requireAdmin, RA.adminEliminarBloqueo);

// Pagos / Reembolsos
router.get('/admin/pagos', requireAdmin, RA.adminPagos);
router.post('/admin/reembolsar/:id', requireAdmin, RA.adminReembolsar);

module.exports = router;
