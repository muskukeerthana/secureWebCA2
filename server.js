// server.js (improved, copy-paste ready)
require('dotenv').config();
const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs'); // pure-js, avoids native build issues
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cors = require('cors');
const { body, param, validationResult } = require('express-validator');
const path = require('path');

const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);

// --- Basic startup logs (helps debugging .env issues) ---
console.log('Starting server...');
console.log('NODE_ENV=', process.env.NODE_ENV || 'not set', 'PORT=', PORT);
console.log('DB_HOST=', process.env.DB_HOST, 'DB_NAME=', process.env.DB_NAME, 'DB_USER=', process.env.DB_USER ? process.env.DB_USER.replace(/./g, '*') : undefined);

// --- Security & parsing ---
app.use(helmet());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Allow same-origin requests by default. If frontend served separately change origin.
app.use(cors({ origin: false, credentials: true }));

// Rate limiting for API endpoints
const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 120, // 120 requests per minute per IP
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', apiLimiter);

// --- MySQL pool ---
const poolConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306', 10),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
  database: process.env.DB_NAME || 'my_webapp',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

let pool;
(async () => {
  try {
    pool = mysql.createPool(poolConfig);
    // test connection
    const conn = await pool.getConnection();
    await conn.ping();
    conn.release();
    console.log('MySQL pool created and reachable.');
  } catch (err) {
    console.error('ERROR connecting to MySQL:', err.message || err);
    process.exit(1); // stop — DB is required
  }
})();

// --- Session store (MySQL) ---
const sessionStore = new MySQLStore(poolConfig); // uses same connection options
app.use(session({
  key: 'sid',
  secret: process.env.SESSION_SECRET || 'change_this_secret',
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: false, // set true when using HTTPS in production
    sameSite: 'lax',
    maxAge: 1000 * 60 * 60 * 2 // 2 hours
  }
}));

// --- Helpers ---
function handleValidationErrors(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ error: 'Invalid input', details: errors.array() });
  }
  return null;
}

function requireAuth(req, res, next) {
  if (req.session && req.session.userId) return next();
  return res.status(401).json({ error: 'unauthenticated' });
}
function requireAdmin(req, res, next) {
  if (req.session && req.session.role === 'ROLE_ADMIN') return next();
  return res.status(403).json({ error: 'forbidden' });
}

// --- Auth endpoints ---

// Register
app.post('/api/register',
  body('username').trim().isLength({ min: 3, max: 50 }).escape(),
  body('password').isLength({ min: 8 }),
  async (req, res) => {
    if (handleValidationErrors(req, res)) return;
    const { username, password } = req.body;
    try {
      // check exists
      const conn = await pool.getConnection();
      try {
        const [rows] = await conn.execute('SELECT id FROM users WHERE username = ?', [username]);
        if (rows.length) {
          return res.status(400).json({ error: 'Username already taken' });
        }
        // bcryptjs synchronous hash (safe for this demo). Use async variant in heavy-load apps.
        const hash = bcrypt.hashSync(password, 12);
        const [result] = await conn.execute('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)', [username, hash, 'ROLE_USER']);
        return res.status(201).json({ ok: true, userId: result.insertId });
      } finally { conn.release(); }
    } catch (err) {
      console.error('Register error:', err);
      return res.status(500).json({ error: 'server_error' });
    }
  });

// Login
app.post('/api/login',
  body('username').trim().isLength({ min: 1 }).escape(),
  body('password').exists(),
  async (req, res) => {
    if (handleValidationErrors(req, res)) return;
    const { username, password } = req.body;
    try {
      const conn = await pool.getConnection();
      try {
        const [rows] = await conn.execute('SELECT id, password_hash, role FROM users WHERE username = ?', [username]);
        if (!rows.length) return res.status(401).json({ error: 'Invalid credentials' });
        const user = rows[0];
        // compare using bcryptjs sync
        const ok = bcrypt.compareSync(password, user.password_hash);
        if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

        // minimal session storage
        req.session.userId = user.id;
        req.session.username = username;
        req.session.role = user.role;
        return res.json({ ok: true });
      } finally { conn.release(); }
    } catch (err) {
      console.error('Login error:', err);
      return res.status(500).json({ error: 'server_error' });
    }
  });

// Logout
app.post('/api/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) {
      console.error('Session destroy error:', err);
      return res.status(500).json({ error: 'server_error' });
    }
    res.clearCookie('sid');
    return res.json({ ok: true });
  });
});

// Profile
app.get('/api/profile', requireAuth, async (req, res) => {
  try {
    const conn = await pool.getConnection();
    try {
      const [rows] = await conn.execute('SELECT id, username, email, role, created_at FROM users WHERE id = ?', [req.session.userId]);
      if (!rows.length) return res.status(404).json({ error: 'user_not_found' });
      const u = rows[0];
      // only safe fields
      return res.json({ user: { id: u.id, username: u.username, email: u.email, role: u.role } });
    } finally { conn.release(); }
  } catch (err) {
    console.error('Profile error:', err);
    return res.status(500).json({ error: 'server_error' });
  }
});

// --- Equipment CRUD (role-based) ---
// Public read
app.get('/api/equipment', async (req, res) => {
  try {
    const conn = await pool.getConnection();
    try {
      const [rows] = await conn.execute('SELECT id, name, description, qty FROM equipment ORDER BY id DESC');
      return res.json(rows);
    } finally { conn.release(); }
  } catch (err) {
    console.error('Get equipment error:', err);
    return res.status(500).json({ error: 'server_error' });
  }
});

// Create (admin only)
app.post('/api/equipment',
  requireAuth, requireAdmin,
  body('name').trim().isLength({ min: 1 }).escape(),
  body('description').optional().trim().escape(),
  body('qty').optional().isInt({ min: 0 }),
  async (req, res) => {
    if (handleValidationErrors(req, res)) return;
    const { name, description, qty } = req.body;
    try {
      const conn = await pool.getConnection();
      try {
        const [r] = await conn.execute('INSERT INTO equipment (name, description, qty) VALUES (?, ?, ?)', [name, description || null, qty || 0]);
        const id = r.insertId;
        const [rows] = await conn.execute('SELECT id, name, description, qty FROM equipment WHERE id = ?', [id]);
        return res.status(201).json(rows[0]);
      } finally { conn.release(); }
    } catch (err) {
      console.error('Create equipment error:', err);
      return res.status(500).json({ error: 'server_error' });
    }
  });

// Update (admin only)
app.put('/api/equipment/:id',
  requireAuth, requireAdmin,
  param('id').isInt(),
  body('name').trim().isLength({ min: 1 }).escape(),
  body('description').optional().trim().escape(),
  body('qty').optional().isInt({ min: 0 }),
  async (req, res) => {
    if (handleValidationErrors(req, res)) return;
    const id = parseInt(req.params.id, 10);
    const { name, description, qty } = req.body;
    try {
      const conn = await pool.getConnection();
      try {
        const [r] = await conn.execute('UPDATE equipment SET name=?, description=?, qty=? WHERE id=?', [name, description || null, qty || 0, id]);
        if (r.affectedRows === 0) return res.status(404).json({ error: 'not_found' });
        const [rows] = await conn.execute('SELECT id, name, description, qty FROM equipment WHERE id = ?', [id]);
        return res.json(rows[0]);
      } finally { conn.release(); }
    } catch (err) {
      console.error('Update equipment error:', err);
      return res.status(500).json({ error: 'server_error' });
    }
  });

// Delete (admin only)
app.delete('/api/equipment/:id', requireAuth, requireAdmin, param('id').isInt(), async (req, res) => {
  if (handleValidationErrors(req, res)) return;
  const id = parseInt(req.params.id, 10);
  try {
    const conn = await pool.getConnection();
    try {
      const [r] = await conn.execute('DELETE FROM equipment WHERE id = ?', [id]);
      if (r.affectedRows === 0) return res.status(404).json({ error: 'not_found' });
      return res.json({ ok: true });
    } finally { conn.release(); }
  } catch (err) {
    console.error('Delete equipment error:', err);
    return res.status(500).json({ error: 'server_error' });
  }
});

// --- Contact form storage ---
app.post('/api/contact',
  body('name').trim().isLength({ min: 1 }).escape(),
  body('email').isEmail().normalizeEmail(),
  body('message').trim().isLength({ min: 1 }).escape(),
  async (req, res) => {
    if (handleValidationErrors(req, res)) return;
    const { name, email, message } = req.body;
    try {
      const conn = await pool.getConnection();
      try {
        await conn.execute('INSERT INTO messages (name, email, message) VALUES (?, ?, ?)', [name, email, message]);
        return res.json({ ok: true });
      } finally { conn.release(); }
    } catch (err) {
      console.error('Contact error:', err);
      return res.status(500).json({ error: 'server_error' });
    }
  });

// --- Health ---
app.get('/api/health', (req, res) => res.json({ ok: true }));

// --- Serve static files (frontend) ---
app.use(express.static(path.join(__dirname, 'public')));

app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});



// --- Start server ---
app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});



