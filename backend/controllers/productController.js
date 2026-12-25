const db = require('../config/db');

const handleDbError = (err, res, action) => {
  if (err.code === 'ER_DUP_ENTRY') {
    if (err.message.includes('unique_product_name')) {
      return res.status(409).json({ success: false, message: 'A product with this name already exists.' });
    }
    return res.status(409).json({ success: false, message: 'Duplicate entry detected.' });
  }
  if (err.errno === 1644 || err.sqlState === '45000') {
    return res.status(400).json({ success: false, message: err.message });
  }
  return res.status(500).json({ success: false, message: `Error ${action} product.`, ...(process.env.NODE_ENV === 'development' ? { error: err.message } : {}) });
};


// GET /api/products
const getAll = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT p.*, c.Category_Name,
        CASE WHEN p.Quantity_In_Stock <= p.Reorder_Level THEN 1 ELSE 0 END AS Low_Stock
      FROM Product p
      LEFT JOIN Category c ON p.Category_ID = c.Category_ID
      ORDER BY p.Product_Name
    `);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching products.', ...(process.env.NODE_ENV === 'development' ? { error: err.message } : {}) });
  }
};

// GET /api/products/low-stock
const getLowStock = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT p.*, c.Category_Name
      FROM Product p
      LEFT JOIN Category c ON p.Category_ID = c.Category_ID
      WHERE p.Quantity_In_Stock <= p.Reorder_Level
      ORDER BY p.Quantity_In_Stock ASC
    `);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching low stock products.' });
  }
};

// GET /api/products/:id
const getById = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT p.*, c.Category_Name
      FROM Product p
      LEFT JOIN Category c ON p.Category_ID = c.Category_ID
      WHERE p.Product_ID = ?
    `, [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Product not found.' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching product.' });
  }
};

// POST /api/products
const create = async (req, res) => {
  const { Product_Name, Unit_Price, Quantity_In_Stock, Reorder_Level, Category_ID } = req.body;

  // Validations
  if (!Product_Name || Product_Name.trim() === '') return res.status(400).json({ success: false, message: 'Product name is required.' });
  if (Unit_Price === undefined || Unit_Price === '') return res.status(400).json({ success: false, message: 'Unit price is required.' });
  if (isNaN(Unit_Price) || Number(Unit_Price) < 0) return res.status(400).json({ success: false, message: 'Unit price must be a non-negative number.' });
  if (Quantity_In_Stock === undefined || Quantity_In_Stock === '') return res.status(400).json({ success: false, message: 'Quantity is required.' });
  if (isNaN(Quantity_In_Stock) || Number(Quantity_In_Stock) < 0 || !Number.isInteger(Number(Quantity_In_Stock))) return res.status(400).json({ success: false, message: 'Quantity must be a non-negative integer.' });
  if (Reorder_Level === undefined || Reorder_Level === '') return res.status(400).json({ success: false, message: 'Reorder level is required.' });
  if (isNaN(Reorder_Level) || Number(Reorder_Level) < 0 || !Number.isInteger(Number(Reorder_Level))) return res.status(400).json({ success: false, message: 'Reorder level must be a non-negative integer.' });

  try {
    const [result] = await db.query(
      'INSERT INTO Product (Product_Name, Unit_Price, Quantity_In_Stock, Reorder_Level, Category_ID) VALUES (?, ?, ?, ?, ?)',
      [Product_Name.trim(), Number(Unit_Price), Number(Quantity_In_Stock), Number(Reorder_Level), Category_ID || null]
    );
    res.status(201).json({ success: true, message: 'Product created successfully.', id: result.insertId });
  } catch (err) {
    handleDbError(err, res, 'creating');
  }
};

// PUT /api/products/:id
const update = async (req, res) => {
  const { Product_Name, Unit_Price, Quantity_In_Stock, Reorder_Level, Category_ID } = req.body;

  if (!Product_Name || Product_Name.trim() === '') return res.status(400).json({ success: false, message: 'Product name is required.' });
  if (Unit_Price === undefined || Unit_Price === '') return res.status(400).json({ success: false, message: 'Unit price is required.' });
  if (isNaN(Unit_Price) || Number(Unit_Price) < 0) return res.status(400).json({ success: false, message: 'Unit price must be a non-negative number.' });
  if (Quantity_In_Stock === undefined || Quantity_In_Stock === '') return res.status(400).json({ success: false, message: 'Quantity is required.' });
  if (isNaN(Quantity_In_Stock) || Number(Quantity_In_Stock) < 0 || !Number.isInteger(Number(Quantity_In_Stock))) return res.status(400).json({ success: false, message: 'Quantity must be a non-negative integer.' });
  if (Reorder_Level === undefined || Reorder_Level === '') return res.status(400).json({ success: false, message: 'Reorder level is required.' });
  if (isNaN(Reorder_Level) || Number(Reorder_Level) < 0 || !Number.isInteger(Number(Reorder_Level))) return res.status(400).json({ success: false, message: 'Reorder level must be a non-negative integer.' });

  try {
    const [result] = await db.query(
      'UPDATE Product SET Product_Name = ?, Unit_Price = ?, Quantity_In_Stock = ?, Reorder_Level = ?, Category_ID = ? WHERE Product_ID = ?',
      [Product_Name.trim(), Number(Unit_Price), Number(Quantity_In_Stock), Number(Reorder_Level), Category_ID || null, req.params.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Product not found.' });
    res.json({ success: true, message: 'Product updated successfully.' });
  } catch (err) {
    handleDbError(err, res, 'updating');
  }
};

// DELETE /api/products/:id
const remove = async (req, res) => {
  try {
    const [pdRows] = await db.query('SELECT Purchase_ID FROM Purchase_Details WHERE Product_ID = ?', [req.params.id]);
    const [sdRows] = await db.query('SELECT Sales_ID FROM Sales_Details WHERE Product_ID = ?', [req.params.id]);
    if (pdRows.length > 0 || sdRows.length > 0) {
      return res.status(400).json({ success: false, message: 'Cannot delete product with existing purchase/sales records.' });
    }
    const [result] = await db.query('DELETE FROM Product WHERE Product_ID = ?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Product not found.' });
    res.json({ success: true, message: 'Product deleted successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error deleting product.', ...(process.env.NODE_ENV === 'development' ? { error: err.message } : {}) });
  }
};

module.exports = { getAll, getById, create, update, remove, getLowStock };
