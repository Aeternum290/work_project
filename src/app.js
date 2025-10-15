//Express, framework para backend para Node.js para crear aplicaciones web y apis
//API: mecanismos que permiten a dos componentes de software comunicarse entre sí mediante un conjunto de definiciones y protocolos
const express = require("express");
const fs = require("fs");
const https = require("https");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const path = require("path");
const helmet = require("helmet");

// NUEVO: middlewares
const { requireAuth, requireAdmin } = require("./middleware/auth");
const { blockDirectHtml, ALLOWED_HTML_ROUTES } = require("./middleware/antiBrowseHtml");

const app = express();
app.use(helmet({
    contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      // PERMITE tus propios scripts y los de reCAPTCHA
      "script-src": [
        "'self'",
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
        "data:"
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

// Archivos estáticos permitidos (CSS, imágenes, JS). OJO: SIN index y SIN .html
app.use("/css", express.static(path.join(__dirname, "../public/css"), { index: false, dotfiles: "deny" }));
app.use("/css", express.static(path.join(__dirname, "../public/Comunicacion_interna/css"),  {index:false, dotfiles: "deny"}));
app.use("/css", express.static(path.join(__dirname, "../public/Reserva_area_comun/css"),  {index:false, dotfiles: "deny"}));


app.use("/js",  express.static(path.join(__dirname, "../public/js"),  { index: false, dotfiles: "deny" }));
app.use("/js",  express.static(path.join(__dirname, "../public/Comunicacion_interna/js"),  { index: false, dotfiles: "deny" }));
app.use("/js",  express.static(path.join(__dirname, "../public/Reserva_area_comun/js"),  {index:false, dotfiles: "deny"}));


app.use("/img", express.static(path.join(__dirname, "../public/img"), { index: false, dotfiles: "deny" }));

// CAMBIO: bloquea acceso directo a .html
app.use(blockDirectHtml);

// RUTAS
const userRoutes = require("./routes/userRoutes");
const userAuthRoutes = require("./routes/authRoutes");
//MODULO COMUNICACION INTERNA
const ciRoutes = require("./routes/CI_routes.js"); 

//Habilitar CORS correctamente
app.use(
  cors({
    origin: "https://localhost:3001",
    credentials: true, //Permitir cookies en solicitudes del frontend
  })
);

//Mover CSRF después de las rutas de autenticación para evitar bloquear login y registro
app.use("/api", userRoutes);
app.use("/api", userAuthRoutes);

//COMUNICACION INTERNA
app.use("/api/ci", ciRoutes);

// Ruta de verificación de salud de la API
app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    message: "API de eventos funcionando correctamente",
    version: "1.0.0",
  });
});


// ---------- RUTAS DE PÁGINAS (SERVIDAS DE FORMA CONTROLADA) ----------

// Login (pública)
app.get("/", (req, res) => {
  res.sendFile(ALLOWED_HTML_ROUTES["/"]);
});
// Cambiar Contraseña
app.get("/cambiar_contraseña", (req, res) => {
  res.sendFile(ALLOWED_HTML_ROUTES["/cambiar_contraseña"])
});

// Dashboard del residente (protegida)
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

app.get("/facturas", requireAuth, (req, res) => {
  res.sendFile(ALLOWED_HTML_ROUTES["/facturas"]);
})
app.get("/pagos", requireAuth, (req, res) => {
  res.sendFile(ALLOWED_HTML_ROUTES["/pagos"]);
})

// Panel admin (solo admins)
app.get("/admin", requireAdmin, (req, res) => {
  res.sendFile(ALLOWED_HTML_ROUTES["/admin"]);
});

app.get("/admin_comunicacion", requireAdmin, (req, res) => {
  res.sendFile(ALLOWED_HTML_ROUTES["/admin_comunicacion"]);
})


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
