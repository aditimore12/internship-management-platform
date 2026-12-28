# Internship Management Platform

Full stack application built for the Full Stack Development internship.

## Features
- Interns submit GitHub repositories and track approval progress
- Admin: publish tasks, approve or request changes with feedback
- Admin: per-intern progress view
- Role-based access
- Responsive layout, hashed passwords (scrypt), token sessions, server-side validation

## Tech stack
HTML, CSS, JavaScript (frontend), Node.js with Express (REST API), SQLite (database)

## Run it
Needs Node.js 22.13 or newer.

    npm install
    npm start

Open http://localhost:3003

| Role | Email | Password |
|---|---|---|
| Admin | admin@demo.com | admin123 |
| User | user@demo.com | user123 |

These demo accounts are for local demonstration only.

## Database tables
users, sessions, assignments, submissions

## API
- POST /api/register, /api/login, /api/logout
- GET, POST /api/tasks; DELETE /api/tasks/:id
- PUT /api/tasks/:id/submission
- GET /api/submissions; PATCH /api/submissions/:id
- GET /api/interns

## Structure
- `server.js`: tables and API routes
- `core.js`: database, authentication, error handling
- `public/`: user interface

To reset the data, stop the server and delete `data.db`.
