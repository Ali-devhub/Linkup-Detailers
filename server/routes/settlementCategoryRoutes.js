const supabase = require('../config/db')

// GET all categories
const getCategories = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('settlement_categories')
      .select('*')
      .order('name')
    if (error) throw error
    res.json(data)
  } catch (err) {
    console.error('getCategories error:', err)
    res.status(500).json({ error: 'Failed to fetch categories' })
  }
}

// POST create category
const createCategory = async (req, res) => {
  const { name } = req.body
  if (!name?.trim()) return res.status(400).json({ error: 'Name is required' })
  try {
    const { data, error } = await supabase
      .from('settlement_categories')
      .insert({ name: name.trim() })
      .select()
      .single()
    if (error) throw error
    res.status(201).json(data)
  } catch (err) {
    if (err.code === '23505') return res.status(400).json({ error: 'Category already exists' })
    console.error('createCategory error:', err)
    res.status(500).json({ error: 'Failed to create category' })
  }
}

// DELETE category
const deleteCategory = async (req, res) => {
  const { id } = req.params
  try {
    const { error } = await supabase
      .from('settlement_categories')
      .delete()
      .eq('id', id)
    if (error) throw error
    res.json({ success: true })
  } catch (err) {
    console.error('deleteCategory error:', err)
    res.status(500).json({ error: 'Failed to delete category' })
  }
}

module.exports = { getCategories, createCategory, deleteCategory }