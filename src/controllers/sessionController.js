// controllers/sessionController.js
const crypto = require("crypto");
const {
  getSession,
  touchSession,
  rotateSession,
  destroySession,
} = require("../sessionsStore");

// Helper para setear cookie de sesión segura (igual que en userController)
function setSessionCookie(res, sid) {
  const isProd = process.env.NODE_ENV === "production";
  res.cookie("sid", sid, {
    httpOnly: true,
    secure: isProd,
    sameSite: "strict",
    path: "/",
    maxAge: 8 * 60 * 60 * 1000, // 8h (debe coincidir con tu absoluta)
  });
}

// GET /api/session/status
// Devuelve si la sesión está OK y tiempos restantes.
const sessionStatus = async (req, res) => {
  try {
    const sid = req.cookies?.sid;
    if (!sid) return res.status(401).json({ ok: false, reason: "No cookie 'sid'" });

    const sess = await getSession(sid);
    if (!sess) return res.status(401).json({ ok: false, reason: "Sesion no encontrada/expirada" });

    const now = Date.now();
    const idleMsLeft = Math.max(0, sess.idleExpiry - now);
    const absMsLeft  = Math.max(0, sess.absExpiry  - now);

    res.json({
      ok: true,
      userId: sess.userId,
      role: sess.role,
      createdAt: sess.createdAt,
      lastActivity: sess.lastActivity,
      idleMsLeft,
      absMsLeft,
    });
  } catch (e) {
    console.error("sessionStatus error:", e);
    res.status(500).json({ ok: false, error: "internal" });
  }
};

// POST /api/session/refresh
// Renueva la expiración por inactividad (idle sliding)
const sessionRefresh = async (req, res) => {
  try {
    const sid = req.cookies?.sid;
    if (!sid) return res.status(401).json({ ok: false, reason: "No cookie 'sid'" });

    const ok = await touchSession(sid);
    if (!ok) return res.status(401).json({ ok: false, reason: "Sesion no valida" });

    res.json({ ok: true, message: "Sesión tocada (idle renovado)" });
  } catch (e) {
    console.error("sessionRefresh error:", e);
    res.status(500).json({ ok: false, error: "internal" });
  }
};

// POST /api/session/rotate
// Rotación del SID (defense-in-depth). Requiere usuario identificado.
const sessionRotate = async (req, res) => {
  try {
    const sid = req.cookies?.sid;
    if (!sid) return res.status(401).json({ ok: false, reason: "No cookie 'sid'" });

    // Para rotar, necesitamos el contexto actual (usuario/rol).
    // 'requireAuth' ya debe haber poblado req.user; por si vienes sin requireAuth,
    // intentamos leer la sesión cruda:
    const sess = await getSession(sid);
    if (!sess) return res.status(401).json({ ok: false, reason: "Sesion no valida" });

    const ua = req.headers["user-agent"] || "";
    const ip = (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket?.remoteAddress || "";

    const { sid: newSid } = await rotateSession(sid, {
      userId: sess.userId,
      role: sess.role,
      ua,
      ip,
    });
    setSessionCookie(res, newSid);

    res.json({ ok: true, message: "SID rotado" });
  } catch (e) {
    console.error("sessionRotate error:", e);
    res.status(500).json({ ok: false, error: "internal" });
  }
};

// POST /api/session/kill
// Cerrar sesión (logout)
const sessionKill = async (req, res) => {
  try {
    const sid = req.cookies?.sid;
    if (sid) await destroySession(sid);
    res.clearCookie("sid", { path: "/" });
    res.json({ ok: true, message: "Sesión cerrada" });
  } catch (e) {
    console.error("sessionKill error:", e);
    res.status(500).json({ ok: false, error: "internal" });
  }
};

// GET /api/echo-protegido
// Ejemplo protegido: requiere requireAuth.
const echoProtegido = async (req, res) => {
  // requireAuth inyecta req.user = { id, role }
  res.json({
    ok: true,
    msg: "Acceso permitido",
    user: req.user,
    echo: req.query || {},
  });
};

module.exports = {
  sessionStatus,
  sessionRefresh,
  sessionRotate,
  sessionKill,
  echoProtegido,
};
