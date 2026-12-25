/**
 * Migration: Add UNIQUE constraints and triggers
 * Run once: node migrate_constraints.js
 */
const mysql = require('mysql2/promise');
require('dotenv').config();

const config = {
  host:     process.env.DB_HOST     || 'localhost',
  user:     process.env.DB_USER     || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME     || 'ims',
  multipleStatements: true,
};

async function run() {
  const conn = await mysql.createConnection(config);
  console.log('✅ Connected to DB');

  const steps = [
    // ── UNIQUE constraints ───────────────────────────────────
    {
      name: 'UNIQUE Contact_Number on Customer',
      sql: `ALTER TABLE Customer ADD CONSTRAINT unique_customer_contact UNIQUE (Contact_Number)`,
    },
    {
      name: 'UNIQUE Contact_Number on Supplier',
      sql: `ALTER TABLE Supplier ADD CONSTRAINT unique_supplier_contact UNIQUE (Contact_Number)`,
    },
    {
      name: 'UNIQUE Product_Name on Product',
      sql: `ALTER TABLE Product ADD CONSTRAINT unique_product_name UNIQUE (Product_Name)`,
    },

    // ── Triggers ─────────────────────────────────────────────
    {
      name: 'Drop validate_customer_contact if exists',
      sql: `DROP TRIGGER IF EXISTS validate_customer_contact`,
    },
    {
      name: 'Trigger: validate_customer_contact (INSERT)',
      sql: `
        CREATE TRIGGER validate_customer_contact
        BEFORE INSERT ON Customer
        FOR EACH ROW
        BEGIN
          IF NEW.Contact_Number NOT REGEXP '^[0-9]{10}$' THEN
            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Invalid contact number: must be exactly 10 digits.';
          END IF;
        END
      `,
    },
    {
      name: 'Drop validate_customer_contact_update if exists',
      sql: `DROP TRIGGER IF EXISTS validate_customer_contact_update`,
    },
    {
      name: 'Trigger: validate_customer_contact (UPDATE)',
      sql: `
        CREATE TRIGGER validate_customer_contact_update
        BEFORE UPDATE ON Customer
        FOR EACH ROW
        BEGIN
          IF NEW.Contact_Number NOT REGEXP '^[0-9]{10}$' THEN
            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Invalid contact number: must be exactly 10 digits.';
          END IF;
        END
      `,
    },
    {
      name: 'Drop check_stock_before_sale if exists',
      sql: `DROP TRIGGER IF EXISTS check_stock_before_sale`,
    },
    {
      name: 'Trigger: check_stock_before_sale',
      sql: `
        CREATE TRIGGER check_stock_before_sale
        BEFORE INSERT ON Sales_Details
        FOR EACH ROW
        BEGIN
          DECLARE current_stock INT DEFAULT 0;
          SELECT Quantity_In_Stock INTO current_stock
          FROM Product WHERE Product_ID = NEW.Product_ID;
          IF current_stock IS NULL OR current_stock < NEW.Quantity_Sold THEN
            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Insufficient or invalid stock for this product.';
          END IF;
        END
      `,
    },
  ];

  for (const step of steps) {
    try {
      await conn.query(step.sql);
      console.log(`  ✅ ${step.name}`);
    } catch (err) {
      // 1061 = duplicate key name (constraint already exists) — safe to skip
      // 1826 = duplicate constraint name
      if ([1061, 1826].includes(err.errno)) {
        console.log(`  ⏭  ${step.name} — already exists, skipped`);
      } else {
        console.error(`  ❌ ${step.name}: ${err.message}`);
      }
    }
  }

  await conn.end();
  console.log('\n🎉 Migration complete!');
}

run().catch(err => { console.error('Fatal:', err.message); process.exit(1); });
