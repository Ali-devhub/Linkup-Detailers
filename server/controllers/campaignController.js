const supabase = require("../config/db");

exports.getCampaigns = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("campaigns")
      .select("*")
      .order("id", { ascending: false });

    if (error) throw error;
    res.json(data);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Server error" });
  }
};

exports.getCampaignById = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("campaigns")
      .select("*")
      .eq("id", req.params.id)
      .single();

    if (error) return res.status(404).json({ error: "Campaign not found" });
    res.json(data);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Server error" });
  }
};

exports.createCampaign = async (req, res) => {
  try {
    const { name, type, spent, daily, start_date, end_date, city } = req.body;

    const { data, error } = await supabase
      .from("campaigns")
      .insert([{ name, type, spent, daily, start_date, end_date, city }])
      .select()
      .single();

    if (error) throw error;
    res.json(data);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Server error" });
  }
};

exports.updateCampaign = async (req, res) => {
  try {
    const { name, type, spent, daily, start_date, end_date, city } = req.body;

    const { data, error } = await supabase
      .from("campaigns")
      .update({ name, type, spent, daily, start_date, end_date, city })
      .eq("id", req.params.id)
      .select()
      .single();

    if (error) return res.status(404).json({ error: "Campaign not found" });
    res.json(data);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Server error" });
  }
};

exports.deleteCampaign = async (req, res) => {
  try {
    const { error } = await supabase
      .from("campaigns")
      .delete()
      .eq("id", req.params.id);

    if (error) throw error;
    res.json({ message: "Campaign deleted" });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Server error" });
  }
};