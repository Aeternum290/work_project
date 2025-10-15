//Test creado para verificar que existe la conexiona la base de datos de mysql workbench

const pool = require("./config/database");

async function probarConexion() {
    try {
        // Ejecutamos una consulta simple
        const [rows] = await pool.query("SELECT NOW() AS fecha_actual");
        console.log("Conectado a MySQL, Fecha/Hora actual:", rows[0].fecha_actual);
    } catch (error) {
        console.error("Error al conectar a MySQL:", error);
    } finally {
        process.exit(); // Finalizar script
    }
}

probarConexion();
