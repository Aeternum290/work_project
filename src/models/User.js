//config/datebase para realizar la conexion a la base de datos
const pool = require("../config/database");
//utils/crypto para realizar el cifrado y descifrado de los datos como el correo, contraseña y telefono
const { cifrar, descifrar } = require("../utils/crypto");

const User = {
  //crearUsuario: funcion para
  crearUsuario: async (
    nombre,
    apellido,
    correo,
    contraseña,
    genero,
    telefono,
    pais,
    ciudad,
    pin_generado
  ) => {
    const correoCifrado = cifrar(correo);
    const telefonoCifrado = telefono ? cifrar(telefono) : null;

    const sql =
      "INSERT INTO usuario (nombre, apellido, correo, contraseña, genero, telefono, pais, ciudad, pin_generado) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)";
    const [result] = await pool.query(sql, [
      nombre,
      apellido,
      correoCifrado,
      contraseña,
      genero,
      telefonoCifrado,
      pais,
      ciudad,
      pin_generado,
    ]);
    return result;
  },
  //Busca el correo para cifrarlo
  buscarPorCorreo: async (correo) => {
    const correoCifrado = cifrar(correo);
    const sql = "SELECT * FROM usuario WHERE correo = ?";
    const [results] = await pool.query(sql, [correoCifrado]);

    // Descifrar el correo antes de devolverlo
    if (results.length > 0) {
      results[0].correo = descifrar(results[0].correo);
      if (results[0].telefono) {
        results[0].telefono = descifrar(results[0].telefono);
      }
    }

    return results;
  },
  obtenerRolUsuario: async (usuario_id) => {
    const sql = `
            SELECT r.nombre
            FROM rol r
            JOIN usuariorol ur ON r.id_rol = ur.id_rol
            JOIN usuario user ON ur.id_usuario = user.id_usuario
            WHERE user.id_usuario = ?
        `;
    const [results] = await pool.query(sql, [usuario_id]);
    return results.length > 0 ? results[0].nombre : null;
  },

  actualizarPinIngresado: async (correo, pinIngresado) => {
    const correoCifrado = cifrar(correo);
    const sql = "UPDATE usuario SET pin_ingresado = ? WHERE correo = ?";
    await pool.query(sql, [pinIngresado, correoCifrado]);
  },
  
  // ====== MÉTODOS 2FA (Google Authenticator) ======
  actualizarTwoFASecret: async (idUsuario, base32) => {
    const sql = "UPDATE usuario SET twofa_secret = ?, twofa_enabled = 0 WHERE id_usuario = ?";
    await pool.query(sql, [base32, idUsuario]);
  },

  habilitarTwoFA: async (idUsuario) => {
    const sql = "UPDATE usuario SET twofa_enabled = 1 WHERE id_usuario = ?";
    await pool.query(sql, [idUsuario]);
  },

  obtenerTwoFA: async (idUsuario) => {
    const sql = "SELECT twofa_secret, twofa_enabled FROM usuario WHERE id_usuario = ?";
    const [rows] = await pool.query(sql, [idUsuario]);
    return rows.length ? rows[0] : null;
  },

  async buscarPorId(id) {
    const [rows] = await pool.query( "SELECT nombre, apellido, correo FROM usuario WHERE id_usuario = ?",[id] );
    rows[0].correo = descifrar(rows[0].correo);
    
    return rows[0];
  },

};

module.exports = User;
