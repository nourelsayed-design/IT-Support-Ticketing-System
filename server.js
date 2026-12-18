const express = require('express');
const app = express();
const db = require('./db');
const session = require('express-session');
const bcrypt = require('bcrypt');

app.use(express.json());
app.use(session({
 secret: process.env.SESSION_SECRET || require('crypto').randomBytes(32).toString('hex'),
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax' }
}));
app.use(express.static('public'));

// Access rules
function requireLogin(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ error: 'Please log in first.', errors: ['Please log in first.'] });
  }
  next();
}

function requireStaff(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ error: 'Please log in first.' });
  }
  if (req.session.user.role !== 'staff') {
    return res.status(403).json({ error: 'Only IT staff can do this.' });
  }
  next();
}

// Auth: log in
app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};

  if (typeof username !== 'string' || typeof password !== 'string' ||
      username.trim() === '' || password === '') {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username.trim());

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }

  req.session.user = { id: user.id, username: user.username, role: user.role };
  res.json(req.session.user);
});

// Auth: log out
app.post('/api/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ ok: true });
  });
});

// Auth: who is logged in?
app.get('/api/me', (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ error: 'Not logged in.' });
  }
  res.json(req.session.user);
});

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

// J2: create a ticket (logged-in users only, with server-side validation)
const VALID_CATEGORIES = ['Network', 'Account', 'Hardware', 'Software', 'Other'];
const VALID_PRIORITIES = ['Low', 'Medium', 'High'];

app.post('/api/tickets', requireLogin, (req, res) => {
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

  const result = db.prepare(
    'INSERT INTO tickets (title, description, category, priority, status, created_by) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(title.trim(), description.trim(), category, priority, 'Open', req.session.user.id);

  const ticket = db.prepare('SELECT * FROM tickets WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(ticket);
});

// J3: update a ticket's status (IT staff only)
const VALID_STATUSES = ['Open', 'In Progress', 'Resolved'];

app.patch('/api/tickets/:id/status', requireStaff, (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body || {};

  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Invalid ticket id.' });
  }

  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({ error: 'Status is not valid.' });
  }

  const existing = db.prepare('SELECT id FROM tickets WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Ticket not found.' });
  }

  db.prepare('UPDATE tickets SET status = ? WHERE id = ?').run(status, id);

  const ticket = db.prepare('SELECT * FROM tickets WHERE id = ?').get(id);
  res.json(ticket);
});

// Delete a ticket (IT staff only; only Resolved tickets may be deleted)
app.delete('/api/tickets/:id', requireStaff, (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Invalid ticket id.' });
  }

  const ticket = db.prepare('SELECT * FROM tickets WHERE id = ?').get(id);
  if (!ticket) {
    return res.status(404).json({ error: 'Ticket not found.' });
  }

  if (ticket.status !== 'Resolved') {
    return res.status(409).json({ error: 'Only resolved tickets can be deleted.' });
  }

  db.prepare('DELETE FROM tickets WHERE id = ?').run(id);
  res.status(204).end();
});
// Unknown API routes return JSON instead of an HTML error page
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Route not found.' });
});

// Controlled errors: malformed request bodies and unexpected failures
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body is not valid JSON.' });
  }
  console.error(err);
  res.status(500).json({ error: 'Server error.' });
});
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`ServiceHub running on http://localhost:${PORT}`);
});

