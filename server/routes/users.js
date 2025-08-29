// server/routes/users.js
const Router = require('express');
const bcrypt = require('bcrypt');
const { pool } = require('../data/database');
// QUITA signToken del import
// const { signToken, requireAuth } = require('../middleware/auth');
const { requireAuth } = require('../middleware/auth');

const router = Router();

// POST /api/users/register
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'Missing fields' });

    const [exists] = await pool.query('SELECT id FROM users WHERE email=?', [email]);
    if (exists.length) return res.status(409).json({ error: 'Email already registered' });

    const hash = await bcrypt.hash(password, 10);
    const [ins] = await pool.query(
      'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
      [name, email, hash]
    );

    // sin token
    res.status(201).json({ id: ins.insertId, name, email });
  } catch (e) { next(e); }
});

// POST /api/users/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const [rows] = await pool.query('SELECT id, name, password_hash FROM users WHERE email=?', [email]);
    if (!rows.length) return res.status(401).json({ error: 'Invalid credentials' });

    const ok = await bcrypt.compare(password, rows[0].password_hash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

    // sin token
    res.json({ id: rows[0].id, name: rows[0].name, email });
  } catch (e) { next(e); }
});

// GET /api/users/me  (requiere X-User-Id)
router.get('/me', requireAuth, async (req, res) => {
  const userId = req.user.id;
  const [rows] = await pool.query('SELECT id, name, email FROM users WHERE id=?', [userId]);
  if (!rows.length) return res.status(404).json({ error: 'User not found' });
  res.json(rows[0]);
});

module.exports = router;
