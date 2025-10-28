const express = require("express");
const router = express.Router();

const {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
  updateUserStatus,
  searchUsers,
} = require("../controllers/userAdminController");


const { requireAdmin } = require("../middleware/auth");

router.get("/users", requireAdmin, getUsers);
router.get("/users/search", requireAdmin, searchUsers);
router.get("/users/:id", requireAdmin, getUserById);
router.post("/users", requireAdmin, createUser);
router.put("/users/:id", requireAdmin, updateUser);
router.delete("/users/:id", requireAdmin, deleteUser);
router.patch("/users/:id/status", requireAdmin, updateUserStatus);

module.exports = router;
