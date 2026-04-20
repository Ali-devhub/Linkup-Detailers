const supabase = require("../config/db");

const login = async (req, res) => {
  try {
    const username = req.body.email?.trim().toLowerCase();
    const password = req.body.password;

    // Find user by username and password
    const { data: users, error } = await supabase
      .from("users")
      .select("id, username, role, city")
      .ilike("username", username)
      .eq("password", password)
      .limit(1);

    if (error) throw error;

    if (!users || users.length === 0) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const user = users[0];

    // Normalize to what the frontend expects
    const normalizedUser = {
      id: user.id,
      name: user.username,
      email: user.username,
      role: user.role,
    };

    let city = user.city || "all";

    // Fetch city permission based on role
    if (user.role === "employee") {
      const { data: empData } = await supabase
        .from("employees")
        .select("city")
        .ilike("email", user.username)
        .limit(1);

      if (empData && empData.length > 0) city = empData[0].city;

    } else if (user.role === "technician") {
      const { data: techData } = await supabase
        .from("technicians")
        .select("city")
        .ilike("email", user.username)
        .limit(1);

      if (techData && techData.length > 0) city = techData[0].city;
    }

    res.json({ ...normalizedUser, city: city || "all" });
  } catch (err) {
    console.error("login error:", err.message);
    res.status(500).json({ error: "Login failed" });
  }
};

module.exports = { login };