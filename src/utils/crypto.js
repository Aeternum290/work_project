const crypto = require("crypto");
require("dotenv").config();

const algoritmo = "aes-256-cbc";
const claveSecreta = crypto.scryptSync(process.env.CRYPTO_SECRET, "salt", 32);
const iv = Buffer.alloc(16, 0); // IV fijo para simplicidad (mejor usar uno aleatorio en producción)

// Función para cifrar datos
const cifrar = (texto) => {
    const cipher = crypto.createCipheriv(algoritmo, claveSecreta, iv);
    let encrypted = cipher.update(texto, "utf8", "hex");
    encrypted += cipher.final("hex");
    return encrypted;
};

// Función para descifrar datos
const descifrar = (textoCifrado) => {
    const decipher = crypto.createDecipheriv(algoritmo, claveSecreta, iv);
    let decrypted = decipher.update(textoCifrado, "hex", "utf8");
    decrypted += decipher.final("utf8");
    return decrypted;
};

module.exports = { cifrar, descifrar };
