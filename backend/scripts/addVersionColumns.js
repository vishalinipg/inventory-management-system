/**
 * Idempotent migration to add optimistic concurrency `Version` column
 * to Purchase and Sales tables without modifying existing records.
 * Usage: cd backend && node scripts/addVersionColumns.js
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const db = require('../config/db');

const ensureVersionColumn = async (tableName) => {
  const dbName = process.env.DB_NAME || 'ims';
  const [cols] = await db.query(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = 'Version'`,
    [dbName, tableName]
  );

  if (cols.length > 0) {
    console.log(`Skipped ${tableName}: Version column already exists.`);
    return;
  }

  await db.query(
    `ALTER TABLE \`${tableName}\` ADD COLUMN Version INT NOT NULL DEFAULT 1`
  );
  console.log(`Updated ${tableName}: added Version INT NOT NULL DEFAULT 1.`);
};

(async () => {
  try {
    await ensureVersionColumn('Purchase');
    await ensureVersionColumn('Sales');
    console.log('Migration complete.');
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err.message);
    process.exit(1);
  } finally {
    await db.end().catch(() => {});
  }
})();
