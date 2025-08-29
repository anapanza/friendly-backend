// server/data/database.js
const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'bcxrffuqs7c4dttdnjpt-mysql.services.clever-cloud.com',
  user: process.env.DB_USER || 'upuayeohdhh5jf5z',
  password: process.env.DB_PASSWORD || 'qjKMvtLh6SZLrt1nwUEx',
  database: process.env.DB_NAME || 'bcxrffuqs7c4dttdnjpt',
  waitForConnections: true,
  connectionLimit: 10,
  charset: 'utf8mb4'
});

module.exports = { pool };
