require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

(async () => {
  const [, , email, password, ...nameParts] = process.argv;
  const name = nameParts.join(' ') || 'Admin';
  if (!email || !password || password.length < 12) {
    console.error('Usage: node scripts/create_admin.js <email> <password-at-least-12-chars> [name]');
    process.exitCode = 1;
    return;
  }
  const required = ['DB_HOST', 'DB_USER', 'DB_PASS', 'DB_NAME'];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length) throw new Error(`Missing environment variables: ${missing.join(', ')}`);
  const pool = mysql.createPool({ host: process.env.DB_HOST, user: process.env.DB_USER,
    password: process.env.DB_PASS, database: process.env.DB_NAME, connectionLimit: 2 });
  try {
    const [existing] = await pool.execute('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length) throw new Error('An account with this email already exists.');
    const hash = await bcrypt.hash(password, 12);
    const [result] = await pool.execute(
      'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
      [name, email, hash, 'admin']
    );
    console.log(`Admin account created (user id ${result.insertId}).`);
  } finally { await pool.end(); }
})().catch((error) => { console.error('Admin creation failed:', error.message); process.exitCode = 1; });
