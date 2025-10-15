// src/middleware/auth.js
const { getSession, touchSession } = require("../sessionsStore"); // << asegúrate de exportar getSession

// Verifica que el usuario esté autenticado
async function requireAuth(req, res, next) {
  try {
    const sid = req.cookies?.sid;
    if (!sid) {
      res.setHeader("X-Auth-Debug", "missing_sid_cookie");
      return res.status(401).json({ mensaje: "No autenticado" });
    }
    const session = await getSession(sid);
    if (!session) {
      res.setHeader("X-Auth-Debug", "session_not_found");
      return res.status(401).json({ mensaje: "Sesión inválida o expirada" });
    }

    const now = Date.now();
    if (session.absExpiry && now > Number(session.absExpiry)) {
      res.setHeader("X-Auth-Debug", "abs_expired");
      return res.status(401).json({ mensaje: "Sesión expirada (absoluta)" });
    }
    if (session.idleExpiry && now > Number(session.idleExpiry)) {
      res.setHeader("X-Auth-Debug", "idle_expired");
      return res.status(401).json({ mensaje: "Sesión expirada por inactividad" });
    }

    // Refresca idle timeout
    await touchSession(sid);

    // Deja disponible la sesión/usuario al resto de middlewares y controladores
    req.session = session;
    req.userId = session.userId;
    req.user = { id: session.userId, role: session.role };
    res.locals.user = req.user;

    return next();
  } catch (e) {
    console.error("requireAuth error:", e);
    return res.status(500).json({ mensaje: "Error de autenticación" });
  }
}

// Verifica que el usuario sea admin
async function requireAdmin(req, res, next) {
  // Si aún no pasó por requireAuth, lo ejecutamos primero
  if (!req.user) {
    return requireAuth(req, res, function onAuthDone(err) {
      if (err) return next(err);
      if (req.user?.role !== "admin") {
        return res.status(403).json({ mensaje: "Acceso solo para administradores" });
      }
      return next();
    });
  }

  if (req.user.role !== "admin") {
    return res.status(403).json({ mensaje: "Acceso solo para administradores" });
  }
  return next();
}

module.exports = { requireAuth, requireAdmin };
