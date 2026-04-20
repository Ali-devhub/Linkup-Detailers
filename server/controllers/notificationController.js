const supabase = require("../config/db");
const express = require("express");
const router = express.Router();

router.get("/unread-count", async (req, res) => {
  try {
    const { count, error } = await supabase
      .from("notifications")
      .select("*", { count: "exact", head: true })
      .eq("read", false);

    if (error) throw error;
    res.json({ count: count || 0 });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;