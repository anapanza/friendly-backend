// server/routes/levels.js
const { Router } = require('express');
const { pool } = require('../data/database');
const router = Router();

// GET /api/levels
router.get('/', async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT id, name FROM levels ORDER BY id');
    res.json(rows);
  } catch (e) { next(e); }
});

module.exports = router;
