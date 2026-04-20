const supabase = require("../config/db");

const getInvoices = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("invoices")
      .select("*, invoice_appointments(appointment_id)")
      .order("id", { ascending: false });

    if (error) throw error;

    const result = data.map(inv => ({
      ...inv,
      appointment_ids: inv.invoice_appointments?.map(ia => ia.appointment_id) || [],
      invoice_appointments: undefined
    }));

    res.json(result);
  } catch (err) {
    console.error("Error fetching invoices:", err.message);
    res.status(500).json({ error: "Failed to fetch invoices" });
  }
};

const getInvoiceById = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("invoices")
      .select("*, invoice_appointments(appointment_id)")
      .eq("id", req.params.id)
      .single();

    if (error) return res.status(404).json({ error: "Invoice not found" });

    res.json({
      ...data,
      appointment_ids: data.invoice_appointments?.map(ia => ia.appointment_id) || [],
      invoice_appointments: undefined
    });
  } catch (err) {
    console.error("Error fetching invoice:", err.message);
    res.status(500).json({ error: "Failed to fetch invoice" });
  }
};

const createInvoice = async (req, res) => {
  try {
    const { tech_id, date, status, total_amount, appointment_ids, type } = req.body;

    if (!tech_id || !date || !status || total_amount === undefined ||
        !Array.isArray(appointment_ids) || appointment_ids.length === 0) {
      return res.status(400).json({
        error: "tech_id, date, status, total_amount, and appointment_ids are required"
      });
    }

    const invoiceType = type || "tech_payout";

    // Check if appointments already invoiced for same type
    const { data: alreadyInvoiced } = await supabase
      .from("invoice_appointments")
      .select("appointment_id, invoices!inner(type)")
      .in("appointment_id", appointment_ids)
      .eq("invoices.type", invoiceType);

    if (alreadyInvoiced && alreadyInvoiced.length > 0) {
      return res.status(400).json({
        error: "One or more selected appointments are already invoiced"
      });
    }

    // Create invoice
    const { data: invoice, error: invError } = await supabase
      .from("invoices")
      .insert([{ tech_id, type: invoiceType, date, status, total_amount }])
      .select()
      .single();

    if (invError) throw invError;

    // Link appointments
    const links = appointment_ids.map(aid => ({
      invoice_id: invoice.id,
      appointment_id: aid
    }));

    const { error: linkError } = await supabase
      .from("invoice_appointments")
      .insert(links);

    if (linkError) throw linkError;

    // Mark customer invoiced if type is customer
    if (invoiceType === "customer") {
      await supabase
        .from("appointments")
        .update({ customer_invoiced: true })
        .in("id", appointment_ids);
    }

    res.status(201).json({ ...invoice, appointment_ids });
  } catch (err) {
    console.error("Error creating invoice:", err.message);
    res.status(500).json({ error: "Failed to create invoice" });
  }
};

const updateInvoice = async (req, res) => {
  try {
    const { tech_id, date, status, total_amount } = req.body;

    if (!tech_id || !date || !status || total_amount === undefined) {
      return res.status(400).json({
        error: "tech_id, date, status, and total_amount are required"
      });
    }

    const { data, error } = await supabase
      .from("invoices")
      .update({ tech_id, date, status, total_amount })
      .eq("id", req.params.id)
      .select()
      .single();

    if (error) return res.status(404).json({ error: "Invoice not found" });

    res.json(data);
  } catch (err) {
    console.error("Error updating invoice:", err.message);
    res.status(500).json({ error: "Failed to update invoice" });
  }
};

const toggleInvoiceStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!["Paid", "Unpaid"].includes(status)) {
      return res.status(400).json({ error: "Invalid status provided" });
    }

    // Update invoice status
    const { data: invoice, error: invError } = await supabase
      .from("invoices")
      .update({ status })
      .eq("id", id)
      .select()
      .single();

    if (invError) return res.status(404).json({ error: "Invoice not found" });

    // Get linked appointment IDs
    const { data: links } = await supabase
      .from("invoice_appointments")
      .select("appointment_id")
      .eq("invoice_id", id);

    const appointmentIds = links?.map(l => l.appointment_id) || [];

    // Update cut_status on appointments
    if (appointmentIds.length > 0) {
      await supabase
        .from("appointments")
        .update({ cut_status: status === "Paid" ? "Received" : "Pending" })
        .in("id", appointmentIds);
    }

    res.json({ message: `Invoice marked as ${status}`, invoice });
  } catch (err) {
    console.error("Error toggling invoice status:", err.message);
    res.status(500).json({ error: "Failed to update invoice status" });
  }
};

const deleteInvoice = async (req, res) => {
  try {
    const { id } = req.params;

    // Get invoice type and linked appointments
    const { data: invoice } = await supabase
      .from("invoices")
      .select("type")
      .eq("id", id)
      .single();

    const { data: links } = await supabase
      .from("invoice_appointments")
      .select("appointment_id")
      .eq("invoice_id", id);

    const appointmentIds = links?.map(l => l.appointment_id) || [];

    // Reverse appointment flags based on invoice type
    if (appointmentIds.length > 0) {
      if (invoice?.type === "tech_payout") {
        await supabase
          .from("appointments")
          .update({ cut_status: "Pending" })
          .in("id", appointmentIds);
      } else if (invoice?.type === "customer") {
        await supabase
          .from("appointments")
          .update({ customer_invoiced: false })
          .in("id", appointmentIds);
      }
    }

    // Delete invoice (cascade handles invoice_appointments)
    const { error } = await supabase
      .from("invoices")
      .delete()
      .eq("id", id);

    if (error) return res.status(404).json({ error: "Invoice not found" });

    res.json({ message: "Invoice deleted successfully" });
  } catch (err) {
    console.error("Error deleting invoice:", err.message);
    res.status(500).json({ error: "Failed to delete invoice" });
  }
};

const deleteInvoiceCascade = async (req, res) => {
  try {
    const { id } = req.params;

    // Get linked appointment IDs
    const { data: links } = await supabase
      .from("invoice_appointments")
      .select("appointment_id")
      .eq("invoice_id", id);

    const appointmentIds = links?.map(l => l.appointment_id) || [];

    // Delete invoice (cascade handles invoice_appointments)
    const { error: invError } = await supabase
      .from("invoices")
      .delete()
      .eq("id", id);

    if (invError) return res.status(404).json({ error: "Invoice not found" });

    // Delete appointments
    if (appointmentIds.length > 0) {
      await supabase
        .from("appointments")
        .delete()
        .in("id", appointmentIds);
    }

    res.json({ message: "Invoice and appointments deleted successfully" });
  } catch (err) {
    console.error("Error deleting invoice cascade:", err.message);
    res.status(500).json({ error: "Failed to delete invoice and appointments" });
  }
};

module.exports = {
  getInvoices,
  getInvoiceById,
  createInvoice,
  updateInvoice,
  toggleInvoiceStatus,
  markInvoicePaid: toggleInvoiceStatus,
  deleteInvoice,
  deleteInvoiceCascade
};