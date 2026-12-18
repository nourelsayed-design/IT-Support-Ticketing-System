# ServiceHub – IT Support Ticketing System

CSE362c / CSE5531 | Fall 2026

A small web application for reporting and tracking IT support problems.
Users submit tickets, and IT staff review them, update their status, and
delete resolved tickets.

## Tech stack

- Front end: HTML, CSS, JavaScript (no framework)
- Server and API: Node.js with Express
- Database: SQLite (better-sqlite3), stored in `servicehub.db`
- Authentication: sessions (express-session) with bcrypt-hashed passwords

## Prerequisites

- Node.js 18 or newer (LTS recommended) from https://nodejs.org
- Git

## Setup and run

1. Clone the repository and open the folder in a terminal.
2. Install dependencies: `npm install`
3. Start the server: `npm start` (or `node server.js`)
4. Open http://localhost:3000/login.html

The database file is created automatically on first run, with sample users and
tickets (see `db.js`). Delete `servicehub.db` to reset to the sample data.

## Run the automated tests

`npm test`

The tests start their own server on port 3101 with a temporary database, so
your real data is never touched. They cover all three journeys, negative cases,
the business rule, security checks, and the stored data itself.

## Demo accounts (sample data only)

The seed script creates two accounts the first time the database is created:
`student1` (role user) and `staff1` (role staff). No passwords are stored in the code or in this repository.

- If you do nothing, random passwords are generated and printed once in the terminal when the server first starts. Copy them from there.
- To choose your own passwords, set them before the first start (PowerShell):

```
$env:SEED_USER_PASSWORD = "choose-a-password"
$env:SEED_STAFF_PASSWORD = "choose-another-password"
npm start
```

To reset the accounts, stop the server, delete `servicehub.db`, and start it again.

## User journeys

- **J1 Browse:** anyone can list tickets, search by text, and filter by status
  and category. `GET /api/tickets`
- **J2 Create:** a logged-in user submits a ticket. The server validates every
  field and saves it with status Open. `POST /api/tickets`
- **J3 Update:** only IT staff can change a ticket's status.
  `PATCH /api/tickets/:id/status`

## Business rule

Staff can delete a ticket only when its status is Resolved
(`DELETE /api/tickets/:id`). The server answers 409 otherwise, whatever the
interface shows.

## API summary

| Method | Route                     | Who          | Success | Errors             |
|--------|---------------------------|--------------|---------|--------------------|
| GET    | /api/tickets              | anyone       | 200     |                    |
| POST   | /api/tickets              | logged in    | 201     | 400, 401           |
| PATCH  | /api/tickets/:id/status   | staff        | 200     | 400, 401, 403, 404 |
| DELETE | /api/tickets/:id          | staff        | 204     | 401, 403, 404, 409 |
| POST   | /api/login                | anyone       | 200     | 400, 401           |
| POST   | /api/logout               | anyone       | 200     |                    |
| GET    | /api/me                   | logged in    | 200     | 401                |

## Security controls

- Passwords are stored as bcrypt hashes, never as plain text.
- All SQL uses parameterized queries (protects against SQL injection).
- Ticket text is escaped before it is shown (protects against script injection).
- Roles are checked on the server for every protected route, not only in the
  interface.
- Session cookies are `httpOnly` and `sameSite=lax`.
- The session secret is generated at startup (or read from `SESSION_SECRET`),
  so no secret is stored in the code.

## Project structure

- `server.js` – routes, sessions, access rules, error handling
- `db.js` – schema and sample data
- `public/` – pages, styles, and browser scripts
- `test/api.test.js` – automated tests

## Known limitations

- Sessions are kept in server memory, so restarting the server logs everyone out.
- Anyone can view the ticket list without logging in.
- The login form has no rate limiting.