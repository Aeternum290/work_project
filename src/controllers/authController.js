const crypto = require("../utils/crypto");
const bcrypt = require("bcrypt");
const nodemailer = require("nodemailer");
const pool = require("../config/database");
require("dotenv").config();

// Configuración del transporte de nodemailer
const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true, // Usa `true` para SSL/TLS
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
  tls: {
    rejectUnauthorized: false, //Permitir certificados auto-firmados
  },
});

// Ruta para solicitar la recuperación de contraseña
const solicitarRecuperacion = async (req, res) => {
  try {
    const { correo } = req.body;

    //Cifrar el correo antes de buscarlo
    const correoCifrado = crypto.cifrar(correo);
    // Verificar si el correo existe en la base de datos
    const [usuario] = await pool.query(
      "SELECT * FROM usuario WHERE correo = ?",
      [correoCifrado]
    );
    if (usuario.length === 0) {
      return res.status(404).json({ mensaje: "El correo no está registrado." });
    }

    // Generar un código único de 6 dígitos
    const codigo = Math.floor(100000 + Math.random() * 900000).toString();
    const expiracion = new Date(Date.now() + 10 * 60000); // 10 minutos

    // Guardar el código en la base de datos
    await pool.query(
      "INSERT INTO recuperar_clave (correo, codigo, expiracion) VALUES (?, ?, ?)",
      [correoCifrado, codigo, expiracion]
    );

    // Enviar el código al correo del usuario
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: correo,
      subject: "Recuperación de contraseña",
      text: `Tu código de recuperación es: ${codigo}. Expira en 5 minutos.`,
    });

    res.json({ mensaje: "Código enviado. Revisa tu correo." });
  } catch (error) {
    console.error("Error en la recuperación:", error);
    res.status(500).json({ mensaje: "Error interno del servidor" });
  }
};

//Ruta para verificar el código ingresado
const verificarCodigo = async (req, res) => {
  try {
    const { correo, codigo } = req.body;
    //Cifrar el correo antes de buscarlo
    const correoCifrado = crypto.cifrar(correo);

    // Verificar si el código es válido
    const [registro] = await pool.query(
      "SELECT * FROM recuperar_clave WHERE correo = ? AND codigo = ? AND usado = FALSE",
      [correoCifrado, codigo]
    );

    if (
      registro.length === 0 ||
      new Date(registro[0].expiracion) < new Date()
    ) {
      return res.status(400).json({ mensaje: "Código inválido o expirado." });
    }

    res.json({ mensaje: "Código válido. Procede a cambiar la contraseña." });
  } catch (error) {
    console.error("Error en la verificación del código:", error);
    res.status(500).json({ mensaje: "Error interno del servidor" });
  }
};

//Ruta para cambiar la contraseña
const cambiarContrasenia = async (req, res) => {
  try {
    const { correo, codigo, nuevaContraseña } = req.body;

    //Cifrar el correo antes de buscarlo
    const correoCifrado = crypto.cifrar(correo);
    // Verificar si el código es válido y no ha sido usado
    const [registro] = await pool.query(
      "SELECT * FROM recuperar_clave WHERE correo = ? AND codigo = ? AND usado = FALSE",
      [correoCifrado, codigo]
    );

    if (
      registro.length === 0 ||
      new Date(registro[0].expiracion) < new Date()
    ) {
      return res.status(400).json({ mensaje: "Código inválido o expirado." });
    }

    //Hashear la nueva contraseña

    const salt = await bcrypt.genSalt(10);
    const hashContraseña = await bcrypt.hash(nuevaContraseña, salt);

    //Actualizar la contraseña en la base de datos
    await pool.query("UPDATE usuario SET contraseña = ? WHERE correo = ?", [
      hashContraseña,
      correoCifrado,
    ]);

    // Marcar el código como usado
    await pool.query(
      "UPDATE recuperar_clave SET usado = TRUE WHERE correo = ?",
      [correoCifrado]
    );

    res.json({ mensaje: "Contraseña cambiada exitosamente." });
  } catch (error) {
    console.error("Error en el cambio de contraseña:", error);
    res.status(500).json({ mensaje: "Error interno del servidor" });
  }
};

module.exports = { solicitarRecuperacion, verificarCodigo, cambiarContrasenia };
