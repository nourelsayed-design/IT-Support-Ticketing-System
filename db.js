const Database = require('better-sqlite3');
const bcrypt = require('bcrypt');

const db = new Database(process.env.DB_FILE || 'servicehub.db');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('user', 'staff'))
  );

  CREATE TABLE IF NOT EXISTS tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    category TEXT NOT NULL,
    priority TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Open',
    created_by INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id)
  );
`);

// Sample data (only added when the tables are empty)
const userCount = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
if (userCount === 0) {
  const addUser = db.prepare(
    'INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)'
  );
  addUser.run('student1', bcrypt.hashSync('password123', 10), 'user');
  addUser.run('staff1', bcrypt.hashSync('staffpass123', 10), 'staff');

  const addTicket = db.prepare(
    'INSERT INTO tickets (title, description, category, priority, status, created_by) VALUES (?, ?, ?, ?, ?, ?)'
  );
  addTicket.run('Wi-Fi keeps disconnecting', 'Drops every few minutes in the library.', 'Network', 'High', 'Open', 1);
  addTicket.run('Cannot log in to student portal', 'Password reset email never arrives.', 'Account', 'Medium', 'In Progress', 1);
  addTicket.run('Projector not working in Lab 3', 'No signal on the HDMI input.', 'Hardware', 'Low', 'Resolved', 1);
}

module.exports = db;