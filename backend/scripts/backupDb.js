/**
 * Cross-platform MySQL backup script for IMS.
 * Requires `mysqldump` on PATH and valid backend/.env credentials.
 * Usage: cd backend && node scripts/backupDb.js
 */
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const backupDir = path.join(__dirname, '..', '..', 'database', 'backups');
fs.mkdirSync(backupDir, { recursive: true });

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const dbName = process.env.DB_NAME || 'ims';
const outFile = path.join(backupDir, `${dbName}_${stamp}.sql`);

const args = [
  '-h', process.env.DB_HOST || 'localhost',
  '-u', process.env.DB_USER || 'root',
  '--single-transaction',
  '--routines',
  '--triggers',
  dbName,
];

// Pass password via MYSQL_PWD env var instead of CLI args
const env = { ...process.env, MYSQL_PWD: process.env.DB_PASSWORD || '' };
const outStream = fs.createWriteStream(outFile);
const proc = spawn('mysqldump', args, { env, stdio: ['ignore', 'pipe', 'pipe'] });

let stderr = '';
proc.stdout.pipe(outStream);
proc.stderr.on('data', (d) => { stderr += d.toString(); });

proc.on('error', (err) => {
  console.error('Failed to start mysqldump:', err.message);
  process.exit(1);
});

proc.on('close', (code) => {
  outStream.end();
  if (code !== 0) {
    fs.unlink(outFile, () => {});
    console.error('Backup failed:', stderr.trim() || `exit code ${code}`);
    process.exit(code || 1);
  }
  console.log(`Backup created: ${outFile}`);
});
