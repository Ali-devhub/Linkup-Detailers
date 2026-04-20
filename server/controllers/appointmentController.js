const supabase = require("../config/db");

// GET all appointments
exports.getAppointments = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("appointments")
      .select("*")
      .order("id", { ascending: false });

    if (error) throw error;
    res.json(data);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Server error" });
  }
};

// GET single appointment
exports.getAppointmentById = async (req, res) => {
  try {
    const { id } = req.params;

    const { data, error } = await supabase
      .from("appointments")
      .select("*")
      .eq("id", id)
      .single();

    if (error) return res.status(404).json({ error: "Appointment not found" });
    res.json(data);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Server error" });
  }
};

// CREATE appointment
exports.createAppointment = async (req, res) => {
  try {
    const {
      name, number, vehicle, address, city, notes,
      service_id, service_ids, tech_id, tech, status, date, time, price,
      cut_percent, cut_status, campaign_id
    } = req.body;

    // 1. Insert appointment
    const { data, error } = await supabase
      .from("appointments")
      .insert([{
        name, number, vehicle, address, city, notes,
        service_id, service_ids, tech_id, tech, status, date, time, price,
        cut_percent, cut_status, campaign_id
      }])
      .select()
      .single();

    if (error) throw error;

    // 2. Create notification (non-blocking)
    supabase
      .from("notifications")
      .insert([{
        type: "reminder",
        text: `New appointment booked for ${name} on ${date}`,
        target_role: "admin"
      }])
      .then(({ error: notifErr }) => {
        if (notifErr) console.error("Notification creation failed (Appointment saved):", notifErr.message);
      });

    res.status(201).json(data);
  } catch (err) {
    console.error("Error in createAppointment:", err);
    res.status(500).json({ error: "Failed to create appointment: " + err.message });
  }
};

// UPDATE appointment
exports.updateAppointment = async (req, res) => {
  try {
    const { id } = req.params;

    const {
      name, number, vehicle, address, city, notes,
      service_id, service_ids, tech_id, tech, status, date, time, price,
      cut_percent, cut_status, campaign_id
    } = req.body;

    const { data, error } = await supabase
      .from("appointments")
      .update({
        name, number, vehicle, address, city, notes,
        service_id, service_ids, tech_id, tech, status, date, time, price,
        cut_percent, cut_status, campaign_id
      })
      .eq("id", id)
      .select()
      .single();

    if (error) return res.status(404).json({ error: "Appointment not found" });
    res.json(data);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Server error" });
  }
};

// DELETE appointment
exports.deleteAppointment = async (req, res) => {
  try {
    const { id } = req.params;

    const { error, count } = await supabase
      .from("appointments")
      .delete()
      .eq("id", id);

    if (error) throw error;
    if (count === 0) return res.status(404).json({ error: "Appointment not found" });

    res.json({ message: "Appointment deleted" });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Server error" });
  }
};