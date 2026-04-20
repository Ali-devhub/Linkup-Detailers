const supabase = require("../config/db");

const getUsers = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("users")
      .select("id, username, role")
      .order("username", { ascending: true });

    if (error) throw error;

    // Normalize to what frontend expects
    const result = data.map(u => ({
      id: u.id,
      name: u.username,
      email: u.username,
      role: u.role,
    }));

    res.json(result);
  } catch (err) {
    console.error("getUsers error:", err.message);
    res.status(500).json({ error: "Failed to fetch users" });
  }
};

const createAdmin = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: "Missing fields" });
    }

    const trimmedEmail = email.trim().toLowerCase();

    // Check duplicate
    const { data: existing } = await supabase
      .from("users")
      .select("id")
      .ilike("username", trimmedEmail)
      .limit(1);

    if (existing && existing.length > 0) {
      return res.status(409).json({ error: "Email already exists" });
    }

    const { data, error } = await supabase
      .from("users")
      .insert([{ username: trimmedEmail, password, role: "admin" }])
      .select("id, username, role")
      .single();

    if (error) throw error;

    res.status(201).json({
      id: data.id,
      name: data.username,
      email: data.username,
      role: data.role,
    });
  } catch (err) {
    console.error("createAdmin error:", err.message);
    res.status(500).json({ error: "Failed to create admin" });
  }
};

const updateAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    const { email, password } = req.body;

    const update = { username: email.trim().toLowerCase() };
    if (password?.trim()) update.password = password;

    const { data, error } = await supabase
      .from("users")
      .update(update)
      .eq("id", id)
      .eq("role", "admin")
      .select("id, username, role")
      .single();

    if (error) return res.status(404).json({ error: "Admin not found" });

    res.json({
      id: data.id,
      name: data.username,
      email: data.username,
      role: data.role,
    });
  } catch (err) {
    console.error("updateAdmin error:", err.message);
    res.status(500).json({ error: "Failed to update admin" });
  }
};

const deleteAdmin = async (req, res) => {
  try {
    const { id } = req.params;

    const { data, error } = await supabase
      .from("users")
      .delete()
      .eq("id", id)
      .eq("role", "admin")
      .select()
      .single();

    if (error || !data) return res.status(404).json({ error: "Admin not found" });

    res.json({ message: "Admin deleted" });
  } catch (err) {
    console.error("deleteAdmin error:", err.message);
    res.status(500).json({ error: "Failed to delete admin" });
  }
};

module.exports = { getUsers, createAdmin, updateAdmin, deleteAdmin };