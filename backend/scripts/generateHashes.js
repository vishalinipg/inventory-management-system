/**
 * Run this script ONCE after installing backend dependencies.
 * It generates bcrypt hashes for sample users and prints
 * the SQL UPDATE statements to paste into MySQL.
 *
 * Usage:
 *   cd backend
 *   npm install
 *   node scripts/generateHashes.js
 */

const bcrypt = require('bcryptjs');

const users = [
  { username: 'admin',  password: 'admin123',  role: 'Admin' },
  { username: 'staff1', password: 'staff123',  role: 'Staff' },
  { username: 'staff2', password: 'staff123',  role: 'Staff' },
];

(async () => {
  console.log('\n========================================');
  console.log('  IMS — Password Hash Generator');
  console.log('========================================\n');
  console.log('Copy and run these SQL statements in MySQL:\n');
  console.log('USE ims;\n');

  for (const u of users) {
    const hash = await bcrypt.hash(u.password, 10);
    console.log(`-- ${u.username} (${u.role}) password: ${u.password}`);
    console.log(`UPDATE Users SET Passwords = '${hash}' WHERE Username = '${u.username}';\n`);
  }

  console.log('========================================');
  console.log('Done! Paste the above SQL into MySQL Workbench.');
  console.log('Login credentials:');
  users.forEach(u => console.log(`  ${u.username} / ${u.password} (${u.role})`));
  console.log('========================================\n');
})();
