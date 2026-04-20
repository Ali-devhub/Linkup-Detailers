const express = require("express");
const router = express.Router();
const { getUsers, createAdmin, updateAdmin, deleteAdmin } = require("../controllers/userController");

router.get("/", getUsers);
router.post("/", createAdmin);          // ← Settings calls POST /api/users
router.post("/admins", createAdmin);    // ← keep old route too
router.put("/:id", updateAdmin);
router.put("/admins/:id", updateAdmin);
router.delete("/:id", deleteAdmin);
router.delete("/admins/:id", deleteAdmin);

module.exports = router;