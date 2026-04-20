const supabase = require("../config/db");

exports.getServices = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("services")
      .select("*");

    if (error) throw error;
    res.json(data);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Server error" });
  }
};

exports.addService = async (req, res) => {
  try {
    const { name, description, price, city } = req.body;

    const { data, error } = await supabase
      .from("services")
      .insert([{ name, description, price, city }])
      .select()
      .single();

    if (error) throw error;
    res.json(data);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Server error" });
  }
};

exports.updateService = async (req, res) => {
  try {
    const { name, description, price, city } = req.body;

    const { data, error } = await supabase
      .from("services")
      .update({ name, description, price, city })
      .eq("id", req.params.id)
      .select()
      .single();

    if (error) return res.status(404).json({ error: "Service not found" });
    res.json(data);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Server error" });
  }
};

exports.deleteService = async (req, res) => {
  try {
    const { error } = await supabase
      .from("services")
      .delete()
      .eq("id", req.params.id);

    if (error) throw error;
    res.json({ message: "Service deleted" });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Server error" });
  }
};