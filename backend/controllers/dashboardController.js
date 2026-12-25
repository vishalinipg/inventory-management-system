const db = require('../config/db');

// GET /api/dashboard
const getSummary = async (req, res) => {
  try {
    const [[{ total_products }]] = await db.query('SELECT COUNT(*) AS total_products FROM Product');
    const [[{ total_categories }]] = await db.query('SELECT COUNT(*) AS total_categories FROM Category');
    const [[{ total_suppliers }]] = await db.query('SELECT COUNT(*) AS total_suppliers FROM Supplier');
    const [[{ total_customers }]] = await db.query('SELECT COUNT(*) AS total_customers FROM Customer');
    const [[{ total_purchases }]] = await db.query('SELECT COUNT(*) AS total_purchases FROM Purchase');
    const [[{ total_sales }]] = await db.query('SELECT COUNT(*) AS total_sales FROM Sales');
    const [[{ total_purchase_amount }]] = await db.query(
      'SELECT COALESCE(SUM(pd.Quantity_Purchased * pd.Purchase_Price), 0) AS total_purchase_amount FROM Purchase_Details pd'
    );
    const [[{ total_sales_amount }]] = await db.query(
      'SELECT COALESCE(SUM(sd.Quantity_Sold * sd.Selling_Price), 0) AS total_sales_amount FROM Sales_Details sd'
    );
    const [[{ low_stock_count }]] = await db.query(
      'SELECT COUNT(*) AS low_stock_count FROM Product WHERE Quantity_In_Stock <= Reorder_Level'
    );

    // Monthly sales trend (last 6 active months)
    const [monthly_sales_desc] = await db.query(`
      SELECT DATE_FORMAT(s.Sales_Date, '%Y-%m') AS ym,
             DATE_FORMAT(s.Sales_Date, '%b %Y') AS month,
             COALESCE(SUM(sd.Quantity_Sold * sd.Selling_Price), 0) AS amount
      FROM Sales s
      LEFT JOIN Sales_Details sd ON s.Sales_ID = sd.Sales_ID
      GROUP BY ym, month
      ORDER BY ym DESC
      LIMIT 6
    `);
    const monthly_sales = monthly_sales_desc.reverse();

    // Monthly purchases trend (last 6 active months)
    const [monthly_purchases_desc] = await db.query(`
      SELECT DATE_FORMAT(p.Purchase_Date, '%Y-%m') AS ym,
             DATE_FORMAT(p.Purchase_Date, '%b %Y') AS month,
             COALESCE(SUM(pd.Quantity_Purchased * pd.Purchase_Price), 0) AS amount
      FROM Purchase p
      LEFT JOIN Purchase_Details pd ON p.Purchase_ID = pd.Purchase_ID
      GROUP BY ym, month
      ORDER BY ym DESC
      LIMIT 6
    `);
    const monthly_purchases = monthly_purchases_desc.reverse();

    // Top 5 selling products
    const [top_products] = await db.query(`
      SELECT p.Product_Name, SUM(sd.Quantity_Sold) AS total_sold
      FROM Sales_Details sd
      JOIN Product p ON sd.Product_ID = p.Product_ID
      GROUP BY sd.Product_ID, p.Product_Name
      ORDER BY total_sold DESC
      LIMIT 5
    `);

    // Low stock products
    const [low_stock_items] = await db.query(`
      SELECT p.Product_ID, p.Product_Name, p.Quantity_In_Stock, p.Reorder_Level, c.Category_Name
      FROM Product p
      LEFT JOIN Category c ON p.Category_ID = c.Category_ID
      WHERE p.Quantity_In_Stock <= p.Reorder_Level
      ORDER BY p.Quantity_In_Stock ASC
      LIMIT 10
    `);

    res.json({
      success: true,
      data: {
        stats: {
          total_products,
          total_categories,
          total_suppliers,
          total_customers,
          total_purchases,
          total_sales,
          total_purchase_amount: Number(total_purchase_amount),
          total_sales_amount: Number(total_sales_amount),
          low_stock_count,
          profit: Number(total_sales_amount) - Number(total_purchase_amount),
        },
        monthly_sales,
        monthly_purchases,
        top_products,
        low_stock_items,
      },
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ success: false, message: 'Error fetching dashboard data.', ...(process.env.NODE_ENV === 'development' ? { error: err.message } : {}) });
  }
};

module.exports = { getSummary };
