const db = require('../config/db');

const validatePhone = (phone) => /^\d{10}$/.test(phone);

const handleDbError = (err, res, action) => {
  if (err.code === 'ER_DUP_ENTRY') {
    if (err.message.includes('unique_supplier_contact')) {
      return res.status(409).json({ success: false, message: 'This contact number is already registered to another supplier.' });
    }
    return res.status(409).json({ success: false, message: 'Duplicate entry detected.' });
  }
  if (err.errno === 1644 || err.sqlState === '45000') {
    return res.status(400).json({ success: false, message: err.message });
  }
  return res.status(500).json({ success: false, message: `Error ${action} supplier.`, ...(process.env.NODE_ENV === 'development' ? { error: err.message } : {}) });
};


// GET /api/suppliers
const getAll = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM Supplier ORDER BY Supplier_Name');
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching suppliers.', ...(process.env.NODE_ENV === 'development' ? { error: err.message } : {}) });
  }
};

// GET /api/suppliers/:id
const getById = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM Supplier WHERE Supplier_ID = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Supplier not found.' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching supplier.' });
  }
};

// POST /api/suppliers
const create = async (req, res) => {
  const { Supplier_Name, Contact_Number } = req.body;
  if (typeof Supplier_Name !== 'string' || Supplier_Name.trim() === '') return res.status(400).json({ success: false, message: 'Supplier name is required.' });
  if (!Contact_Number) return res.status(400).json({ success: false, message: 'Contact number is required.' });
  if (!validatePhone(Contact_Number)) return res.status(400).json({ success: false, message: 'Contact number must be exactly 10 digits.' });

  try {
    const [result] = await db.query(
      'INSERT INTO Supplier (Supplier_Name, Contact_Number) VALUES (?, ?)',
      [Supplier_Name.trim(), Contact_Number]
    );
    res.status(201).json({ success: true, message: 'Supplier created successfully.', id: result.insertId });
  } catch (err) {
    handleDbError(err, res, 'creating');
  }
};

// PUT /api/suppliers/:id
const update = async (req, res) => {
  const { Supplier_Name, Contact_Number } = req.body;
  if (typeof Supplier_Name !== 'string' || Supplier_Name.trim() === '') return res.status(400).json({ success: false, message: 'Supplier name is required.' });
  if (!Contact_Number) return res.status(400).json({ success: false, message: 'Contact number is required.' });
  if (!validatePhone(Contact_Number)) return res.status(400).json({ success: false, message: 'Contact number must be exactly 10 digits.' });

  try {
    const [result] = await db.query(
      'UPDATE Supplier SET Supplier_Name = ?, Contact_Number = ? WHERE Supplier_ID = ?',
      [Supplier_Name.trim(), Contact_Number, req.params.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Supplier not found.' });
    res.json({ success: true, message: 'Supplier updated successfully.' });
  } catch (err) {
    handleDbError(err, res, 'updating');
  }
};

// DELETE /api/suppliers/:id
const remove = async (req, res) => {
  try {
    const [purchases] = await db.query('SELECT Purchase_ID FROM Purchase WHERE Supplier_ID = ?', [req.params.id]);
    if (purchases.length > 0) return res.status(400).json({ success: false, message: 'Cannot delete supplier with existing purchase records.' });

    const [result] = await db.query('DELETE FROM Supplier WHERE Supplier_ID = ?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Supplier not found.' });
    res.json({ success: true, message: 'Supplier deleted successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error deleting supplier.', ...(process.env.NODE_ENV === 'development' ? { error: err.message } : {}) });
  }
};

module.exports = { getAll, getById, create, update, remove };
