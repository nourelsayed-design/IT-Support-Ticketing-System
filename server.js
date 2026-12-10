const express = require('express');
const app = express();
const db = require('./db');
app.use(express.json());
app.use(express.static('public'));
// J1: list tickets, with optional search and filters
app.get('/api/tickets', (req, res) => {
  const { search, status, category } = req.query;

  let sql = 'SELECT * FROM tickets WHERE 1=1';
  const params = [];

  if (search) {
    sql += ' AND (title LIKE ? OR description LIKE ?)';
    params.push(`%${search}%`, `%${search}%`);
  }
  if (status) {
    sql += ' AND status = ?';
    params.push(status);
  }
  if (category) {
    sql += ' AND category = ?';
    params.push(category);
  }

  sql += ' ORDER BY created_at DESC, id DESC';

  const tickets = db.prepare(sql).all(...params);
  res.json(tickets);
});
const PORT = 3000;
app.listen(PORT, () => {
  console.log(`ServiceHub running on http://localhost:${PORT}`);
});