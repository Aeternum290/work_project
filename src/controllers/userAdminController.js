// src/controllers/userAdminController.js
// Controladores CRUD para el módulo "Usuarios" del panel de administración.

const userAdminModel = require("../models/userAdminModel");
const bcryptjs = require("bcrypt");

const DEFAULT_TEMP_PASSWORD = process.env.DEFAULT_TEMP_PASSWORD || "Temporal123*";

// GET /api/users
const getUsers = async (req, res) => {
  try {
    const rows = await userAdminModel.listarUsuarios();
    const mapped = rows.map((u) => ({
      id: u.id_usuario,
      name: `${u.nombre} ${u.apellido}`.trim(),
      email: u.correo || null,
      phone: u.telefono || null,
      type: u.type || u.rol || null,    // Rol (nombre)
      genero: u.genero || null,
      pais: u.pais || null,
      ciudad: u.ciudad || null,
      status: u.status,
      role: u.rol || null,
      departamento_numero: u.departamento_numero || null
    }));
    res.json(mapped);
  } catch (e) {
    console.error("getUsers error:", e);
    res.status(500).json({ mensaje: "Error al listar usuarios" });
  }
};

// GET /api/users/:id
const getUserById = async (req, res) => {
  try {
    const user = await userAdminModel.obtenerUsuarioPorId(req.params.id);
    if (!user) return res.status(404).json({ mensaje: "Usuario no encontrado" });
      res.json({
        id: user.id_usuario,
        name: `${user.nombre} ${user.apellido}`.trim(),
        email: user.correo || null,
        phone: user.telefono || null,
        type: user.type || user.rol || null,    // Rol (nombre)
        genero: user.genero || null,
        pais: user.pais || null,
        ciudad: user.ciudad || null,
        status: user.status,
        role: user.rol || null,
        departamento_numero: user.departamento_numero || null
      });
  } catch (e) {
    console.error("getUserById error:", e);
    res.status(500).json({ mensaje: "Error al obtener usuario" });
  }
};

// POST /api/users
const createUser = async (req, res) => {
  try {
    const {
      nombre, apellido, name, email, phone, type, genero, pais, ciudad,
      departamento_numero, password, status
    } = req.body;

    // Permitir nombre/apellido o name (compatibilidad)
    let _nombre = (nombre || "").trim();
    let _apellido = (apellido || "").trim();

    if ((!_nombre || !_apellido) && name) {
      const parts = String(name).trim().split(" ");
      _nombre = _nombre || parts.shift() || "";
      _apellido = _apellido || parts.join(" ");
    }

    if (!_nombre || !_apellido || !email || !type) {
      return res.status(400).json({ mensaje: "Faltan campos obligatorios (nombre, apellido, email, rol)" });
    }

    const contrasenaPlano = password && password.trim() ? password.trim() : DEFAULT_TEMP_PASSWORD;
    const contrasenaHash = await bcryptjs.hash(contrasenaPlano, 10);

    const id = await userAdminModel.crearUsuarioAdmin({
      nombre: _nombre,
      apellido: _apellido,
      correo: email,
      telefono: phone || null,
      genero: genero || null,
      pais: pais || null,
      ciudad: ciudad || null,
      rolNombre: type || null,
      departamento_numero: departamento_numero || null,
      contrasenaHash,
      activo: status ? (status === "active" ? 1 : 0) : 1,
    });

    const nuevo = await userAdminModel.obtenerUsuarioPorId(id);
    res.status(201).json({
      id: nuevo.id_usuario,
      name: `${nuevo.nombre} ${nuevo.apellido}`.trim(),
      email: nuevo.correo || null,
      phone: nuevo.telefono || null,
      type: nuevo.type || nuevo.rol || null,
      genero: nuevo.genero || null,
      pais: nuevo.pais || null,
      ciudad: nuevo.ciudad || null,
      status: nuevo.status,
      role: nuevo.rol || null,
      departamento_numero: nuevo.departamento_numero || null,
    });
  } catch (e) {
    console.error("createUser error:", e);
    res.status(500).json({ mensaje: "Error al crear usuario" });
  }
};

// PUT /api/users/:id
const updateUser = async (req, res) => {
  try {
    const {
      nombre, apellido, name, email, phone, type, genero, pais, ciudad,
      departamento_numero, status, password
    } = req.body;

    let _nombre, _apellido;
    if (nombre !== undefined || apellido !== undefined) {
      _nombre = nombre;
      _apellido = apellido;
    } else if (name !== undefined) {
      const parts = String(name).trim().split(" ");
      _nombre = parts.shift() || "";
      _apellido = parts.join(" ");
    }

    let contrasenaHash;
    if (password && password.trim()) {
      contrasenaHash = await bcryptjs.hash(password.trim(), 10);
    }

    await userAdminModel.actualizarUsuarioAdmin(req.params.id, {
      nombre: _nombre,
      apellido: _apellido,
      correo: email,
      telefono: phone,
      genero, pais, ciudad,
      rolNombre: type,
      departamento_numero,
      activo: status ? (status === "active" ? 1 : 0) : undefined,
      contrasenaHash // opcional
    });

    const updated = await userAdminModel.obtenerUsuarioPorId(req.params.id);
    if (!updated) return res.status(404).json({ mensaje: "Usuario no encontrado tras actualizar" });

    res.json({
      id: updated.id_usuario,
      name: `${updated.nombre} ${updated.apellido}`.trim(),
      email: updated.correo || null,
      phone: updated.telefono || null,
      type: updated.type || updated.rol || null,
      genero: updated.genero || null,
      pais: updated.pais || null,
      ciudad: updated.ciudad || null,
      status: updated.status,
      role: updated.rol || null,
      departamento_numero: updated.departamento_numero || null,
    });
  } catch (e) {
    console.error("updateUser error:", e);
    res.status(500).json({ mensaje: "Error al actualizar usuario" });
  }
};

// DELETE /api/users/:id
const deleteUser = async (req, res) => {
  try {
    await userAdminModel.eliminarUsuarioAdmin(req.params.id);
    res.json({ mensaje: "Usuario eliminado" });
  } catch (e) {
    console.error("deleteUser error:", e);
    res.status(500).json({ mensaje: "Error al eliminar usuario" });
  }
};

// PATCH /api/users/:id/status
const updateUserStatus = async (req, res) => {
  try {
    const { status } = req.body; // 'active' | 'inactive'
    if (!status) return res.status(400).json({ mensaje: "Falta 'status'" });
    await userAdminModel.actualizarEstadoUsuario(req.params.id, status);
    res.json({ mensaje: "Estado actualizado" });
  } catch (e) {
    console.error("updateUserStatus error:", e);
    res.status(500).json({ mensaje: "Error al actualizar estado" });
  }
};

// GET /api/users/search?q=...
const searchUsers = async (req, res) => {
  try {
    const q = String(req.query.q || "").trim();
    const rows = await userAdminModel.buscarUsuarios(q);
    const mapped = rows.map((u) => ({
      id: u.id_usuario,
      name: `${u.nombre} ${u.apellido}`.trim(),
      email: u.correo || null,
      phone: u.telefono || null,
      type: u.type || u.rol || null,
      status: u.status,
      role: u.rol || null,
      departamento_numero: u.departamento_numero || null,
    }));
    res.json(mapped);
  } catch (e) {
    console.error("searchUsers error:", e);
    res.status(500).json({ mensaje: "Error en búsqueda" });
  }
};

module.exports = {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
  updateUserStatus,
  searchUsers,
};
