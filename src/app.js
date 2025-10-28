
const express = require("express");
const fs = require("fs");
const https = require("https");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const path = require("path");
const helmet = require("helmet");

// NUEVO: middlewares
const { requireAuth, requireAdmin } = require("./middleware/auth");
const { blockDirectHtml, ALLOWED_HTML_ROUTES, setCSP } = require("./middleware/antiBrowseHtml");

const app = express();

app.use(setCSP);

app.use(helmet({
    contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      // PERMITE tus propios scripts y los de reCAPTCHA
      "script-src": [
        "'self'",
        "https://cdn.jsdelivr.net",
        "https://www.google.com/recaptcha/",
        "https://www.gstatic.com/recaptcha/",
        // si usas inline handlers o Vue/React de dev server, quizá necesites:
        // "'unsafe-inline'"
      ],

      // reCAPTCHA carga iframes desde google.com
      "frame-src": [
        "'self'",
        "https://www.google.com/recaptcha/"
      ],
      // imágenes de data: (QRs, etc.)
      "img-src": [
        "'self'",
        "data:",
        "blob:"
      ],
      // conexiones XHR/fetch (ajusta si llamas a otros orígenes)
      "connect-src": [
        "'self'"
      ],
    },
  },
  crossOriginEmbedderPolicy: false, // evita romper recursos embebidos en dev
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Archivos estáticos permitidos (CSS, imágenes, JS)
app.use("/public", express.static(path.join(__dirname, "../public"), {
  index: false,
  dotfiles: "deny"
}));

app.use("/css", express.static(path.join(__dirname, "../public/css"), { index: false, dotfiles: "deny" }));
app.use("/css", express.static(path.join(__dirname, "../public/Comunicacion_interna/css"),  {index:false, dotfiles: "deny"}));
app.use("/css", express.static(path.join(__dirname, "../public/Reserva_area_comun/css"),  {index:false, dotfiles: "deny"}));
app.use("/css", express.static(path.join(__dirname, "../public/Tickets_mantenimiento/css"), { index:false, dotfiles: "deny"}));
app.use("/css", express.static(path.join(__dirname, "../public/Recursos_consumo/css"), { index:false, dotfiles: "deny"}));


app.use("/js",  express.static(path.join(__dirname, "../public/js"),  { index: false, dotfiles: "deny" }));
app.use("/js",  express.static(path.join(__dirname, "../public/Comunicacion_interna/js"),  { index: false, dotfiles: "deny" }));
app.use("/js",  express.static(path.join(__dirname, "../public/Reserva_area_comun/js"),  {index:false, dotfiles: "deny"}));
app.use("/js", express.static(path.join(__dirname, "../public/Tickets_mantenimiento/js"), { index:false, dotfiles: "deny"}));
app.use("/js", express.static(path.join(__dirname, "../public/Recursos_consumo/js"), { index:false, dotfiles: "deny"}));

app.use("/img", express.static(path.join(__dirname, "../public/img"), { index: false, dotfiles: "deny" }));

// CAMBIO: bloquea acceso directo a .html
app.use(blockDirectHtml);

//  ==================== RUTAS ===================
const userRoutes = require("./routes/userRoutes");
const userAuthRoutes = require("./routes/authRoutes");
const userAdminRoutes = require("./routes/userAdminRoutes");
//MODULO COMUNICACION INTERNA
const ciRoutes = require("./routes/CI_routes.js"); 

//MODULO RESERVA AREA COMUN
const raRoutes = require("./routes/RA_routes.js");

//MODULO TICKETS y MANTENIMIENTO
const tkRoutes = require("./routes/TK_routes.js");

//MODULO RECURSOS y CONSUMO
const rcRoutes = require("./routes/RC_routes.js");

//Habilitar CORS correctamente
app.use(
  cors({
    origin: "https://localhost:3001",
    credentials: true, //Permitir cookies en solicitudes del frontend
  })
);

// Uso de las RUTAS
app.use("/api", userRoutes);
app.use("/api", userAuthRoutes);
app.use("/api", userAdminRoutes);

//COMUNICACION INTERNA
app.use("/api/ci", ciRoutes);

//RESERVA AREA COMUN
app.use("/api/ra", raRoutes);

//TICKETS y MANTENIMIENTO
app.use("/api/tk", tkRoutes);

//RECURSOS y CONSUMO
app.use('/rc', rcRoutes);

// Ruta de verificación de salud de la API
app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    message: "API de eventos funcionando correctamente",
    version: "1.0.0",
  });
});


// ================= RUTAS DE PÁGINAS (SERVIDAS DE FORMA CONTROLADA) ==============
// ALLOWED_HTML_ROUTES usadas en la carpeta middleware -> antiBrowseHtml.js
// Login/Inicio de Sesion (pública)
app.get("/", (req, res) => {
  res.sendFile(ALLOWED_HTML_ROUTES["/"]);
});
// Cambiar Contraseña
app.get("/cambiar_contrasenia", (req, res) => {
  res.sendFile(ALLOWED_HTML_ROUTES["/cambiar_contrasenia"])
});

// Dashboard del residente
app.get("/dashboard", requireAuth, (req, res) => {
  res.sendFile(ALLOWED_HTML_ROUTES["/dashboard"]);
});

// Ingresar a comunicacion interna
app.get("/comunicacion", requireAuth, (req, res) => {
  res.sendFile(ALLOWED_HTML_ROUTES["/comunicacion"]);
})

// Ingresar a reserva de areas
app.get("/reservar_area", requireAuth, (req, res) => {
  res.sendFile(ALLOWED_HTML_ROUTES["/reservar_area"]);
})

// Ingreso a facturas
app.get("/facturas", requireAuth, (req, res) => {
  res.sendFile(ALLOWED_HTML_ROUTES["/facturas"]);
})

// Ingreso a pagos
app.get("/pagos", requireAuth, (req, res) => {
  res.sendFile(ALLOWED_HTML_ROUTES["/pagos"]);
})

// Ingreso a tickets y mantenimiento
app.get("/tickets_mantenimiento", requireAuth, (req, res) => {
  res.sendFile(ALLOWED_HTML_ROUTES["/tickets_mantenimiento"]);
})

// Ingreso a recursos y consumo
app.get("/recursos_consumo", requireAuth, (req, res) => {
  res.sendFile(ALLOWED_HTML_ROUTES["/recursos_consumo"]);
})

// ================ Para el ADMINISTRADOR ====================
// Pantalla principal
app.get("/admin", requireAdmin, (req, res) => {
  res.sendFile(ALLOWED_HTML_ROUTES["/admin"]);
});

// Comunicacion interna
app.get("/admin_comunicacion", requireAdmin, (req, res) => {
  res.sendFile(ALLOWED_HTML_ROUTES["/admin_comunicacion"]);
})

// Reserva de areas
app.get("/admin_reservas", requireAdmin, (req, res) => {
  res.sendFile(ALLOWED_HTML_ROUTES["/admin_reservas"]);
})

// Tickets y mantenimiento
app.get("/admin_tickets_mantenimiento", requireAuth, (req, res) => {
  res.sendFile(ALLOWED_HTML_ROUTES["/admin_tickets_mantenimiento"]);
})

// Recursos y Consumo
app.get("/admin_recursos_consumo", requireAuth, (req, res) =>{
  res.sendFile(ALLOWED_HTML_ROUTES["/admin_recursos_consumo"]);
})

// =====================================================================

// Manejador global de errores
app.use((err, req, res, next) => {
  console.error("Error no controlado:", err);
  res.status(500).json({ error: "Error interno del servidor" });
});

//Cargar certificados SSL
const options = {
  key: fs.readFileSync("certs/server.key"),
  cert: fs.readFileSync("certs/server.crt"),
};

//Servidor HTTPS en el puerto 3001
https.createServer(options, app).listen(3001, () => {
  console.log("Servidor HTTPS corriendo en https://localhost:3001");
});
