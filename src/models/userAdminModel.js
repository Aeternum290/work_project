// src/models/userAdminModel.js
// Modelo independiente para CRUD de Usuarios (panel administrador)

const pool = require("../config/database");
const { cifrar, descifrar } = require("../utils/crypto");

const userAdminModel = {
  // =====================================================
  // LISTAR TODOS LOS USUARIOS
  // =====================================================
  listarUsuarios: async () => {
    const sql = `
      SELECT 
        u.id_usuario,
        u.nombre,
        u.apellido,
        u.correo,
        u.telefono,
        u.genero,
        u.pais,
        u.ciudad,
        u.fecha_registro,
        COALESCE(u.activo, 1) AS activo,
        r.nombre AS rol,
        d.numero AS departamento_numero
      FROM usuario u
      LEFT JOIN usuariorol ur ON ur.id_usuario = u.id_usuario
      LEFT JOIN rol r ON r.id_rol = ur.id_rol
      LEFT JOIN departamentos d ON d.residente_user_id = u.id_usuario
      ORDER BY u.id_usuario DESC
    `;
    const [rows] = await pool.query(sql);
    return rows.map((row) => ({
      ...row,
      correo: descifrar(row.correo),
      telefono: descifrar(row.telefono),
      status: Number(row.activo) === 1 ? "active" : "inactive",
      type: row.rol || null,
    }));
  },

  // =====================================================
  // OBTENER USUARIO POR ID
  // =====================================================
  obtenerUsuarioPorId: async (id) => {
    const sql = `
      SELECT 
        u.id_usuario,
        u.nombre,
        u.apellido,
        u.correo,
        u.telefono,
        u.genero,
        u.pais,
        u.ciudad,
        u.fecha_registro,
        COALESCE(u.activo, 1) AS activo,
        r.nombre AS rol,
        d.numero AS departamento_numero
      FROM usuario u
      LEFT JOIN usuariorol ur ON ur.id_usuario = u.id_usuario
      LEFT JOIN rol r ON r.id_rol = ur.id_rol
      LEFT JOIN departamentos d ON d.residente_user_id = u.id_usuario
      WHERE u.id_usuario = ?
      LIMIT 1
    `;
    const [rows] = await pool.query(sql, [id]);
    if (!rows.length) return null;
    const row = rows[0];
    return {
      ...row,
      correo: descifrar(row.correo),
      telefono: descifrar(row.telefono),
      status: Number(row.activo) === 1 ? "active" : "inactive",
      type: row.rol || null,
    };
  },

  // =====================================================
  // CREAR NUEVO USUARIO
  // =====================================================
  crearUsuarioAdmin: async ({
    nombre,
    apellido,
    correo,
    telefono,
    genero,
    pais,
    ciudad,
    rolNombre,
    departamento_numero,
    contrasenaHash,
    activo = 1,
  }) => {
    const correoCifrado = cifrar(correo);
    const telefonoCifrado = telefono ? cifrar(telefono) : null;

    const sqlInsert = `
      INSERT INTO usuario (nombre, apellido, correo, contraseña, genero, telefono, pais, ciudad, activo)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const [res] = await pool.query(sqlInsert, [
      nombre,
      apellido,
      correoCifrado,
      contrasenaHash,
      genero || null,
      telefonoCifrado,
      pais || null,
      ciudad || null,
      activo,
    ]);

    const userId = res.insertId;

    rolNombre = normalizeRolNombre(rolNombre);
    // Asignar rol si viene rolNombre
    if (rolNombre) {
      const [r] = await pool.query("SELECT id_rol FROM rol WHERE nombre = ?", [rolNombre]);
      if (r.length) {
        await pool.query("INSERT INTO usuariorol (id_usuario, id_rol) VALUES (?, ?)", [userId, r[0].id_rol]);
      }
    }

    // Asignar departamento
    if (departamento_numero) {
      await pool.query(
        "INSERT INTO departamentos (numero, residente_user_id, activo) VALUES (?, ?, 1)",
        [departamento_numero, userId]
      );
    }

    return userId;
  },

  // =====================================================
  // ACTUALIZAR USUARIO
  // =====================================================
  actualizarUsuarioAdmin: async (id, data) => {
    const sets = [];
    const vals = [];

    if (data.nombre !== undefined) {
      sets.push("nombre = ?");
      vals.push(data.nombre);
    }
    if (data.apellido !== undefined) {
      sets.push("apellido = ?");
      vals.push(data.apellido);
    }
    if (data.correo !== undefined) {
      sets.push("correo = ?");
      vals.push(cifrar(data.correo));
    }
    if (data.telefono !== undefined) {
      sets.push("telefono = ?");
      vals.push(data.telefono ? cifrar(data.telefono) : null);
    }
    if (data.genero !== undefined) {
      sets.push("genero = ?");
      vals.push(data.genero);
    }
    if (data.pais !== undefined) {
      sets.push("pais = ?");
      vals.push(data.pais);
    }
    if (data.ciudad !== undefined) {
      sets.push("ciudad = ?");
      vals.push(data.ciudad);
    }
    if (data.activo !== undefined) {
      sets.push("activo = ?");
      vals.push(data.activo);
    }

    if (sets.length) {
      const sql = `UPDATE usuario SET ${sets.join(", ")} WHERE id_usuario = ?`;
      vals.push(id);
      await pool.query(sql, vals);
    }

    // Actualizar rol
    if (data.rolNombre !== undefined) {
      await pool.query("DELETE FROM usuariorol WHERE id_usuario = ?", [id]);
      if (data.rolNombre) {
        const rolNorm = normalizeRolNombre(data.rolNombre);
        const [r] = await pool.query("SELECT id_rol FROM rol WHERE nombre = ?", [rolNorm]);
        if (r.length) {
          await pool.query("INSERT INTO usuariorol (id_usuario, id_rol) VALUES (?, ?)", [id, r[0].id_rol]);
        }
      }
    }

    // Actualizar departamento
    if (data.departamento_numero !== undefined) {
      const [d] = await pool.query("SELECT id FROM departamentos WHERE residente_user_id = ?", [id]);
      if (d.length) {
        await pool.query("UPDATE departamentos SET numero = ? WHERE id = ?", [data.departamento_numero, d[0].id]);
      } else if (data.departamento_numero) {
        await pool.query(
          "INSERT INTO departamentos (numero, residente_user_id, activo) VALUES (?, ?, 1)",
          [data.departamento_numero, id]
        );
      }
    }

    if (data.contrasenaHash !== undefined) {
      sets.push("contraseña = ?");
      vals.push(data.contrasenaHash);
    }
  },

  // =====================================================
  // ELIMINAR USUARIO
  // =====================================================
  eliminarUsuarioAdmin: async (id) => {
    await pool.query("DELETE FROM usuariorol WHERE id_usuario = ?", [id]);
    await pool.query("DELETE FROM departamentos WHERE residente_user_id = ?", [id]);
    await pool.query("DELETE FROM usuario WHERE id_usuario = ?", [id]);
  },

  // =====================================================
  // CAMBIAR ESTADO ACTIVO/INACTIVO
  // =====================================================
  actualizarEstadoUsuario: async (id, status) => {
    const activo = status === "active" ? 1 : 0;
    await pool.query("UPDATE usuario SET activo = ? WHERE id_usuario = ?", [activo, id]);
  },

  // =====================================================
  // BUSCAR USUARIOS
  // =====================================================
  buscarUsuarios: async (q) => {
    const like = `%${q}%`;
    const sql = `
      SELECT 
        u.id_usuario,
        u.nombre,
        u.apellido,
        u.correo,
        u.telefono,
        COALESCE(u.activo, 1) AS activo,
        r.nombre AS rol,
        d.numero AS departamento_numero
      FROM usuario u
      LEFT JOIN usuariorol ur ON ur.id_usuario = u.id_usuario
      LEFT JOIN rol r ON r.id_rol = ur.id_rol
      LEFT JOIN departamentos d ON d.residente_user_id = u.id_usuario
      WHERE u.nombre LIKE ? OR u.apellido LIKE ?
      ORDER BY u.id_usuario DESC
    `;
    const [rows] = await pool.query(sql, [like, like]);

    return rows.map((row) => ({
      id_usuario: row.id_usuario,
      nombre: row.nombre,
      apellido: row.apellido,
      correo: descifrar(row.correo),
      telefono: descifrar(row.telefono),
      activo: row.activo,
      rol: row.rol,
      departamento_numero: row.departamento_numero,
      status: Number(row.activo) === 1 ? "active" : "inactive",
      type: row.rol || null,
    }));
  },
};

function normalizeRolNombre(rolNombre) {
  if (!rolNombre) return rolNombre;
  const v = String(rolNombre).toLowerCase().trim();
  if (v === "resident") return "residente";
  return v;
}


module.exports = userAdminModel;
