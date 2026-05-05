/**
 * run:  node utils/resetAdmin.js
 * Resets (or creates) the admin account with a fresh bcrypt hash.
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const db     = require('../config/db');

async function reset() {
  const email    = 'admin@examflow.com';
  const password = 'admin123';
  const name     = 'Super Admin';

  const hash = await bcrypt.hash(password, 10);

  // Upsert — works whether row exists or not
  await db.query(
    `INSERT INTO admins (id, name, email, password_hash)
     VALUES (1, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       name          = VALUES(name),
       password_hash = VALUES(password_hash)`,
    [name, email, hash]
  );

  console.log('✅  Admin credentials reset:');
  console.log(`    Email   : ${email}`);
  console.log(`    Password: ${password}`);
  process.exit(0);
}

reset().catch(err => { console.error('❌  Error:', err.message); process.exit(1); });
