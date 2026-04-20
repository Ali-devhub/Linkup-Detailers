const { createClient } = require('@supabase/supabase-js')
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)

const getSettlements = async (req, res) => {
  const { data, error } = await supabase.from('settlements').select('*').order('date', { ascending: false })
  if (error) return res.status(500).json({ error: error.message })
  res.json(data)
}

const createSettlement = async (req, res) => {
  const { invoice_id, date, amount, category, notes, city } = req.body
  const { data, error } = await supabase.from('settlements').insert([{ invoice_id, date, amount, category, notes, city }]).select().single()
  if (error) return res.status(500).json({ error: error.message })
  res.json(data)
}

const deleteSettlement = async (req, res) => {
  const { id } = req.params
  const { error } = await supabase.from('settlements').delete().eq('id', id)
  if (error) return res.status(500).json({ error: error.message })
  res.json({ success: true })
}

module.exports = { getSettlements, createSettlement, deleteSettlement }