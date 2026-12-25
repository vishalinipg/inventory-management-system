const db = require('../config/db');
const { isLockError } = require('../utils/transaction');
const {
  isValidNonNegativePrice,
  isValidCalendarDate,
  hasDuplicateProductIds,
} = require('../utils/validation');

// GET /api/purchases
const getAll = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT p.*, s.Supplier_Name, u.Username,
        COUNT(pd.Product_ID) AS Total_Items,
        SUM(pd.Quantity_Purchased * pd.Purchase_Price) AS Total_Amount
      FROM Purchase p
      LEFT JOIN Supplier s ON p.Supplier_ID = s.Supplier_ID
      LEFT JOIN Users u ON p.Users_ID = u.Users_ID
      LEFT JOIN Purchase_Details pd ON p.Purchase_ID = pd.Purchase_ID
      GROUP BY p.Purchase_ID
      ORDER BY p.Purchase_Date DESC
    `);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching purchases.', ...(process.env.NODE_ENV === 'development' ? { error: err.message } : {}) });
  }
};

// GET /api/purchases/:id
const getById = async (req, res) => {
  try {
    const [purchase] = await db.query(`
      SELECT p.*, s.Supplier_Name, u.Username
      FROM Purchase p
      LEFT JOIN Supplier s ON p.Supplier_ID = s.Supplier_ID
      LEFT JOIN Users u ON p.Users_ID = u.Users_ID
      WHERE p.Purchase_ID = ?
    `, [req.params.id]);

    if (purchase.length === 0) return res.status(404).json({ success: false, message: 'Purchase not found.' });

    const [details] = await db.query(`
      SELECT pd.*, pr.Product_Name
      FROM Purchase_Details pd
      LEFT JOIN Product pr ON pd.Product_ID = pr.Product_ID
      WHERE pd.Purchase_ID = ?
    `, [req.params.id]);

    res.json({ success: true, data: { ...purchase[0], details } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching purchase.', ...(process.env.NODE_ENV === 'development' ? { error: err.message } : {}) });
  }
};

const validatePurchasePayload = (body) => {
  const { Purchase_Date, Supplier_ID, items } = body;
  if (!Purchase_Date) return 'Purchase date is required.';
  if (!isValidCalendarDate(Purchase_Date)) return 'Invalid date. Use a real calendar date in YYYY-MM-DD format.';
  if (!Supplier_ID) return 'Supplier is required.';
  if (!items || !Array.isArray(items) || items.length === 0) return 'At least one item is required.';

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item.Product_ID) return `Item ${i + 1}: Product is required.`;
    if (!item.Quantity_Purchased || isNaN(item.Quantity_Purchased) || Number(item.Quantity_Purchased) <= 0 || !Number.isInteger(Number(item.Quantity_Purchased))) {
      return `Item ${i + 1}: Quantity must be a positive integer.`;
    }
    if (!isValidNonNegativePrice(item.Purchase_Price)) {
      return `Item ${i + 1}: Purchase price must be a non-negative number.`;
    }
  }

  if (hasDuplicateProductIds(items)) {
    return 'Duplicate products in purchase. Combine quantities instead.';
  }
  return null;
};

// POST /api/purchases
const create = async (req, res) => {
  const validationError = validatePurchasePayload(req.body);
  if (validationError) return res.status(400).json({ success: false, message: validationError });

  const { Purchase_Date, Supplier_ID, items } = req.body;
  const sortedItems = [...items].sort((a, b) => Number(a.Product_ID) - Number(b.Product_ID));

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // Lock product rows in consistent order to prevent deadlocks
    for (const item of sortedItems) {
      const [product] = await conn.query(
        'SELECT Product_ID FROM Product WHERE Product_ID = ? FOR UPDATE',
        [item.Product_ID]
      );
      if (product.length === 0) {
        await conn.rollback();
        return res.status(404).json({ success: false, message: `Product ID ${item.Product_ID} not found.` });
      }
    }

    const [purchaseResult] = await conn.query(
      'INSERT INTO Purchase (Purchase_Date, Supplier_ID, Users_ID) VALUES (?, ?, ?)',
      [Purchase_Date, Supplier_ID, req.user.id]
    );
    const purchaseId = purchaseResult.insertId;

    for (const item of sortedItems) {
      await conn.query(
        'INSERT INTO Purchase_Details (Purchase_ID, Product_ID, Quantity_Purchased, Purchase_Price) VALUES (?, ?, ?, ?)',
        [purchaseId, item.Product_ID, Number(item.Quantity_Purchased), Number(item.Purchase_Price)]
      );
      await conn.query(
        'UPDATE Product SET Quantity_In_Stock = Quantity_In_Stock + ? WHERE Product_ID = ?',
        [Number(item.Quantity_Purchased), item.Product_ID]
      );
    }

    await conn.commit();
    res.status(201).json({ success: true, message: 'Purchase created successfully. Stock updated.', id: purchaseId });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ success: false, message: 'Error creating purchase.', ...(process.env.NODE_ENV === 'development' ? { error: err.message } : {}) });
  } finally {
    conn.release();
  }
};

// DELETE /api/purchases/:id
const remove = async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [existing] = await conn.query('SELECT Purchase_ID FROM Purchase WHERE Purchase_ID = ? FOR UPDATE', [req.params.id]);
    if (existing.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Purchase not found.' });
    }

    const [details] = await conn.query(
      'SELECT * FROM Purchase_Details WHERE Purchase_ID = ? ORDER BY Product_ID ASC',
      [req.params.id]
    );

    // Lock affected products and reject if reversal would result in negative stock
    for (const item of details) {
      const [product] = await conn.query(
        'SELECT Product_Name, Quantity_In_Stock FROM Product WHERE Product_ID = ? FOR UPDATE',
        [item.Product_ID]
      );
      if (product.length === 0 || product[0].Quantity_In_Stock < item.Quantity_Purchased) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          message: `Cannot delete purchase: reversing ${item.Quantity_Purchased} unit(s) of "${product[0]?.Product_Name || item.Product_ID}" would result in negative stock (available: ${product[0]?.Quantity_In_Stock ?? 0}).`,
        });
      }
    }

    for (const item of details) {
      await conn.query(
        'UPDATE Product SET Quantity_In_Stock = Quantity_In_Stock - ? WHERE Product_ID = ?',
        [item.Quantity_Purchased, item.Product_ID]
      );
    }

    await conn.query('DELETE FROM Purchase WHERE Purchase_ID = ?', [req.params.id]);
    await conn.commit();
    res.json({ success: true, message: 'Purchase deleted and stock reversed.' });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ success: false, message: 'Error deleting purchase.', ...(process.env.NODE_ENV === 'development' ? { error: err.message } : {}) });
  } finally {
    conn.release();
  }
};

// PUT /api/purchases/:id  (Admin only)
const update = async (req, res) => {
  const { id } = req.params;
  const validationError = validatePurchasePayload(req.body);
  if (validationError) return res.status(400).json({ success: false, message: validationError });

  const { Purchase_Date, Supplier_ID, items, Version } = req.body;
  if (Version !== undefined && (!Number.isInteger(Number(Version)) || Number(Version) <= 0)) {
    return res.status(400).json({ success: false, message: 'Version must be a positive integer.' });
  }
  const sortedItems = [...items].sort((a, b) => Number(a.Product_ID) - Number(b.Product_ID));

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [existing] = await conn.query('SELECT Purchase_ID, Version FROM Purchase WHERE Purchase_ID = ? FOR UPDATE', [id]);
    if (existing.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Purchase not found.' });
    }
    if (Version !== undefined && Number(Version) !== Number(existing[0].Version)) {
      await conn.rollback();
      return res.status(409).json({
        success: false,
        message: 'This purchase was modified by another user. Please refresh and try again.',
      });
    }

    const [oldDetails] = await conn.query('SELECT * FROM Purchase_Details WHERE Purchase_ID = ?', [id]);
    const oldMap = new Map(oldDetails.map((d) => [Number(d.Product_ID), Number(d.Quantity_Purchased)]));
    const newMap = new Map(sortedItems.map((i) => [Number(i.Product_ID), Number(i.Quantity_Purchased)]));

    // Lock all involved products in consistent sorted order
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
      const nextStock = product[0].Quantity_In_Stock - (oldMap.get(pid) || 0) + (newMap.get(pid) || 0);
      if (nextStock < 0) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          message: `Cannot update purchase: "${product[0].Product_Name}" stock would become negative (${nextStock}).`,
        });
      }
    }

    // Apply single net delta per product so CHECK (Quantity_In_Stock >= 0) never trips mid-transaction
    for (const pid of allProductIds) {
      const delta = (newMap.get(pid) || 0) - (oldMap.get(pid) || 0);
      if (delta !== 0) {
        await conn.query(
          'UPDATE Product SET Quantity_In_Stock = Quantity_In_Stock + ? WHERE Product_ID = ?',
          [delta, pid]
        );
      }
    }

    await conn.query('DELETE FROM Purchase_Details WHERE Purchase_ID = ?', [id]);
    await conn.query(
      'UPDATE Purchase SET Purchase_Date = ?, Supplier_ID = ?, Version = Version + 1 WHERE Purchase_ID = ?',
      [Purchase_Date, Supplier_ID, id]
    );

    for (const item of sortedItems) {
      await conn.query(
        'INSERT INTO Purchase_Details (Purchase_ID, Product_ID, Quantity_Purchased, Purchase_Price) VALUES (?, ?, ?, ?)',
        [id, item.Product_ID, Number(item.Quantity_Purchased), Number(item.Purchase_Price)]
      );
    }

    await conn.commit();
    res.json({
      success: true,
      message: 'Purchase updated successfully. Stock adjusted.',
      version: Number(existing[0].Version) + 1,
    });
  } catch (err) {
    await conn.rollback();
    console.error('Update purchase error:', err);
    if (isLockError(err)) {
      return res.status(409).json({ success: false, message: 'Concurrent update conflict. Please retry.' });
    }
    res.status(500).json({ success: false, message: 'Error updating purchase.', ...(process.env.NODE_ENV === 'development' ? { error: err.message } : {}) });
  } finally {
    conn.release();
  }
};

module.exports = { getAll, getById, create, remove, update };
