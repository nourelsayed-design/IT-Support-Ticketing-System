const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');
const Database = require('better-sqlite3');

const PORT = 3101;
const BASE = `http://127.0.0.1:${PORT}`;
const DB_FILE = path.join(os.tmpdir(), `servicehub-test-${Date.now()}.db`);

const USER_PW = 'test-user-pass-1';
const STAFF_PW = 'test-staff-pass-1';
let server;
let studentCookie;
let staffCookie;
let createdId;

// ---------- helpers ----------

async function api(method, url, { body, cookie, raw } = {}) {
  const headers = {};
  if (body !== undefined || raw !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers['Cookie'] = cookie;

  const res = await fetch(BASE + url, {
    method,
    headers,
    body: raw !== undefined ? raw : (body !== undefined ? JSON.stringify(body) : undefined)
  });

  const text = await res.text();
  let data = null;
  if (text) {
    try { data = JSON.parse(text); } catch { data = text; }
  }
  return { status: res.status, data, res };
}

async function login(username, password) {
  const r = await api('POST', '/api/login', { body: { username, password } });
  const setCookie = r.res.headers.getSetCookie()[0];
  return setCookie ? setCookie.split(';')[0] : null;
}

// Read the stored data directly from the database file (not through the API)
function dbRead(sql, ...params) {
  const db = new Database(DB_FILE, { readonly: true });
  try {
    return db.prepare(sql).all(...params);
  } finally {
    db.close();
  }
}

const ticketCount = () => dbRead('SELECT COUNT(*) AS n FROM tickets')[0].n;

// ---------- setup and cleanup ----------

before(async () => {
  server = spawn(process.execPath, ['server.js'], {
    cwd: path.join(__dirname, '..'),
        env: { ...process.env, PORT: String(PORT), DB_FILE, SEED_USER_PASSWORD: USER_PW, SEED_STAFF_PASSWORD: STAFF_PW },
    stdio: 'ignore'
  });

  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(BASE + '/api/tickets');
      if (r.ok) return;
    } catch (err) { /* server not up yet */ }
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  throw new Error('Test server did not start');
});

after(async () => {
  await new Promise(resolve => {
    server.once('exit', resolve);
    server.kill();
  });
  fs.rmSync(DB_FILE, { force: true });
});

// ---------- J1: browse, search, filter ----------

test('J1: list returns the 3 seeded tickets', async () => {
  const r = await api('GET', '/api/tickets');
  assert.equal(r.status, 200);
  assert.equal(r.data.length, 3);
});

test('J1: status filter returns only matching tickets', async () => {
  const r = await api('GET', '/api/tickets?status=Open');
  assert.equal(r.status, 200);
  assert.ok(r.data.length >= 1);
  assert.ok(r.data.every(t => t.status === 'Open'));
});

test('J1: category filter returns only matching tickets', async () => {
  const r = await api('GET', '/api/tickets?category=Hardware');
  assert.equal(r.data.length, 1);
  assert.equal(r.data[0].category, 'Hardware');
});

test('J1: search finds a ticket, and no match returns an empty list', async () => {
  const hit = await api('GET', '/api/tickets?search=Wi-Fi');
  assert.equal(hit.data.length, 1);
  const miss = await api('GET', '/api/tickets?search=zzzznomatch');
  assert.deepEqual(miss.data, []);
});

test('SECURITY: SQL injection in search is treated as plain text', async () => {
  const r = await api('GET', '/api/tickets?search=' + encodeURIComponent("' OR '1'='1"));
  assert.equal(r.status, 200);
  assert.deepEqual(r.data, []); // an injectable query would return every ticket
});

// ---------- Authentication ----------

test('AUTH: empty login is rejected with 400', async () => {
  const r = await api('POST', '/api/login', { body: { username: '', password: '' } });
  assert.equal(r.status, 400);
});

test('AUTH: wrong password is rejected with 401', async () => {
  const r = await api('POST', '/api/login', { body: { username: 'student1', password: 'wrong' } });
  assert.equal(r.status, 401);
});

test('AUTH: correct logins work and /api/me does not expose password hashes', async () => {
    studentCookie = await login('student1', USER_PW);
  staffCookie = await login('staff1', STAFF_PW);
  assert.ok(studentCookie);
  assert.ok(staffCookie);

  const me = await api('GET', '/api/me', { cookie: studentCookie });
  assert.equal(me.status, 200);
  assert.equal(me.data.username, 'student1');
  assert.equal(me.data.role, 'user');
  assert.equal(me.data.password_hash, undefined);
});

test('AUTH: /api/me without a session returns 401', async () => {
  const r = await api('GET', '/api/me');
  assert.equal(r.status, 401);
});

test('SECURITY: stored passwords are bcrypt hashes, not plain text', async () => {
  const users = dbRead('SELECT password_hash FROM users');
  assert.ok(users.length >= 2);
  for (const u of users) {
    assert.ok(u.password_hash.startsWith('$2'));
        assert.notEqual(u.password_hash, USER_PW);
    assert.notEqual(u.password_hash, STAFF_PW);
  }
});

// ---------- J2: create a ticket ----------

test('J2 negative: submitting without logging in returns 401 and stores nothing', async () => {
  const before = ticketCount();
  const r = await api('POST', '/api/tickets', {
    body: { title: 'x', description: 'y', category: 'Other', priority: 'Low' }
  });
  assert.equal(r.status, 401);
  assert.equal(ticketCount(), before);
});

test('J2 negative: empty fields return 400 with four errors and store nothing', async () => {
  const before = ticketCount();
  const r = await api('POST', '/api/tickets', {
    cookie: studentCookie,
    body: { title: '', description: '', category: '', priority: '' }
  });
  assert.equal(r.status, 400);
  assert.equal(r.data.errors.length, 4);
  assert.equal(ticketCount(), before);
});

test('J2 negative: a title over 100 characters is rejected', async () => {
  const r = await api('POST', '/api/tickets', {
    cookie: studentCookie,
    body: { title: 'a'.repeat(101), description: 'd', category: 'Other', priority: 'Low' }
  });
  assert.equal(r.status, 400);
});

test('J2 positive: a valid ticket is saved with the correct data', async () => {
  const before = ticketCount();
  const r = await api('POST', '/api/tickets', {
    cookie: studentCookie,
    body: { title: '  Test ticket  ', description: 'Created by the test suite', category: 'Software', priority: 'High' }
  });
  assert.equal(r.status, 201);
  assert.equal(r.data.status, 'Open');
  createdId = r.data.id;

  // Check the actual stored row, not just the HTTP status
  const rows = dbRead('SELECT * FROM tickets WHERE id = ?', createdId);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].title, 'Test ticket');   // trimmed
  assert.equal(rows[0].status, 'Open');
  assert.equal(rows[0].created_by, 1);          // the logged-in user, not a default
  assert.equal(ticketCount(), before + 1);
});

// ---------- J3: staff updates a ticket ----------

test('J3 negative: anonymous status update returns 401', async () => {
  const r = await api('PATCH', `/api/tickets/${createdId}/status`, { body: { status: 'Resolved' } });
  assert.equal(r.status, 401);
});

test('J3 authorization: a regular user gets 403 and the status does not change', async () => {
  const r = await api('PATCH', `/api/tickets/${createdId}/status`, {
    cookie: studentCookie,
    body: { status: 'Resolved' }
  });
  assert.equal(r.status, 403);
  assert.equal(dbRead('SELECT status FROM tickets WHERE id = ?', createdId)[0].status, 'Open');
});

test('J3 negative: staff with an invalid status gets 400', async () => {
  const r = await api('PATCH', `/api/tickets/${createdId}/status`, {
    cookie: staffCookie,
    body: { status: 'Banana' }
  });
  assert.equal(r.status, 400);
});

test('J3 negative: staff updating a missing ticket gets 404', async () => {
  const r = await api('PATCH', '/api/tickets/99999/status', {
    cookie: staffCookie,
    body: { status: 'Resolved' }
  });
  assert.equal(r.status, 404);
});

test('J3 positive: staff can update the status, and the database changes', async () => {
  const r = await api('PATCH', `/api/tickets/${createdId}/status`, {
    cookie: staffCookie,
    body: { status: 'In Progress' }
  });
  assert.equal(r.status, 200);
  assert.equal(dbRead('SELECT status FROM tickets WHERE id = ?', createdId)[0].status, 'In Progress');
});

// ---------- Business rule: only resolved tickets can be deleted ----------

test('BUSINESS RULE: a regular user cannot delete (403)', async () => {
  const r = await api('DELETE', `/api/tickets/${createdId}`, { cookie: studentCookie });
  assert.equal(r.status, 403);
});

test('BUSINESS RULE: staff cannot delete an unresolved ticket (409) and it stays stored', async () => {
  const r = await api('DELETE', `/api/tickets/${createdId}`, { cookie: staffCookie });
  assert.equal(r.status, 409);
  assert.equal(dbRead('SELECT id FROM tickets WHERE id = ?', createdId).length, 1);
});

test('BUSINESS RULE: staff can delete a resolved ticket (204) and it is gone from the database', async () => {
  await api('PATCH', `/api/tickets/${createdId}/status`, {
    cookie: staffCookie,
    body: { status: 'Resolved' }
  });
  const r = await api('DELETE', `/api/tickets/${createdId}`, { cookie: staffCookie });
  assert.equal(r.status, 204);
  assert.equal(dbRead('SELECT id FROM tickets WHERE id = ?', createdId).length, 0);
});

// ---------- Controlled errors ----------

test('ERRORS: malformed JSON returns a controlled 400', async () => {
  const r = await api('POST', '/api/login', { raw: '{bad json' });
  assert.equal(r.status, 400);
  assert.equal(r.data.error, 'Request body is not valid JSON.');
});

test('ERRORS: an unknown API route returns a JSON 404', async () => {
  const r = await api('GET', '/api/nothing');
  assert.equal(r.status, 404);
  assert.equal(r.data.error, 'Route not found.');
});