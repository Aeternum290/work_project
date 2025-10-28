// src/routes/RC_routes.js
// Rutas del módulo Recursos y Consumo (CommonJS)

const express = require('express');
const router = express.Router();
const RCController = require('../controllers/RC_controller');
const { requireAuth, requireAdmin } = require('../middleware/auth'); // ya existente


// ===== RESIDENTE =====
router.get('/residente/cards', requireAuth, RCController.residenteRealtimeCards);
router.get('/residente/grafico', requireAuth, RCController.residenteMainGraph);
router.get('/residente/alertas', requireAuth, RCController.residenteAlerts);
router.post('/residente/alertas/:id/read', requireAuth, RCController.residenteMarkAlertRead);

// SSE (residente/admin)
router.get('/stream', requireAuth, RCController.sseStream);

// ===== ADMIN =====
router.get('/admin/kpis', requireAuth, requireAdmin, RCController.adminKPIs);
router.get('/admin/heatmap', requireAuth, requireAdmin, RCController.adminHeatmap);
router.get('/admin/tabla', requireAuth, requireAdmin, RCController.adminTable);
router.get('/admin/alertas', requireAuth, requireAdmin, RCController.adminAlerts);
router.post('/admin/alertas/:id/:action', requireAuth, requireAdmin, RCController.adminAlertAction);

router.get('/admin/tendencias', requireAuth, requireAdmin, RCController.adminTendencias);

router.get('/admin/config/umbrales', requireAuth, requireAdmin, RCController.adminGetUmbrales);
router.put('/admin/config/umbrales', requireAuth, requireAdmin, express.json(), RCController.adminSetUmbral);

router.get('/admin/export', requireAuth, requireAdmin, RCController.adminExport);

// Ingesta de mediciones (sensores/sistemas externos)
router.post('/admin/ingesta', requireAuth, requireAdmin, express.json(), RCController.adminIngesta);

router.get('/admin/departamento/:numero/cards',   requireAuth, requireAdmin, RCController.adminDeptoCards);
router.get('/admin/departamento/:numero/grafico', requireAuth, requireAdmin, RCController.adminDeptoGrafico);
router.get('/admin/departamento/:numero/alertas', requireAuth, requireAdmin, RCController.adminDeptoAlertas);

module.exports = router;
