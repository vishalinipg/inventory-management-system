const db = require('../config/db');
const { isLockError } = require('../utils/transaction');
const {
  isValidNonNegativePrice,
  isValidCalendarDate,
  hasDuplicateProductIds,
} = require('../utils/validation');

// GET /api/sales
const getAll = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT s.*, c.Customer_Name, u.Username,
        COUNT(sd.Product_ID) AS Total_Items,
        SUM(sd.Quantity_Sold * sd.Selling_Price) AS Total_Amount
      FROM Sales s
      LEFT JOIN Customer c ON s.Customer_ID = c.Customer_ID
      LEFT JOIN Users u ON s.Users_ID = u.Users_ID
      LEFT JOIN Sales_Details sd ON s.Sales_ID = sd.Sales_ID
      GROUP BY s.Sales_ID
      ORDER BY s.Sales_Date DESC
    `);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching sales.', ...(process.env.NODE_ENV === 'development' ? { error: err.message } : {}) });
  }
};

// GET /api/sales/:id
const getById = async (req, res) => {
  try {
    const [sale] = await db.query(`
      SELECT s.*, c.Customer_Name, u.Username
      FROM Sales s
      LEFT JOIN Customer c ON s.Customer_ID = c.Customer_ID
      LEFT JOIN Users u ON s.Users_ID = u.Users_ID
      WHERE s.Sales_ID = ?
    `, [req.params.id]);

    if (sale.length === 0) return res.status(404).json({ success: false, message: 'Sale not found.' });

    const [details] = await db.query(`
      SELECT sd.*, p.Product_Name, p.Quantity_In_Stock
      FROM Sales_Details sd
      LEFT JOIN Product p ON sd.Product_ID = p.Product_ID
      WHERE sd.Sales_ID = ?
    `, [req.params.id]);

    res.json({ success: true, data: { ...sale[0], details } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching sale.', ...(process.env.NODE_ENV === 'development' ? { error: err.message } : {}) });
  }
};

const validateSalePayload = (body) => {
  const { Sales_Date, Customer_ID, items } = body;
  if (!Sales_Date) return 'Sales date is required.';
  if (!isValidCalendarDate(Sales_Date)) return 'Invalid date. Use a real calendar date in YYYY-MM-DD format.';
  if (!Customer_ID) return 'Customer is required.';
  if (!items || !Array.isArray(items) || items.length === 0) return 'At least one item is required.';

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item.Product_ID) return `Item ${i + 1}: Product is required.`;
    if (!item.Quantity_Sold || isNaN(item.Quantity_Sold) || Number(item.Quantity_Sold) <= 0 || !Number.isInteger(Number(item.Quantity_Sold))) {
      return `Item ${i + 1}: Quantity must be a positive integer.`;
    }
    if (!isValidNonNegativePrice(item.Selling_Price)) {
      return `Item ${i + 1}: Selling price must be a non-negative number.`;
    }
  }

  if (hasDuplicateProductIds(items)) {
    return 'Duplicate products in sale. Combine quantities instead.';
  }
  return null;
};

// POST /api/sales
const create = async (req, res) => {
  const validationError = validateSalePayload(req.body);
  if (validationError) return res.status(400).json({ success: false, message: validationError });

  const { Sales_Date, Customer_ID, items } = req.body;
  const sortedItems = [...items].sort((a, b) => Number(a.Product_ID) - Number(b.Product_ID));

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // Lock product rows in consistent sorted order to prevent deadlocks
    for (const item of sortedItems) {
      const [product] = await conn.query(
        'SELECT Product_Name, Quantity_In_Stock FROM Product WHERE Product_ID = ? FOR UPDATE',
        [item.Product_ID]
      );
      if (product.length === 0) {
        await conn.rollback();
        return res.status(404).json({ success: false, message: `Product ID ${item.Product_ID} not found.` });
      }
      if (product[0].Quantity_In_Stock < Number(item.Quantity_Sold)) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for "${product[0].Product_Name}". Available: ${product[0].Quantity_In_Stock}, Requested: ${item.Quantity_Sold}`,
        });
      }
    }

    const [salesResult] = await conn.query(
      'INSERT INTO Sales (Sales_Date, Customer_ID, Users_ID) VALUES (?, ?, ?)',
      [Sales_Date, Customer_ID, req.user.id]
    );
    const salesId = salesResult.insertId;

    for (const item of sortedItems) {
      await conn.query(
        'INSERT INTO Sales_Details (Sales_ID, Product_ID, Quantity_Sold, Selling_Price) VALUES (?, ?, ?, ?)',
        [salesId, item.Product_ID, Number(item.Quantity_Sold), Number(item.Selling_Price)]
      );
      await conn.query(
        'UPDATE Product SET Quantity_In_Stock = Quantity_In_Stock - ? WHERE Product_ID = ?',
        [Number(item.Quantity_Sold), item.Product_ID]
      );
    }

    await conn.commit();
    res.status(201).json({ success: true, message: 'Sale created successfully. Stock updated.', id: salesId });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ success: false, message: 'Error creating sale.', ...(process.env.NODE_ENV === 'development' ? { error: err.message } : {}) });
  } finally {
    conn.release();
  }
};

// DELETE /api/sales/:id
const remove = async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [existing] = await conn.query('SELECT Sales_ID FROM Sales WHERE Sales_ID = ? FOR UPDATE', [req.params.id]);
    if (existing.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Sale not found.' });
    }

    const [details] = await conn.query(
      'SELECT * FROM Sales_Details WHERE Sales_ID = ? ORDER BY Product_ID ASC',
      [req.params.id]
    );

    // Lock affected product rows before restoring stock
    for (const item of details) {
      await conn.query('SELECT Product_ID FROM Product WHERE Product_ID = ? FOR UPDATE', [item.Product_ID]);
    }

    for (const item of details) {
      await conn.query(
        'UPDATE Product SET Quantity_In_Stock = Quantity_In_Stock + ? WHERE Product_ID = ?',
        [item.Quantity_Sold, item.Product_ID]
      );
    }

    await conn.query('DELETE FROM Sales WHERE Sales_ID = ?', [req.params.id]);
    await conn.commit();
    res.json({ success: true, message: 'Sale deleted and stock restored.' });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ success: false, message: 'Error deleting sale.', ...(process.env.NODE_ENV === 'development' ? { error: err.message } : {}) });
  } finally {
    conn.release();
  }
};

// PUT /api/sales/:id  (Admin only)
const update = async (req, res) => {
  const { id } = req.params;
  const validationError = validateSalePayload(req.body);
  if (validationError) return res.status(400).json({ success: false, message: validationError });

  const { Sales_Date, Customer_ID, items, Version } = req.body;
  if (Version !== undefined && (!Number.isInteger(Number(Version)) || Number(Version) <= 0)) {
    return res.status(400).json({ success: false, message: 'Version must be a positive integer.' });
  }
  const sortedItems = [...items].sort((a, b) => Number(a.Product_ID) - Number(b.Product_ID));

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [existing] = await conn.query('SELECT Sales_ID, Version FROM Sales WHERE Sales_ID = ? FOR UPDATE', [id]);
    if (existing.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Sale not found.' });
    }
    if (Version !== undefined && Number(Version) !== Number(existing[0].Version)) {
      await conn.rollback();
      return res.status(409).json({
        success: false,
        message: 'This sale was modified by another user. Please refresh and try again.',
      });
    }

    const [oldDetails] = await conn.query('SELECT * FROM Sales_Details WHERE Sales_ID = ?', [id]);
    const oldMap = new Map(oldDetails.map((d) => [Number(d.Product_ID), Number(d.Quantity_Sold)]));
    const newMap = new Map(sortedItems.map((i) => [Number(i.Product_ID), Number(i.Quantity_Sold)]));

    // Lock all involved products in consistent sorted order before restoring or checking stock
    const allProductIds = Array.from(new Set([...oldMap.keys(), ...newMap.keys()])).sort((a, b) => a - b);
    for (const pid of allProductIds) {
      const [product] = await conn.query(
        'SELECT Product_Name, Quantity_In_Stock FROM Product WHERE Product_ID = ? FOR UPDATE',
        [pid]
      );
      if (product.length === 0) {
        await conn.rollback();
        return res.status(404).json({ success: false, message: `Product ID ${pid} not found.` });
      }
      const restoredStock = product[0].Quantity_In_Stock + (oldMap.get(pid) || 0);
      const requestedQty = newMap.get(pid) || 0;
      if (requestedQty > restoredStock) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for "${product[0].Product_Name}". Available: ${restoredStock}, Requested: ${requestedQty}`,
        });
      }
    }

    // Apply single net delta per product
    for (const pid of allProductIds) {
      const delta = (oldMap.get(pid) || 0) - (newMap.get(pid) || 0);
      if (delta !== 0) {
        await conn.query(
          'UPDATE Product SET Quantity_In_Stock = Quantity_In_Stock + ? WHERE Product_ID = ?',
          [delta, pid]
        );
      }
    }

    await conn.query('DELETE FROM Sales_Details WHERE Sales_ID = ?', [id]);
    await conn.query(
      'UPDATE Sales SET Sales_Date = ?, Customer_ID = ?, Version = Version + 1 WHERE Sales_ID = ?',
      [Sales_Date, Customer_ID, id]
    );

    for (const item of sortedItems) {
      await conn.query(
        'INSERT INTO Sales_Details (Sales_ID, Product_ID, Quantity_Sold, Selling_Price) VALUES (?, ?, ?, ?)',
        [id, item.Product_ID, Number(item.Quantity_Sold), Number(item.Selling_Price)]
      );
    }

    await conn.commit();
    res.json({
      success: true,
      message: 'Sale updated successfully. Stock adjusted.',
      version: Number(existing[0].Version) + 1,
    });
  } catch (err) {
    await conn.rollback();
    console.error('Update sale error:', err);
    if (isLockError(err)) {
      return res.status(409).json({ success: false, message: 'Concurrent update conflict. Please retry.' });
    }
    res.status(500).json({ success: false, message: 'Error updating sale.', ...(process.env.NODE_ENV === 'development' ? { error: err.message } : {}) });
  } finally {
    conn.release();
  }
};

module.exports = { getAll, getById, create, remove, update };
