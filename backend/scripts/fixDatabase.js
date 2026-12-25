/**
 * IMS Database Fix Script
 * - Fixes bcrypt password hashes for all sample users
 * - Disables only_full_group_by SQL mode
 * Run: node scripts/fixDatabase.js
 */

const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');
require('dotenv').config();

const users = [
  { username: 'admin',  password: 'admin123' },
  { username: 'staff1', password: 'staff123' },
  { username: 'staff2', password: 'staff123' },
];

(async () => {
  let conn;
  try {
    conn = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'ims',
    });

    console.log('✅ Connected to MySQL database');

    // Fix only_full_group_by SQL mode globally
    try {
      await conn.execute(`SET GLOBAL sql_mode=(SELECT REPLACE(@@sql_mode,'ONLY_FULL_GROUP_BY',''))`);
      console.log('✅ Disabled ONLY_FULL_GROUP_BY SQL mode globally');
    } catch (e) {
      console.warn('⚠️  Could not set global SQL mode (may need SUPER privilege). Trying session mode...');
    }

    // Fix session mode as fallback
    await conn.execute(`SET SESSION sql_mode=(SELECT REPLACE(@@sql_mode,'ONLY_FULL_GROUP_BY',''))`);
    console.log('✅ Disabled ONLY_FULL_GROUP_BY for this session');

    // Update password hashes
    for (const u of users) {
      const hash = await bcrypt.hash(u.password, 10);
      const [result] = await conn.execute(
        'UPDATE Users SET Passwords = ? WHERE Username = ?',
        [hash, u.username]
      );
      if (result.affectedRows > 0) {
        console.log(`✅ Updated password for user: ${u.username} (password: ${u.password})`);
      } else {
        console.log(`⚠️  User not found: ${u.username} - skipping`);
      }
    }

    // Verify users exist
    const [rows] = await conn.execute('SELECT Users_ID, Username, Roles FROM Users');
    console.log('\n📋 Users in database:');
    rows.forEach(r => console.log(`   - ${r.Username} (${r.Roles})`));

    console.log('\n🎉 Database fix complete!');
    console.log('Login credentials:');
    users.forEach(u => console.log(`   ${u.username} / ${u.password}`));

  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  } finally {
    if (conn) await conn.end();
  }
})();
