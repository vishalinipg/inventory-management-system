const db = require('../config/db');

const validatePhone = (phone) => /^\d{10}$/.test(phone);

// Maps MySQL constraint/trigger errors to user-friendly messages
const handleDbError = (err, res, action) => {
  if (err.code === 'ER_DUP_ENTRY') {
    if (err.message.includes('unique_customer_contact')) {
      return res.status(409).json({ success: false, message: 'This contact number is already registered to another customer.' });
    }
    return res.status(409).json({ success: false, message: 'Duplicate entry detected.' });
  }
  if (err.errno === 1644 || err.sqlState === '45000') {
    return res.status(400).json({ success: false, message: err.message });
  }
  return res.status(500).json({ success: false, message: `Error ${action} customer.`, ...(process.env.NODE_ENV === 'development' ? { error: err.message } : {}) });
};


// GET /api/customers
const getAll = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM Customer ORDER BY Customer_Name');
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching customers.', ...(process.env.NODE_ENV === 'development' ? { error: err.message } : {}) });
  }
};

// GET /api/customers/:id
const getById = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM Customer WHERE Customer_ID = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Customer not found.' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching customer.' });
  }
};

// POST /api/customers
const create = async (req, res) => {
  const { Customer_Name, Contact_Number } = req.body;
  if (typeof Customer_Name !== 'string' || Customer_Name.trim() === '') return res.status(400).json({ success: false, message: 'Customer name is required.' });
  if (!Contact_Number) return res.status(400).json({ success: false, message: 'Contact number is required.' });
  if (!validatePhone(Contact_Number)) return res.status(400).json({ success: false, message: 'Contact number must be exactly 10 digits.' });

  try {
    const [result] = await db.query(
      'INSERT INTO Customer (Customer_Name, Contact_Number) VALUES (?, ?)',
      [Customer_Name.trim(), Contact_Number]
    );
    res.status(201).json({ success: true, message: 'Customer created successfully.', id: result.insertId });
  } catch (err) {
    handleDbError(err, res, 'creating');
  }
};

// PUT /api/customers/:id
const update = async (req, res) => {
  const { Customer_Name, Contact_Number } = req.body;
  if (typeof Customer_Name !== 'string' || Customer_Name.trim() === '') return res.status(400).json({ success: false, message: 'Customer name is required.' });
  if (!Contact_Number) return res.status(400).json({ success: false, message: 'Contact number is required.' });
  if (!validatePhone(Contact_Number)) return res.status(400).json({ success: false, message: 'Contact number must be exactly 10 digits.' });

  try {
    const [result] = await db.query(
      'UPDATE Customer SET Customer_Name = ?, Contact_Number = ? WHERE Customer_ID = ?',
      [Customer_Name.trim(), Contact_Number, req.params.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Customer not found.' });
    res.json({ success: true, message: 'Customer updated successfully.' });
  } catch (err) {
    handleDbError(err, res, 'updating');
  }
};

// DELETE /api/customers/:id
const remove = async (req, res) => {
  try {
    const [sales] = await db.query('SELECT Sales_ID FROM Sales WHERE Customer_ID = ?', [req.params.id]);
    if (sales.length > 0) return res.status(400).json({ success: false, message: 'Cannot delete customer with existing sales records.' });

    const [result] = await db.query('DELETE FROM Customer WHERE Customer_ID = ?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Customer not found.' });
    res.json({ success: true, message: 'Customer deleted successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error deleting customer.', ...(process.env.NODE_ENV === 'development' ? { error: err.message } : {}) });
  }
};

module.exports = { getAll, getById, create, update, remove };
