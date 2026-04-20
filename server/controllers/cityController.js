const supabase = require("../config/db");

const getCities = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("cities")
      .select("id, name, state, country")
      .order("name", { ascending: true });

    if (error) throw error;
    res.json(data);
  } catch (err) {
    console.error("getCities error:", err.message);
    res.status(500).json({ error: "Failed to fetch cities" });
  }
};

const createCity = async (req, res) => {
  try {
    const { name, state, country } = req.body;

    if (!name?.trim()) {
      return res.status(400).json({ error: "City name is required" });
    }

    const trimmedName = name.trim();
    const trimmedState = state?.trim() || null;
    const trimmedCountry = country?.trim() || null;

    // Check for duplicate
    const { data: existing } = await supabase
      .from("cities")
      .select("id")
      .ilike("name", trimmedName)
      .limit(1);

    if (existing && existing.length > 0) {
      return res.status(409).json({ error: "City already exists" });
    }

    const { data, error } = await supabase
      .from("cities")
      .insert([{ name: trimmedName, state: trimmedState, country: trimmedCountry }])
      .select("id, name, state, country")
      .single();

    if (error) throw error;
    res.status(201).json(data);
  } catch (err) {
    console.error("createCity error:", err.message);
    res.status(500).json({ error: "Failed to create city" });
  }
};

const updateCity = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, state, country } = req.body;

    if (!name?.trim()) {
      return res.status(400).json({ error: "City name is required" });
    }

    const trimmedName = name.trim();
    const trimmedState = state?.trim() || null;
    const trimmedCountry = country?.trim() || null;

    // Get old city name
    const { data: oldArr } = await supabase
      .from("cities")
      .select("name")
      .eq("id", id)
      .limit(1);

    if (!oldArr || oldArr.length === 0) {
      return res.status(404).json({ error: "City not found" });
    }

    const oldCityName = oldArr[0].name;

    // If name changed, cascade update to all related tables
    if (oldCityName.toLowerCase() !== trimmedName.toLowerCase()) {
      const tablesToUpdate = [
        "appointments",
        "technicians",
        "services",
        "campaigns",
        "salary_payments"
      ];

      for (const table of tablesToUpdate) {
        await supabase
          .from(table)
          .update({ city: trimmedName })
          .eq("city", oldCityName);
      }
    }

    const { data, error } = await supabase
      .from("cities")
      .update({ name: trimmedName, state: trimmedState, country: trimmedCountry })
      .eq("id", id)
      .select("id, name, state, country")
      .single();

    if (error) return res.status(404).json({ error: "City not found" });
    res.json(data);
  } catch (err) {
    console.error("updateCity error:", err.message);
    res.status(500).json({ error: "Failed to update city" });
  }
};

const deleteCity = async (req, res) => {
  try {
    const { id } = req.params;

    const { data: cityArr } = await supabase
      .from("cities")
      .select("name")
      .eq("id", id)
      .limit(1);

    if (!cityArr || cityArr.length === 0) {
      return res.status(404).json({ error: "City not found" });
    }

    const cityName = cityArr[0].name;

    // Check dependencies
    const tablesToCheck = ["appointments", "technicians", "services", "campaigns"];
    for (const table of tablesToCheck) {
      const { data: dep } = await supabase
        .from(table)
        .select("id")
        .eq("city", cityName)
        .limit(1);

      if (dep && dep.length > 0) {
        const tableName = table.charAt(0).toUpperCase() + table.slice(1);
        return res.status(409).json({
          error: `Cannot delete city. It is in use by ${tableName}.`
        });
      }
    }

    const { error } = await supabase
      .from("cities")
      .delete()
      .eq("id", id);

    if (error) throw error;
    res.json({ message: "City deleted successfully" });
  } catch (err) {
    console.error("deleteCity error:", err.message);
    res.status(500).json({ error: "Failed to delete city" });
  }
};

module.exports = { getCities, createCity, updateCity, deleteCity };