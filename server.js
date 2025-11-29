// server.js
require('dotenv').config();
const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// parse JSON and urlencoded form
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// session (for demo; in production use a store like redis)
app.use(session({
  secret: process.env.SESSION_SECRET || 'change_this_secret',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 } // 1 hour
}));

// serve static files from /public
app.use(express.static(path.join(__dirname, 'public')));

// create MySQL pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
  database: process.env.DB_NAME || 'my_webapp',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// helper: require login middleware
function requireLogin(req, res, next) {
  if (req.session && req.session.userId) return next();
  // If request expects JSON, send 401. For normal browser navigation redirect.
  if (req.headers.accept && req.headers.accept.indexOf('application/json') !== -1) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  return res.status(401).redirect('/index.html'); // redirect to login
}

// Register endpoint
app.post('/api/register', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Missing username/password' });

  try {
    const hashed = await bcrypt.hash(password, 10);
    const [result] = await pool.execute(
      'INSERT INTO users (username, password_hash) VALUES (?, ?)',
      [username, hashed]
    );
    return res.json({ success: true, userId: result.insertId });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: 'Username already exists' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// Login endpoint
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Missing username/password' });

  try {
    const [rows] = await pool.execute('SELECT id, password_hash FROM users WHERE username = ?', [username]);
    if (rows.length === 0) return res.status(400).json({ error: 'Invalid credentials' });

    const user = rows[0];
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(400).json({ error: 'Invalid credentials' });

    // set session
    req.session.userId = user.id;
    req.session.username = username;
    return res.json({ success: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// Logout
app.post('/api/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) console.error(err);
    res.json({ success: true });
  });
});

// Protected endpoint example
app.get('/api/profile', requireLogin, async (req, res) => {
  const userId = req.session.userId;
  try {
    const [rows] = await pool.execute('SELECT id, username, created_at FROM users WHERE id = ?', [userId]);
    if (rows.length === 0) return res.status(404).json({ error: 'User not found' });
    res.json({ user: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Simple API for gym equipment/offers (so gym.html can fetch server-driven data)
app.get('/api/gym', (req, res) => {
  const equipment = [
    { id: 1, name: 'Treadmill', desc: 'High-end cardio machine, incl. incline', qty: 6 },
    { id: 2, name: 'Elliptical', desc: 'Low-impact cardio', qty: 4 },
    { id: 3, name: 'Squat Rack', desc: 'Commercial rack with safety', qty: 3 },
    { id: 4, name: 'Bench Press', desc: 'Flat + adjustable benches', qty: 4 },
    { id: 5, name: 'Dumbbell Set', desc: '2.5kg — 40kg pair set', qty: 2 }
  ];

  const offers = [
    { id: 'A1', title: 'New Member 20% Off', details: 'Valid first 3 months' },
    { id: 'A2', title: 'Bring a Friend', details: 'Free guest pass on Saturdays' }
  ];

  res.json({ equipment, offers });
});

// catch-all: serve dashboard if logged in, otherwise redirect to login
app.get('/dashboard', requireLogin, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
});

// start server
app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
