// src/sessionsStore.js
const crypto = require("crypto");

const ABS_TIMEOUT_MS  = 8 * 60 * 60 * 1000; // 8h (expiración absoluta)
const IDLE_TIMEOUT_MS = 30 * 60 * 1000;     // 30 min (inactividad)

// ---------- Backend en memoria (fallback) ----------
const mem = {
  map: new Map(), // sid -> {data, idleExpiry, absExpiry}
  set(sid, obj) { this.map.set(sid, obj); },
  get(sid) { return this.map.get(sid) || null; },
  del(sid) { this.map.delete(sid); },
};

// ---------- Intento Redis (opcional) ----------
let useRedis = false;
let redis = null;

if(process.env.SESSIONS_BACKEND === "redis" && process.env.REDIS_URL){
  try {
    const Redis = require("ioredis");
    redis = new Redis(process.env.REDIS_URL, {
      lazyConnect: true,              // <-- no conecta hasta que llamemos .connect()
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
      retryStrategy() { return null; } // <-- sin reintentos ruidosos
    });
    redis.connect()
      .then(() => { useRedis = true; console.log("[redis] conectado"); })
      .catch(err => { useRedis = false; console.error("[redis] fallo conexión:", err.message); redis.disconnect(); });
  } catch (e) {
    // ioredis no instalado o no deseado → usamos memoria
    useRedis = false;
  }
}

function genSID() {
  return crypto.randomBytes(24).toString("hex");
}

function now() { return Date.now(); }

async function createSession({ userId, role, ua, ip }) {
  const sid = genSID();
  const createdAt = now();
  const obj = {
    userId, role, ua, ip,
    createdAt,
    absExpiry: createdAt + ABS_TIMEOUT_MS,
    idleExpiry: createdAt + IDLE_TIMEOUT_MS,
  };

  if (useRedis) {
    // Guardamos JSON con TTL = idle timeout
    const key = `sess:${sid}`;
    const ttlSec = Math.ceil(IDLE_TIMEOUT_MS / 1000);
    await redis.set(key, JSON.stringify(obj), "EX", ttlSec);
  } else {
    mem.set(sid, obj);
  }

  return { sid };
}

async function getSession(sid) {
  if (!sid) return null;
  if (useRedis) {
    const key = `sess:${sid}`;
    const raw = await redis.get(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
  return mem.get(sid);
}

async function destroySession(sid) {
  if (!sid) return;
  if (useRedis) {
    await redis.del(`sess:${sid}`);
  } else {
    mem.del(sid);
  }
}

async function touchSession(sid) {
  // extiende solo el idle si no superó abs
  const s = await getSession(sid);
  if (!s) return;
  const t = now();
  if (t > Number(s.absExpiry)) {
    await destroySession(sid);
    return;
  }
  s.idleExpiry = t + IDLE_TIMEOUT_MS;

  if (useRedis) {
    const key = `sess:${sid}`;
    const ttlSec = Math.ceil(IDLE_TIMEOUT_MS / 1000);
    await redis.set(key, JSON.stringify(s), "EX", ttlSec);
  } else {
    mem.set(sid, s);
  }
}

async function rotateSession(sid) {
  const s = await getSession(sid);
  if (!s) return { sid: null };
  await destroySession(sid);
  return createSession(s);
}

module.exports = {
  createSession,
  getSession,
  destroySession,
  touchSession,
  rotateSession,
  ABS_TIMEOUT_MS,
  IDLE_TIMEOUT_MS,
};
