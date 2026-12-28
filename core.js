// Shared backend: Express, SQLite, login sessions and error handling
const express = require('express');
const crypto = require('node:crypto');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const db = new DatabaseSync(path.join(__dirname, 'data.db'));
db.exec(`PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE, password TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user');
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id));`);

const run = (sql, ...p) => db.prepare(sql).run(...p);
const get = (sql, ...p) => db.prepare(sql).get(...p);
const all = (sql, ...p) => db.prepare(sql).all(...p);

const hash = (pw, salt = crypto.randomBytes(16).toString('hex')) =>
  salt + ':' + crypto.scryptSync(pw, salt, 32).toString('hex');
const matches = (pw, stored) => hash(pw, stored.split(':')[0]) === stored;

const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const text = (v, label) => String(v ?? '').trim() || fail(400, `${label} is required`);
const oneOf = (v, list) => list.includes(v) ? v : fail(400, `Value must be one of: ${list.join(', ')}`);

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const addUser = (name, email, pw, role = 'user') =>
  run('INSERT INTO users(name,email,password,role) VALUES(?,?,?,?)', name, email, hash(pw), role);
if (!get('SELECT 1 FROM users')) {
  addUser('Admin', 'admin@demo.com', 'admin123', 'admin');
  addUser('Demo User', 'user@demo.com', 'user123');
}

function signIn(res, user) {
  const token = crypto.randomBytes(24).toString('hex');
  run('INSERT INTO sessions VALUES(?,?)', token, user.id);
  res.json({ token, user: { id: user.id, name: user.name, role: user.role } });
}
app.post('/api/register', (req, res) => {
  const name = text(req.body.name, 'Name');
  const email = text(req.body.email, 'Email').toLowerCase();
  const pw = text(req.body.password, 'Password');
  if (pw.length < 6) fail(400, 'Password needs at least 6 characters');
  if (get('SELECT 1 FROM users WHERE email=?', email)) fail(409, 'That email is already registered');
  addUser(name, email, pw);
  signIn(res, get('SELECT * FROM users WHERE email=?', email));
});
app.post('/api/login', (req, res) => {
  const user = get('SELECT * FROM users WHERE email=?', String(req.body.email).trim().toLowerCase());
  if (!user || !matches(String(req.body.password), user.password)) fail(401, 'Wrong email or password');
  signIn(res, user);
});

const auth = (req, res, next) => {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  req.user = get(`SELECT u.id,u.name,u.role FROM sessions s JOIN users u ON u.id=s.user_id
    WHERE s.token=?`, token);
  if (!req.user) return res.status(401).json({ error: 'Please sign in again' });
  next();
};
const admin = [auth, (req, res, next) =>
  req.user.role === 'admin' ? next() : res.status(403).json({ error: 'Admins only' })];
app.post('/api/logout', auth, (req, res) => {
  run('DELETE FROM sessions WHERE token=?', req.headers.authorization.replace('Bearer ', ''));
  res.json({ ok: true });
});

function start(port) {
  app.use((err, req, res, next) => {
    if (!err.status) console.error(err);
    res.status(err.status || 500).json({ error: err.status ? err.message : 'Server error' });
  });
  const p = process.env.PORT || port;
  app.listen(p, () => console.log(`Running at http://localhost:${p}`));
}
module.exports = { app, db, run, get, all, auth, admin, fail, text, oneOf, start };
