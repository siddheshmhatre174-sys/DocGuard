const db = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const logger = require('../utils/logger');
const { writeSecurityLog } = require('../middleware/securityMiddleware');
require('dotenv').config();

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be configured with at least 32 characters.');
}
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';

exports.register = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password required' });
    if (String(password).length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email))) return res.status(400).json({ error: 'A valid email address is required' });
    const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length) return res.status(409).json({ error: 'Email already registered' });
    const hashed = await bcrypt.hash(password, 12);
    // Public registration must never allow a client to self-assign privileged roles.
    const userRole = 'user';
    const [result] = await db.query('INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)', [name, email, hashed, userRole]);
    res.json({ message: 'Registration successful', userId: result.insertId });
  } catch (err) {
    console.error('Register error', err);
    res.status(500).json({ error: 'Registration failed' });
  }
};

exports.createUserByAdmin = async (req, res) => {
  try {
    const { name, email, password, role = 'user' } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password required' });
    if (String(password).length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email))) return res.status(400).json({ error: 'A valid email address is required' });
    if (!['user', 'admin', 'owner'].includes(role)) return res.status(400).json({ error: 'Invalid role' });
    const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length) return res.status(409).json({ error: 'Email already registered' });
    const hashed = await bcrypt.hash(password, 12);
    const [result] = await db.query('INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)', [name, email, hashed, role]);
    return res.status(201).json({ message: 'User created successfully', userId: result.insertId, role });
  } catch (err) {
    console.error('Admin create user error:', err.message);
    return res.status(500).json({ error: 'User creation failed' });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
    const [rows] = await db.query('SELECT id, name, email, password, role FROM users WHERE email = ?', [email]);
    if (!rows.length) {
      // Log failed login attempt for nonexistent user
      await writeSecurityLog({ email: email || 'unknown', action: 'login', status: 'failed', req });
      return res.status(404).json({ error: 'User not found' });
    }
    const user = rows[0];
    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      // Log invalid credential attempt
      await writeSecurityLog({ email: email || user.email || 'unknown', action: 'login', status: 'failed', req });
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const payload = { id: user.id, email: user.email, role: user.role };
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
    // Log successful login
    await writeSecurityLog({ email: user.email, action: 'login', status: 'success', req });
    res.json({ token, userId: user.id, email: user.email, name: user.name, role: user.role });
  } catch (err) {
    console.error('Login error', err);
    res.status(500).json({ error: 'Login failed' });
  }
};

exports.getProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const [rows] = await db.query('SELECT id, name, email, role FROM users WHERE id = ?', [userId]);
    if (!rows.length) return res.status(404).json({ error: 'User not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('GetProfile error', err);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const { name, password } = req.body;
    if (!name && !password) return res.status(400).json({ error: 'Nothing to update' });
    if (password && String(password).length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
    if (name && password) {
      const hashed = await bcrypt.hash(password, 12);
      await db.query('UPDATE users SET name = ?, password = ? WHERE id = ?', [name, hashed, userId]);
    } else if (name) {
      await db.query('UPDATE users SET name = ? WHERE id = ?', [name, userId]);
    } else {
      const hashed = await bcrypt.hash(password, 12);
      await db.query('UPDATE users SET password = ? WHERE id = ?', [hashed, userId]);
    }
    res.json({ message: 'Profile updated successfully' });
  } catch (err) {
    console.error('UpdateProfile error', err);
    res.status(500).json({ error: 'Failed to update profile' });
  }
};

// Admin
exports.getAllUsers = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT id, name, email, role, created_at FROM users ORDER BY id DESC');
    res.json(rows);
  } catch (err) {
    console.error('GetAllUsers error', err);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
};

exports.updateUser = async (req, res) => {
  try {
    const userId = req.params.id;
    const { name, email, password, role } = req.body;

    // Validate inputs
    if (!name || !email) {
      return res.status(400).json({ error: 'Name and email are required' });
    }

    // Prevent duplicate emails for different users
    const [existing] = await db.query('SELECT id FROM users WHERE email = ? AND id != ?', [email, userId]);
    if (existing.length) {
      return res.status(409).json({ error: 'Email already in use by another account' });
    }

    const updates = [];
    const params = [];

    updates.push('name = ?');
    params.push(name);

    updates.push('email = ?');
    params.push(email);

    if (role) {
      if (!['user', 'admin', 'owner'].includes(role)) return res.status(400).json({ error: 'Invalid role' });
      updates.push('role = ?');
      params.push(role);
    }

    if (password) {
      if (String(password).length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
      const hashed = await bcrypt.hash(password, 12);
      updates.push('password = ?');
      params.push(hashed);
    }

    params.push(userId);

    await db.query(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params);

    res.json({ message: 'User updated successfully' });
  } catch (err) {
    console.error('UpdateUser error', err);
    res.status(500).json({ error: 'Failed to update user' });
  }
};

exports.deleteUser = async (req, res) => {
  try {
    const userId = req.params.id;
    if (Number(userId) === Number(req.user.id)) return res.status(400).json({ error: 'You cannot delete your own account from the admin panel.' });
    await db.query('DELETE FROM users WHERE id = ?', [userId]);
    res.json({ message: 'User deleted successfully' });
  } catch (err) {
    console.error('DeleteUser error', err);
    res.status(500).json({ error: 'Failed to delete user' });
  }
};
