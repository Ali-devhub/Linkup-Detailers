const supabase = require("../config/db");

exports.getEmployees = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("employees")
      .select("*")
      .order("id", { ascending: false });

    if (error) throw error;
    res.json(data);
  } catch (err) {
    console.error("getEmployees error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
};

exports.createEmployee = async (req, res) => {
  try {
    const { name, email, password, salary, custom_note, city } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: "Name, email and password are required" });
    }

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const cityValue = city?.trim() || "all";

    // Check if user exists
    const { data: existingUser } = await supabase
      .from("users")
      .select("id")
      .ilike("username", trimmedEmail)
      .limit(1);

    if (existingUser && existingUser.length > 0) {
      const { data: existingEmp } = await supabase
        .from("employees")
        .select("id")
        .ilike("email", trimmedEmail)
        .limit(1);

      if (existingEmp && existingEmp.length > 0) {
        return res.status(409).json({ error: "Employee with this email already exists" });
      }

      // Orphaned user — reclaim it
      await supabase
        .from("users")
        .update({ password, role: "employee" })
        .ilike("username", trimmedEmail);
    } else {
      // Create new user
      const { error: userError } = await supabase
        .from("users")
        .insert([{ username: trimmedEmail, password, role: "employee" }]);

      if (userError) throw userError;
    }

    // Create employee record
    const { data: empData, error: empError } = await supabase
      .from("employees")
      .insert([{
        name: trimmedName,
        email: trimmedEmail,
        password,
        salary: salary || 0,
        custom_note: custom_note || "",
        city: cityValue
      }])
      .select()
      .single();

    if (empError) throw empError;

    res.status(201).json(empData);
  } catch (err) {
    console.error("createEmployee error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
};

exports.updateEmployee = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, password, salary, custom_note, city } = req.body;

    if (!name || !email) {
      return res.status(400).json({ error: "Name and email are required" });
    }

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const cityValue = city?.trim() || "all";

    // Get current employee
    const { data: currentArr } = await supabase
      .from("employees")
      .select("email, name")
      .eq("id", id)
      .limit(1);

    if (!currentArr || currentArr.length === 0) {
      return res.status(404).json({ error: "Employee not found" });
    }

    const oldEmail = currentArr[0].email;
    const oldName = currentArr[0].name;

    // Check email conflict if changing
    if (trimmedEmail !== oldEmail.toLowerCase()) {
      const { data: existingUser } = await supabase
        .from("users")
        .select("id")
        .ilike("username", trimmedEmail)
        .limit(1);

      if (existingUser && existingUser.length > 0) {
        return res.status(409).json({ error: "Email already in use by another user" });
      }
    }

    // Update employee
    const empUpdate = {
      name: trimmedName,
      email: trimmedEmail,
      salary: salary || 0,
      custom_note: custom_note || "",
      city: cityValue
    };
    if (password?.trim()) empUpdate.password = password;

    const { data: empData, error: empError } = await supabase
      .from("employees")
      .update(empUpdate)
      .eq("id", id)
      .select()
      .single();

    if (empError) throw empError;

    // Update user record
    const userUpdate = { username: trimmedEmail };
    if (password?.trim()) userUpdate.password = password;

    await supabase
      .from("users")
      .update(userUpdate)
      .ilike("username", oldEmail)
      .eq("role", "employee");

    // Update salary payments history
    await supabase
      .from("salary_payments")
      .update({ employee_name: trimmedName })
      .eq("employee_name", oldName);

    res.json(empData);
  } catch (err) {
    console.error("updateEmployee error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
};

exports.deleteEmployee = async (req, res) => {
  try {
    const { id } = req.params;

    const { data: empArr } = await supabase
      .from("employees")
      .select("email")
      .eq("id", id)
      .limit(1);

    if (!empArr || empArr.length === 0) {
      return res.status(404).json({ error: "Employee not found" });
    }

    const email = empArr[0].email;

    await supabase.from("employees").delete().eq("id", id);
    await supabase.from("users").delete().ilike("username", email).eq("role", "employee");

    res.json({ message: "Employee deleted" });
  } catch (err) {
    console.error("deleteEmployee error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
};