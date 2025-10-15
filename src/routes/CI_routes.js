const express = require('express');
const AnunciosController = require("../controllers/CI_anuncios.controller.js"); 
const CorreosController = require('../controllers/CI_correos.controller.js');
const QuejasController = require('../controllers/CI_quejas.controller.js');
const VotacionesController = require('../controllers/CI_votaciones.controller.js');
const ChatController = require('../controllers/CI_chat.controller.js');
const CalendarioController = require('../controllers/CI_calendario.controller.js');

const { requireAdmin, requireAuth } = require("../middleware/auth.js");

const router = express.Router();

// --- ANUNCIOS ---
router.get('/anuncios', AnunciosController.list);
router.post('/anuncios', AnunciosController.create);
router.put('/anuncios/:id', AnunciosController.update);
router.delete('/anuncios/:id', AnunciosController.remove);

// --- CORREOS ---
router.post('/correos', requireAdmin, CorreosController.send);

// --- QUEJAS ---
router.get('/quejas', requireAdmin, QuejasController.list);
router.get('/quejas/mias', requireAuth, QuejasController.listMine);
router.get('/quejas/:id/respuestas', requireAuth, QuejasController.respuestas);
router.post('/quejas', requireAuth, QuejasController.create);
router.post('/quejas/:id/responder', requireAdmin, QuejasController.responder);

// --- VOTACIONES ---
router.get('/votaciones', VotacionesController.list);
router.post('/votaciones', VotacionesController.create);
router.post('/votaciones/:id/votar', VotacionesController.votar);
router.delete('/votaciones/:id', VotacionesController.remove);
router.put('/votaciones/:id/publish', VotacionesController.publish);

// --- CHAT ---
router.get('/chat', requireAuth, ChatController.list);
router.post('/chat', requireAuth, ChatController.create);

/** CALENDARIO **/
router.get('/calendario/events', CalendarioController.list);
router.post('/calendario/events', CalendarioController.create);     // admin
router.put('/calendario/events/:id', CalendarioController.update);  // admin
router.delete('/calendario/events/:id', CalendarioController.remove); // admin
router.post('/calendario/events/:id/rsvp', CalendarioController.rsvp); // residente/admin

module.exports = router;
