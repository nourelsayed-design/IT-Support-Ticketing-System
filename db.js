const Database = require('better-sqlite3');
const bcrypt = require('bcrypt');
const crypto = require('crypto');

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

// Demo passwords are never stored in the code. They come from the
// environment, or are generated randomly and printed once at first start.
function seedPassword(envName) {
  const fromEnv = process.env[envName];
  if (fromEnv) return { value: fromEnv, generated: false };
  return { value: crypto.randomBytes(9).toString('base64url'), generated: true };
}

// Sample data (only added when the tables are empty)
const userCount = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
if (userCount === 0) {
  const userPw = seedPassword('SEED_USER_PASSWORD');
  const staffPw = seedPassword('SEED_STAFF_PASSWORD');

  const addUser = db.prepare(
    'INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)'
  );
  addUser.run('student1', bcrypt.hashSync(userPw.value, 10), 'user');
  addUser.run('staff1', bcrypt.hashSync(staffPw.value, 10), 'staff');

  if (userPw.generated) console.log('Demo login  student1 / ' + userPw.value);
  if (staffPw.generated) console.log('Demo login  staff1   / ' + staffPw.value);

  const addTicket = db.prepare(
    'INSERT INTO tickets (title, description, category, priority, status, created_by) VALUES (?, ?, ?, ?, ?, ?)'
  );
  addTicket.run('Wi-Fi keeps disconnecting', 'Drops every few minutes in the library.', 'Network', 'High', 'Open', 1);
  addTicket.run('Cannot log in to student portal', 'Password reset email never arrives.', 'Account', 'Medium', 'In Progress', 1);
  addTicket.run('Projector not working in Lab 3', 'No signal on the HDMI input.', 'Hardware', 'Low', 'Resolved', 1);
}

module.exports = db;