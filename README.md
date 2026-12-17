# ServiceHub – IT Support Ticketing System

CSE362c / CSE5531 | Fall 2026

A small web application for reporting and tracking IT support problems.
Users submit tickets; IT staff review them and update their status.

## Tech stack

- Front end: HTML, CSS, JavaScript
- Server/API: Node.js with Express
- Database: SQLite (better-sqlite3)
- Authentication: sessions (express-session) with bcrypt-hashed passwords

## How to run

1. Install Node.js (LTS) from https://nodejs.org
2. Install dependencies: `npm install`
3. Start the server: `node server.js`
4. Open http://localhost:3000/login.html

The database file (`servicehub.db`) is created automatically on first run,
with sample users and tickets.

## Test accounts

| Username | Password     | Role  |
|----------|--------------|-------|
| student1 | password123  | user  |
| staff1   | staffpass123 | staff |

## User journeys

- **J1 Browse:** list tickets, search by text, filter by status and category.
  `GET /api/tickets`
- **J2 Create:** logged-in users submit a ticket; the server validates it and
  saves it with status Open. `POST /api/tickets`
- **J3 Update:** only IT staff can change a ticket's status; other users
  receive 403. `PATCH /api/tickets/:id/status`

## Notes

Sessions are kept in server memory, so restarting the server logs everyone out.