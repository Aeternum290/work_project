const path = require("path");

const ALLOWED_HTML_ROUTES = {
  //INICIO DE SESION
  "/": path.join(__dirname, "../../client/index.html"),
  "/cambiar_contrasenia": path.join(__dirname, "../../client/cambiarContrasenia.html"),
  
  //RESIDENTE
  "/dashboard": path.join(__dirname, "../../client/PaginaPrincipal.html"),
  "/comunicacion": path.join(__dirname, "../../client/Comunicacion_interna/residente.html"),

  "/reservar_area": path.join(__dirname, "../../client/Reserva_area_comun/reservas.html"),
  
  "/facturas": path.join(__dirname, "../../client/facturas.html"),

  "/pagos": path.join(__dirname, "../../client/pagar.html"),

  "/tickets_mantenimiento": path.join(__dirname, "../../client/Tickets_mantenimiento/TK_residente.html"),

  "/recursos_consumo":path.join(__dirname, "../../client/Recursos_consumo/RC_residente.html"),

  //ADMINISTRADOR
  "/admin": path.join(__dirname, "../../client/admin_principal.html"),
  "/admin_comunicacion": path.join(__dirname, "../../client/Comunicacion_interna/admin.html"),
  "/admin_reservas": path.join(__dirname, "../../client/Reserva_area_comun/admin_reservas.html"),
  "/admin_tickets_mantenimiento": path.join(__dirname, "../../client/Tickets_mantenimiento/TK_admin.html"),
  "/admin_recursos_consumo": path.join(__dirname, "../../client/Recursos_consumo/RC_admin.html"),
};

// Bloquea acceso directo a cualquier .html por URL
function blockDirectHtml(req, res, next) {
  if (req.method === "GET" && req.path.toLowerCase().endsWith(".html")) {
    return res.status(404).send("Recurso no disponible");
  }
  return next();
}

function setCSP(req, res, next) {
  const csp = [
    "default-src 'self'",
    // Imágenes: mismas origen, data URIs y blob:
    "img-src 'self' data: blob:",
    // Hojas de estilo: self + inline + CDN (si usas otro CDN, agrégalo)
    "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
    // Scripts: self + jsDelivr (Bootstrap). Si agregas otro CDN, inclúyelo aquí.
    "script-src 'self' https://cdn.jsdelivr.net",
    // Fuentes embebidas y data: (para iconos y fonts de Bootstrap)
    "font-src 'self' data:",
    // XHR/Fetch
    "connect-src 'self'",
    // Evitar object/embed
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'self'",
    // Si en el futuro previsualizas audio/video desde blob:
    // "media-src 'self' blob:",
  ].join("; ");

  res.setHeader("Content-Security-Policy", csp);
  next();
}

module.exports = { blockDirectHtml, ALLOWED_HTML_ROUTES, setCSP };
