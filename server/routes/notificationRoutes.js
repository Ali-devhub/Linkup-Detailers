/* server/routes/notificationRoutes.js */
const express = require("express");
const router = express.Router();
const pool = require("../config/db");

// GET unread notification count
router.get("/unread-count", async (req, res) => {
  try {
    // In a full implementation, you would count rows in a 'notifications' table where read = false.
    // For now, returning 0 to prevent crashes.
    res.json({ count: 0 });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;
