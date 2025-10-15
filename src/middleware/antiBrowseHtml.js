// src/middleware/antiBrowseHtml.js
const path = require("path");

// Aquí definimos QUÉ archivos HTML se pueden servir y por QUÉ rutas.
// Ajusta las rutas/paths a tu estructura real de archivos.
const ALLOWED_HTML_ROUTES = {
  "/": path.join(__dirname, "../../client/index.html"),
  "/cambiar_contraseña": path.join(__dirname, "../../client/cambiarContrasenia.html"),
  "/dashboard": path.join(__dirname, "../../client/PaginaPrincipal.html"), // residente
  "/comunicacion": path.join(__dirname, "../../client/Comunicacion_interna/residente.html"),

  "/reservar_area": path.join(__dirname, "../../client/Reserva_area_comun/reservas.html"),
  
  "/facturas": path.join(__dirname, "../../client/facturas.html"),

  "/pagos": path.join(__dirname, "../../client/pagar.html"),

  "/admin": path.join(__dirname, "../../client/admin_principal.html"), // admin
  "/admin_comunicacion": path.join(__dirname, "../../client/Comunicacion_interna/admin.html"),
};

// Bloquea acceso directo a cualquier .html por URL
function blockDirectHtml(req, res, next) {
  if (req.method === "GET" && req.path.toLowerCase().endsWith(".html")) {
    return res.status(404).send("Recurso no disponible");
  }
  return next();
}

module.exports = { blockDirectHtml, ALLOWED_HTML_ROUTES };
