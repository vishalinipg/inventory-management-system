const db = require('../config/db');

// GET /api/categories
const getAll = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM Category ORDER BY Category_Name');
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching categories.', ...(process.env.NODE_ENV === 'development' ? { error: err.message } : {}) });
  }
};

// GET /api/categories/:id
const getById = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM Category WHERE Category_ID = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Category not found.' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching category.', ...(process.env.NODE_ENV === 'development' ? { error: err.message } : {}) });
  }
};

// POST /api/categories
const create = async (req, res) => {
  const { Category_Name } = req.body;
  if (typeof Category_Name !== 'string' || Category_Name.trim() === '') {
    return res.status(400).json({ success: false, message: 'Category name is required.' });
  }
  if (!/^[a-zA-Z0-9 &\-]+$/.test(Category_Name.trim())) {
    return res.status(400).json({ success: false, message: 'Category name contains invalid characters.' });
  }
  try {
    const [existing] = await db.query('SELECT Category_ID FROM Category WHERE Category_Name = ?', [Category_Name.trim()]);
    if (existing.length > 0) return res.status(409).json({ success: false, message: 'Category already exists.' });

    const [result] = await db.query('INSERT INTO Category (Category_Name) VALUES (?)', [Category_Name.trim()]);
    res.status(201).json({ success: true, message: 'Category created successfully.', id: result.insertId });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error creating category.', ...(process.env.NODE_ENV === 'development' ? { error: err.message } : {}) });
  }
};

// PUT /api/categories/:id
const update = async (req, res) => {
  const { Category_Name } = req.body;
  if (typeof Category_Name !== 'string' || Category_Name.trim() === '') {
    return res.status(400).json({ success: false, message: 'Category name is required.' });
  }
  if (!/^[a-zA-Z0-9 &\-]+$/.test(Category_Name.trim())) {
    return res.status(400).json({ success: false, message: 'Category name contains invalid characters.' });
  }
  try {
    const [result] = await db.query(
      'UPDATE Category SET Category_Name = ? WHERE Category_ID = ?',
      [Category_Name.trim(), req.params.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Category not found.' });
    res.json({ success: true, message: 'Category updated successfully.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Category name already exists.' });
    res.status(500).json({ success: false, message: 'Error updating category.', ...(process.env.NODE_ENV === 'development' ? { error: err.message } : {}) });
  }
};

// DELETE /api/categories/:id
const remove = async (req, res) => {
  try {
    const [products] = await db.query('SELECT Product_ID FROM Product WHERE Category_ID = ?', [req.params.id]);
    if (products.length > 0) {
      return res.status(400).json({ success: false, message: 'Cannot delete category with associated products.' });
    }
    const [result] = await db.query('DELETE FROM Category WHERE Category_ID = ?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Category not found.' });
    res.json({ success: true, message: 'Category deleted successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error deleting category.', ...(process.env.NODE_ENV === 'development' ? { error: err.message } : {}) });
  }
};

module.exports = { getAll, getById, create, update, remove };
