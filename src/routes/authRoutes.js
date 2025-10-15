const express = require("express");
const router = express.Router();
const { solicitarRecuperacion, verificarCodigo, cambiarContrasenia } = require("../controllers/authController");

router.post("/solicitar-recuperacion", solicitarRecuperacion);
router.post("/verificar-codigo", verificarCodigo);
router.post("/cambiar-contrasenia", cambiarContrasenia);

module.exports = router;
