const supabase = require("../config/db");

exports.getTechnicians = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("technicians")
      .select("*, users(password)")
      .order("id", { ascending: false });

    if (error) throw error;

    const result = data.map(t => ({
      ...t,
      password: t.users?.password || null,
      users: undefined
    }));

    res.json(result);
  } catch (err) {
    console.error("getTechnicians error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
};

exports.getTechnicianById = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("technicians")
      .select("*, users(password)")
      .eq("id", req.params.id)
      .single();

    if (error) return res.status(404).json({ error: "Technician not found" });

    res.json({ ...data, password: data.users?.password || null, users: undefined });
  } catch (err) {
    console.error("getTechnicianById error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
};

exports.createTechnician = async (req, res) => {
  try {
    const { name, avatar, description, serviceAreas, phone, address, email, password, city } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: "Name, email and password are required" });
    }

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    // Check duplicate in users
    const { data: existingUser } = await supabase
      .from("users")
      .select("id")
      .ilike("username", trimmedEmail)
      .limit(1);

    if (existingUser && existingUser.length > 0) {
      return res.status(409).json({ error: "Email already exists in users" });
    }

    // Check duplicate in technicians
    const { data: existingTech } = await supabase
      .from("technicians")
      .select("id")
      .ilike("email", trimmedEmail)
      .limit(1);

    if (existingTech && existingTech.length > 0) {
      return res.status(409).json({ error: "Email already exists in technicians" });
    }

    // Create user
    const { error: userError } = await supabase
      .from("users")
      .insert([{ username: trimmedEmail, password, role: "technician" }]);

    if (userError) throw userError;

    // Create technician
    const { data: techData, error: techError } = await supabase
      .from("technicians")
      .insert([{
        name: trimmedName,
        email: trimmedEmail,
        avatar: avatar || null,
        description: description || null,
        service_areas: serviceAreas || null,
        phone: phone || null,
        address: address || null,
        city: city || null
      }])
      .select()
      .single();

    if (techError) throw techError;

    res.status(201).json(techData);
  } catch (err) {
    console.error("createTechnician error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
};

exports.updateTechnician = async (req, res) => {
  try {
    const { name, avatar, description, serviceAreas, phone, address, email, password, city } = req.body;

    if (!name || !email) {
      return res.status(400).json({ error: "Name and email are required" });
    }

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    // Get existing technician
    const { data: oldTechArr, error: findErr } = await supabase
      .from("technicians")
      .select("*")
      .eq("id", req.params.id)
      .limit(1);

    if (findErr || !oldTechArr || oldTechArr.length === 0) {
      return res.status(404).json({ error: "Technician not found" });
    }

    const oldTech = oldTechArr[0];

    // Check email conflict in technicians
    const { data: dupTech } = await supabase
      .from("technicians")
      .select("id")
      .ilike("email", trimmedEmail)
      .neq("id", req.params.id)
      .limit(1);

    if (dupTech && dupTech.length > 0) {
      return res.status(409).json({ error: "Email already exists in technicians" });
    }

    // Check email conflict in users (excluding old username)
    if (trimmedEmail !== oldTech.email?.toLowerCase()) {
      const { data: dupUser } = await supabase
        .from("users")
        .select("id")
        .ilike("username", trimmedEmail)
        .limit(1);

      if (dupUser && dupUser.length > 0) {
        return res.status(409).json({ error: "Email already exists in users" });
      }
    }

    // Update technician
    const { data: techData, error: techError } = await supabase
      .from("technicians")
      .update({
        name: trimmedName,
        email: trimmedEmail,
        avatar: avatar || null,
        description: description || null,
        service_areas: serviceAreas || null,
        phone: phone || null,
        address: address || null,
        city: city || null
      })
      .eq("id", req.params.id)
      .select()
      .single();

    if (techError) throw techError;

    // Update user record
    const userUpdate = { username: trimmedEmail };
    if (password?.trim()) userUpdate.password = password;

    await supabase
      .from("users")
      .update(userUpdate)
      .ilike("username", oldTech.email)
      .eq("role", "technician");

    // Update tech name in appointments
    await supabase
      .from("appointments")
      .update({ tech: trimmedName })
      .or(`tech_id.eq.${req.params.id},tech.eq.${oldTech.name}`);

    res.json(techData);
  } catch (err) {
    console.error("updateTechnician error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
};

exports.deleteTechnician = async (req, res) => {
  try {
    const { data: techArr, error: findErr } = await supabase
      .from("technicians")
      .select("*")
      .eq("id", req.params.id)
      .limit(1);

    if (findErr || !techArr || techArr.length === 0) {
      return res.status(404).json({ error: "Technician not found" });
    }

    const tech = techArr[0];

    const { error: delTechErr } = await supabase
      .from("technicians")
      .delete()
      .eq("id", req.params.id);

    if (delTechErr) throw delTechErr;

    await supabase
      .from("users")
      .delete()
      .ilike("username", tech.email)
      .eq("role", "technician");

    res.json({ message: "Technician deleted" });
  } catch (err) {
    console.error("deleteTechnician error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
};