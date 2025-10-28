const bcrypt = require("bcrypt");
const nodemailer = require("nodemailer");
const User = require("../models/User");
const axios = require("axios");
const speakeasy = require("speakeasy");
const QRCode = require("qrcode");
const jwt = require("jsonwebtoken");
const { createSession, destroySession, rotateSession } = require("../sessionsStore");

require("dotenv").config();

// Verifica reCAPTCHA v2 (checkbox)
async function verificarRecaptcha(token) {
  try {
    const secret = process.env.RECAPTCHA_SECRET; // tu clave secreta
    const { data } = await axios.post(
      "https://www.google.com/recaptcha/api/siteverify",
      null,
      { params: { secret, response: token } }
    );
    // Para v2 (checkbox) nos basta con 'success'
    return data && data.success === true;
  } catch (e) {
    console.error("Error verificando reCAPTCHA:", e);
    return false;
  }
}

//TOKENS añadido el 26/09/25
// --- Helper para setear cookie de sesión segura ---
function setSessionCookie(req, res, sid, maxAgeMs) {
  const isSecure = req.secure || req.headers["x-forwarded-proto"] === "https";
  res.cookie("sid", sid, {
    httpOnly: true,
    sameSite: "lax",
    secure: !!isSecure,         // requiere HTTPS en prod
    path: "/",
    maxAge: maxAgeMs || 8 * 60 * 60 * 1000, // alinea con expiración absoluta (8h)
  });
}

const iniciarSesion = async (req, res) => {
  try {
    const { correo, contraseña, recaptchaToken } = req.body;

    // 1) Verificar reCAPTCHA
    if (!recaptchaToken) {
        return res.status(400).json({ mensaje: "Falta reCAPTCHA." });
    }
    const esHumano = await verificarRecaptcha(recaptchaToken);
    if (!esHumano) {
        return res.status(400).json({ mensaje: "reCAPTCHA inválido." });
    }

    // 2) Buscar usuario por correo (cifrado en la base de datos)
    const results = await User.buscarPorCorreo(correo);
    if (results.length === 0) {
        return res.status(400).json({ mensaje: "Correo o contraseña incorrectos" });
    }

    const usuario = results[0];

    //2FA
    const userId = usuario.id_usuario || usuario.id || usuario.idUsuario;

    // 3) Comparar la contraseña ingresada con la almacenada
    const coincide = await bcrypt.compare(contraseña, usuario.contraseña);
    if (!coincide) {
        return res.status(400).json({ mensaje: "Correo o contraseña incorrectos" });
    }

    // 4) Revisar estado 2FA
    let twoFA = await User.obtenerTwoFA(userId);
    
    if(twoFA && (twoFA.twofa_enabled === 1 || twoFA.twofa_enabled === true)){
      //Generar token temporal para la fase 2
      const tempToken = jwt.sign(
        { step: "2fa", userId, correo },
        process.env.JWT_SECRET,
        { expiresIn: "10h" } // 5 minutos
      );
      return res.status(200).json({
        requires2FA: true,
        needSetup: false,
        tempToken,
        mensaje: "2FA requerido. Ingresa tu codigo de 6 digitos"
      });
    }

    //Si NO tiene 2FA (o no hay secreto), lo activamos automáticamente (flujo setup)
    if (!twoFA || !twoFA.twofa_secret) {
      const secret = speakeasy.generateSecret({
        name: `TuApp (${correo})`,
        length: 20,
      });

      await User.actualizarTwoFASecret(userId, secret.base32);
      twoFA = { twofa_secret: secret.base32, twofa_enabled: 0 };

      const qrDataURL = await QRCode.toDataURL(secret.otpauth_url);
      const tempToken = jwt.sign({ step: "2fa", userId, correo}, process.env.JWT_SECRET, {expiresIn: "10h"})
      // Mandamos QR para que el front muestre el sidebar de setup
      return res.status(200).json({
        requires2FA: true,
        needSetup: true,
        tempToken,
        qr: qrDataURL,      // mostrar en el sidebar
        mensaje: "2FA requerido. Escanea el QR y confirma tu código."
      });
    }

    // SI 2FA NO ESTÁ HABILITADO → LOGIN NORMAL (crear sesión y setear cookie)
    const rol = await User.obtenerRolUsuario(userId);
    // Estado 2FA actual
    const tieneSecret = !!(twoFA && twoFA.twofa_secret);
    const habilitado  = !!(twoFA && (twoFA.twofa_enabled === 1 || twoFA.twofa_enabled === true));

    // Helper para responder "verificación 2FA" (sin crear sesión)
    const pedirVerificacion2FA = () => {
      const tempToken = jwt.sign({ step: "2fa", userId, correo }, process.env.JWT_SECRET, { expiresIn: "10h" });
      return res.status(200).json({
        requires2FA: true,
        needSetup: false,
        tempToken,
        mensaje: "2FA requerido. Ingresa tu código de 6 dígitos."
      });
    };

    // Helper para responder "setup 2FA" (generar ó reutilizar secreto y QR)
    const pedirSetup2FA = async () => {
      let secretBase32 = twoFA?.twofa_secret;
      if (!secretBase32) {
        const gen = speakeasy.generateSecret({ name: `TuApp (${correo})`, length: 20 });
        secretBase32 = gen.base32;
        await User.actualizarTwoFASecret(userId, secretBase32);
      }
      const otpauth_url = speakeasy.otpauthURL({
        secret: secretBase32,
        label: `TuApp:${correo}`,
        issuer: "TuApp",
        encoding: "base32"
      });
      const qr = await QRCode.toDataURL(otpauth_url);
      const tempToken = jwt.sign({ step: "2fa", userId, correo }, process.env.JWT_SECRET, { expiresIn: "10h" });

      return res.status(200).json({
        requires2FA: true,
        needSetup: true,
        tempToken,
        qr,
        mensaje: "Configura 2FA: escanea el QR y confirma tu código."
      });
    };

    // --- Política: ADMIN siempre con 2FA ---
    if (rol === "admin") {
      if (habilitado) {
        return pedirVerificacion2FA();
      }
      // Admin sin 2FA habilitado → forzar setup
      //return pedirSetup2FA(); //Funcion para forzar pedir 2FA aunque el usuario este deshabilitado (twofa_enabled 1:habilitado 0:deshabilitado) para 2FA
    }

    // --- Política para usuarios NO admin ---
    if (habilitado) {
      // usuario con 2FA habilitado → pedir verificación
      return pedirVerificacion2FA();
    }

    // Usuario con secret pero no habilitado → (opcional) permitir login o forzar setup.
    // Si quieres forzar también aquí, descomenta:
    // if (tieneSecret) return pedirSetup2FA();
    // Login SIN 2FA → crear sesión y setear cookie

    const ua = req.headers["user-agent"] || "";
    const ip =
      (req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
      req.socket?.remoteAddress || "";

    const { sid } = await createSession({ userId, role: rol, ua, ip });
    setSessionCookie(req, res, sid);

    return res.status(200).json({
      requires2FA: false,
      rol: rol === "admin" ? "admin" : "",
      mensaje: "Inicio de sesión exitoso"
    });

  } catch (error) {
    console.error("Error en iniciarSesion:", error);
    return res.status(500).json({ mensaje: "Error interno del servidor" });
  }
};

//2FA
const verificarLogin2FA = async (req, res) => {
  try {
    const { tempToken, totp } = req.body;
    if (!tempToken || !totp) {
      return res.status(400).json({ mensaje: "Faltan datos" });
    }

    let payload;
    try {
      payload = jwt.verify(tempToken, process.env.JWT_SECRET);
    } catch {
      return res.status(401).json({ mensaje: "Token temporal inválido o expirado" });
    }

    if (payload.step !== "2fa" || !payload.userId) {
      return res.status(401).json({ mensaje: "Token temporal inválido" });
    }

    const twoFA = await User.obtenerTwoFA(payload.userId);

    if (!twoFA || !twoFA.twofa_secret) {
      return res.status(400).json({ mensaje: "2FA no configurado" });
    }

    const ok = speakeasy.totp.verify({
      secret: twoFA.twofa_secret,
      encoding: "base32",
      token: totp,
      window: 1,
    });

    if (!ok) {
      return res.status(400).json({ mensaje: "Código 2FA inválido" });
    }

    //Crear sesión y setear cookie AHORA
    const rol = await User.obtenerRolUsuario(payload.userId);
    const ua = req.headers["user-agent"] || "";
    const ip = (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket?.remoteAddress || "";
    const { sid } = await createSession({ userId: payload.userId, role: rol, ua, ip });
    setSessionCookie(req, res, sid);

    return res.json({
      mensaje: "Inicio de sesión exitoso",
      rol: rol === "admin" ? "admin" : ""
    });

  } catch (error) {
    console.error("Error en verificarLogin2FA:", error);
    res.status(500).json({ mensaje: "Error interno del servidor" });
  }
};

const confirmarSetupTwoFA = async (req, res) => {
  try {
    const { tempToken, totp } = req.body;
    if (!tempToken || !totp) {
      return res.status(400).json({ mensaje: "Faltan datos" });
    }

    let payload;
    try {
      payload = jwt.verify(tempToken, process.env.JWT_SECRET);
    } catch {
      return res.status(401).json({ mensaje: "Token temporal inválido o expirado" });
    }

    if (payload.step !== "2fa" || !payload.userId) {
      return res.status(401).json({ mensaje: "Token temporal inválido" });
    }

    const twoFA = await User.obtenerTwoFA(payload.userId);
    if (!twoFA || !twoFA.twofa_secret) {
      return res.status(400).json({ mensaje: "2FA no inicializado" });
    }

    const ok = speakeasy.totp.verify({
      secret: twoFA.twofa_secret,
      encoding: "base32",
      token: totp,
      window: 1,
    });

    if (!ok) {
      return res.status(400).json({ mensaje: "Código 2FA inválido" });
    }

    await User.habilitarTwoFA(payload.userId);

    const rol = await User.obtenerRolUsuario(payload.userId);
    // Crear sesión y cookie
    const ua = req.headers["user-agent"] || "";
    const ip = (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket?.remoteAddress || "";
    const { sid } = await createSession({ userId: payload.userId, role: rol, ua, ip });
    setSessionCookie(req, res, sid);

    // responder al front con el rol para redirigir
    return res.status(200).json({
      requires2FA: false,
      rol: rol === "admin" ? "admin" : "",
      mensaje: "2FA habilitado e inicio de sesión exitoso"
    });

  } catch (error) {
    console.error("Error en confirmarSetupTwoFA:", error);
    res.status(500).json({ mensaje: "Error interno del servidor" });
  }
};

// Almacenar temporalmente los datos de usuarios no verificados
const usuariosPendientes = {};

// Configuración de nodemailer para enviar correos
const transporter = nodemailer.createTransport({
    service :'gmail',
    host: 'smtp.gmail.com',
    port: 465,
    secure: true, //Conexión segura
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    },
    tls: {
        rejectUnauthorized: false //Ignora certificados autofirmados
    }
});

// Función para enviar el PIN al correo del usuario
const enviarCodigoVerificacion = async (correo, pin) => {
    try {
        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: correo,
            subject: "Código de verificación",
            text: `Tu código de verificación es: ${pin}. Expira en 5 minutos.`
        });
        console.log(`PIN enviado a ${correo} con el PIN: ${pin}`);
    } catch (error) {
        console.error("Error al enviar el correo:", error);
    }
};

// Función para reenviar el PIN si el usuario no lo recibió
const generarPin = async (req, res) => {
    try {
        const { nombre, apellido, correo, contraseña, genero, telefono, pais, ciudad } = req.body;

        // Verificar si el correo ya existe en la base de datos
        const existeUsuario = await User.buscarPorCorreo(correo);
        if (existeUsuario.length > 0) {
            return res.status(400).json({ mensaje: "El correo ya está registrado" });
        }

        // Generar un PIN de 6 dígitos
        const pin = Math.floor(100000 + Math.random() * 900000).toString();
        const expiracion = Date.now() + 10 * 60000; // 10 minutos

        // Hashear la contraseña temporalmente
        const salt = await bcrypt.genSalt(10);
        const hashContraseña = await bcrypt.hash(contraseña, salt);

        // Guardar los datos en memoria (no en BD aún)
        usuariosPendientes[correo] = {
            nombre, apellido, correo, hashContraseña, genero, telefono, pais, ciudad, pin, expiracion
        };

        // Enviar PIN al correo
        await enviarCodigoVerificacion(correo, pin);

        res.json({ mensaje: "PIN enviado. Revisa tu correo.", expiracion });

    } catch (error) {
        console.error("Error al generar el PIN:", error);
        res.status(500).json({ mensaje: "Error interno del servidor" });
    }
};

// Ruta para verificar el PIN
const verificarPin = async (req, res) => {
    try {
        const { correo, pin } = req.body;

        if (!usuariosPendientes[correo]) {
            return res.status(400).json({ mensaje: "No hay registro pendiente para este correo" });
        }

        const usuario = usuariosPendientes[correo];

        if (usuario.pin !== pin || Date.now() > usuario.expiracion) {
            return res.status(400).json({ mensaje: "PIN inválido o expirado" });
        }

        res.json({ mensaje: "PIN correcto. Ahora puedes registrarte." });

    } catch (error) {
        console.error("Error en la verificación del PIN:", error);
        res.status(500).json({ mensaje: "Error interno del servidor" });
    }
};

const registrarUsuario = async (req, res) => {
    try {
        //Muestra en la terminal los datos que se enviaron al registrar un usuario
        //console.log("Datos recibidos en /api/registro:", req.body); Verifica los datos en la consola del servidor

        const { correo } = req.body;

        if (!usuariosPendientes[correo]) {
            return res.status(400).json({ mensaje: "No hay datos pendientes de registro" });
        }

        const usuario = usuariosPendientes[correo];

        await User.crearUsuario(usuario.nombre, usuario.apellido, usuario.correo, usuario.hashContraseña, usuario.genero, usuario.telefono, usuario.pais, usuario.ciudad,
        usuario.pin, null, usuario.pinExpiracionDateTime // Guardamos solo el PIN generado
        );

        delete usuariosPendientes[correo];

        res.json({ mensaje: "Registro exitoso" });

    } catch (error) {
        console.error("Error en el registro:", error);
        res.status(500).json({ mensaje: "Error interno del servidor" });
    }
};

const verificarCorreo = async (req, res) => {
    try {
        const { correo, pin } = req.body;

        if (!usuariosPendientes[correo]) {
            return res.status(400).json({ mensaje: "No hay registro pendiente para este correo" });
        }

        const usuario = usuariosPendientes[correo];

        // Verificar si el PIN es correcto y no ha expirado
        if (usuario.pin !== pin || Date.now() > usuario.expiracion) {
            return res.status(400).json({ mensaje: "PIN inválido o expirado" });
        }

        // Guardar el PIN ingresado en la base de datos
        await User.actualizarPinIngresado(correo, pin);

        res.json({ mensaje: "PIN correcto. Ahora puedes registrarte." });

    } catch (error) {
        console.error("❌ Error en la verificación del correo:", error);
        res.status(500).json({ mensaje: "Error interno del servidor" });
    }
};

//Generar secreto + QR
const generarQRTwoFA = async (req, res) => {
  try {
    const { userId, correo } = req.body; // o sácalo de la sesión
    const secret = speakeasy.generateSecret({
      name: `Aeternum (${correo})`, // Lo que verá en la app
      length: 20,
    });

    await User.actualizarTwoFASecret(userId, secret.base32);

    const dataURL = await QRCode.toDataURL(secret.otpauth_url);
    res.json({ qr: dataURL, base32: secret.base32 });
  } catch (error) {
    console.error("Error al generar QR 2FA:", error);
    res.status(500).json({ mensaje: "Error interno del servidor" });
  }
};

//Confirmar primer TOTP y habilitar
const habilitarTwoFA = async (req, res) => {
  try {
    const { userId, token } = req.body;
    const twoFA = await User.obtenerTwoFA(userId);
    if (!twoFA || !twoFA.twofa_secret) {
      return res.status(400).json({ mensaje: "No hay secreto 2FA para este usuario" });
    }

    const ok = speakeasy.totp.verify({
      secret: twoFA.twofa_secret,
      encoding: "base32",
      token,
      window: 1,
    });

    if (!ok) {
      return res.status(400).json({ mensaje: "Código inválido" });
    }

    await User.habilitarTwoFA(userId);
    res.json({ mensaje: "2FA habilitado correctamente" });
  } catch (error) {
    console.error("Error al habilitar 2FA:", error);
    res.status(500).json({ mensaje: "Error interno del servidor" });
  }
};

// --- Cerrar sesión ---
const cerrarSesion = async (req, res) => {
  try {
    const sid = req.cookies?.sid;
    if (sid){
      await destroySession(sid);
      res.clearCookie("sid");
    } 
    return res.status(200).json({ mensaje: "Sesion cerrad correctamente" });
  } catch (error) {
    console.error("Error al cerrar sesión:", error);
    res.status(500).json({ mensaje: "Error al cerrar sesión" });
  }
};

const obtenerPerfil = async (req, res) => {
  try {
    const user = await User.buscarPorId(req.userId); // función que debes tener en tu modelo
    if (!user) return res.status(404).json({ mensaje: "Usuario no encontrado" });
    // Devuelve solo los datos necesarios
    return res.json({
      nombre: user.nombre,
      apellido: user.apellido,
      correo: user.correo
    });
  } catch (error) {
    console.error("Error al obtener perfil:", error);
    return res.status(500).json({ mensaje: "Error al obtener perfil" });
  }
};

const obtenerQr2FA = async (req, res) => {
  try {
    const { tempToken } = req.body;
    if (!tempToken) return res.status(400).json({ mensaje: "Falta tempToken" });

    let payload;
    try {
      payload = jwt.verify(tempToken, process.env.JWT_SECRET);
    } catch {
      return res.status(401).json({ mensaje: "Token temporal inválido o expirado" });
    }
    if (payload.step !== "2fa" || !payload.userId) {
      return res.status(401).json({ mensaje: "Token temporal inválido" });
    }

    // Busca secreto y estado:
    const twoFA = await User.obtenerTwoFA(payload.userId);
    if (!twoFA || !twoFA.twofa_secret) {
      return res.status(400).json({ mensaje: "2FA no inicializado para este usuario" });
    }
    if (Number(twoFA.twofa_enabled) === 1) {
      // Por seguridad, no exponer QR si ya está habilitado
      return res.status(403).json({ mensaje: "2FA ya está habilitado para este usuario" });
    }

    // Genera la URL otpauth y el QR de nuevo (no se expone el secreto base32 directamente)
    const correo = payload.correo || "usuario";
    const secret = { base32: twoFA.twofa_secret, otpauth_url: `otpauth://totp/TuApp%20(${encodeURIComponent(correo)})?secret=${twoFA.twofa_secret}&issuer=TuApp` };
    const qrDataURL = await QRCode.toDataURL(secret.otpauth_url);

    res.json({ qr: qrDataURL });
  } catch (e) {
    console.error("obtenerQr2FA error:", e);
    res.status(500).json({ mensaje: "Error interno" });
  }
};


module.exports = { iniciarSesion, registrarUsuario, generarPin, verificarPin, verificarCorreo, verificarLogin2FA, generarQRTwoFA, habilitarTwoFA, confirmarSetupTwoFA, cerrarSesion, obtenerPerfil, obtenerQr2FA };
