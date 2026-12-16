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

// J2: create a ticket (with server-side validation)
const VALID_CATEGORIES = ['Network', 'Account', 'Hardware', 'Software', 'Other'];
const VALID_PRIORITIES = ['Low', 'Medium', 'High'];

app.post('/api/tickets', (req, res) => {
  const { title, description, category, priority } = req.body || {};
  const errors = [];

  if (typeof title !== 'string' || title.trim() === '') {
    errors.push('Title is required.');
  } else if (title.trim().length > 100) {
    errors.push('Title must be 100 characters or fewer.');
  }

  if (typeof description !== 'string' || description.trim() === '') {
    errors.push('Description is required.');
  }

  if (!VALID_CATEGORIES.includes(category)) {
    errors.push('Category is not valid.');
  }

  if (!VALID_PRIORITIES.includes(priority)) {
    errors.push('Priority is not valid.');
  }

  if (errors.length > 0) {
    return res.status(400).json({ errors });
  }

  // Temporary: user 1 until login is built
  const result = db.prepare(
    'INSERT INTO tickets (title, description, category, priority, status, created_by) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(title.trim(), description.trim(), category, priority, 'Open', 1);

  const ticket = db.prepare('SELECT * FROM tickets WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(ticket);
});
const PORT = 3000;
app.listen(PORT, () => {
  console.log(`ServiceHub running on http://localhost:${PORT}`);
});