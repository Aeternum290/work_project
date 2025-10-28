const express = require("express");
const router = express.Router();
//Estas rutas se encuentran en el UserController.js
const { iniciarSesion, registrarUsuario, verificarPin, generarPin, verificarCorreo, verificarLogin2FA, generarQRTwoFA, habilitarTwoFA, confirmarSetupTwoFA, cerrarSesion, obtenerPerfil, obtenerQr2FA } = require("../controllers/userController");
const { solicitarRecuperacion, verificarCodigo, cambiarContrasenia } = require("../controllers/authController");
const { requireAuth, requireAdmin } = require("../middleware/auth");

// Rutas para usuarios
router.post("/login", iniciarSesion); // Ruta para iniciar sesión
router.post("/registro", registrarUsuario); //Ruta para registrar usuario
router.post("/generar-pin", generarPin); //Ruta para generar pin
router.post("/verificar-pin", verificarPin); //Ruta para verificar el pin
router.post("/verificar-correo", verificarCorreo);

router.post("/login-2fa", verificarLogin2FA);
router.post("/2fa-confirm", confirmarSetupTwoFA);

// Opcional (pantalla “Perfil”):
router.post("/2fa/setup", generarQRTwoFA);
router.post("/2fa/enable", habilitarTwoFA);
router.post("/2fa/qr", obtenerQr2FA);



router.post("/solicitar-recuperacion", solicitarRecuperacion);
router.post("/verificar-codigo", verificarCodigo);
router.post("/cambiar-contrasenia", cambiarContrasenia);

router.post("/logout", requireAuth, cerrarSesion);

router.get("/perfil", requireAuth, obtenerPerfil);

router.get("/perfil", requireAuth, (req, res) =>{
    res.json({ userId: req.userId, rol: req.user.role });
});

router.get("/perfil", requireAuth, (req, res) => {
  res.json({ userId: req.userId, rol: req.user.role });
});



module.exports = router;
