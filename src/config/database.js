const mysql = require("mysql2");
require("dotenv").config();

const pool = mysql.createPool({
    connectionLimit: 10,
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,
    port: process.env.DB_PORT
});

// Convertimos la conexión a Promesas
const promisePool = pool.promise();

promisePool.getConnection()
    .then((connection) => {
        console.log("✅ Conexión exitosa a MySQL");
        connection.release();
    })
    .catch((err) => {
        console.error("❌ Error al conectar a MySQL:", err);
    });

module.exports = promisePool;
