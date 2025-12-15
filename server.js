require('dotenv').config();
const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cors = require('cors');
const { body, param, validationResult } = require('express-validator');
const path = require('path');
const cookieParser = require('cookie-parser');
const csrf = require('csurf');


const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);

console.log('Starting server...');
console.log('NODE_ENV=', process.env.NODE_ENV || 'not set', 'PORT=', PORT);
console.log('DB_HOST=', process.env.DB_HOST, 'DB_NAME=', process.env.DB_NAME, 'DB_USER=', process.env.DB_USER ? process.env.DB_USER.replace(/./g, '*') : undefined);

// Basic middleware
//app.use(helmet());
app.use(
  helmet({
    contentSecurityPolicy: false,   // ⛔ Disable CSP so inline scripts work
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Allow same-origin requests and ensure credentials (cookies) are supported.
// If your frontend is on a different origin, set origin to that exact origin.
app.use(cors({ origin: true, credentials: true }));

// API rate limiting
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false
});
app.use('/api/', apiLimiter);

// Helper for validation errors
function handleValidationErrors(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({ error: 'Invalid input', details: errors.array() });
    return true;
  }
  return false;
}

// requireAuth now redirects to /login (the login page)
function requireAuth(req, res, next) {
  if (req.session && req.session.userId) return next();
  if (req.headers.accept && req.headers.accept.indexOf('application/json') !== -1) {
    return res.status(401).json({ error: 'unauthenticated' });
  }
  return res.redirect('/login');
}
function requireAdmin(req, res, next) {
  if (req.session && req.session.role === 'ROLE_ADMIN') return next();
  return res.status(403).json({ error: 'forbidden' });
}

// We'll initialize DB, session store, and start server inside async init()
async function init() {

  

// Get all users (admin only)
app.get('/api/admin/users', requireAuth, requireAdmin, async (req, res) => {
  try {
    const conn = await pool.getConnection();
    try {
      const [rows] = await conn.execute('SELECT id, username, role, email, created_at FROM users ORDER BY id DESC');
      return res.json(rows);
    } finally { conn.release(); }
  } catch (err) {
    console.error('Admin get users error:', err);
    return res.status(500).json({ error: 'server_error' });
  }
});


const csrfProtection = csrf({
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: false
  }
});


// Change user role (promote/demote) (admin only)
app.put('/api/admin/users/:id/role', requireAuth, requireAdmin, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { role } = req.body;
  if (!['ROLE_USER','ROLE_ADMIN'].includes(role)) return res.status(400).json({ error: 'invalid_role' });
  try {
    const conn = await pool.getConnection();
    try {
      const [r] = await conn.execute('UPDATE users SET role=? WHERE id=?', [role, id]);
      if (r.affectedRows === 0) return res.status(404).json({ error: 'not_found' });
      const [rows] = await conn.execute('SELECT id, username, role, email FROM users WHERE id = ?', [id]);
      return res.json(rows[0]);
    } finally { conn.release(); }
  } catch (err) {
    console.error('Admin change role error:', err);
    return res.status(500).json({ error: 'server_error' });
  }
});

// Delete a user (admin only) — be careful; in prod you may want soft-delete
app.delete('/api/admin/users/:id', requireAuth, requireAdmin, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  try {
    const conn = await pool.getConnection();
    try {
      const [r] = await conn.execute('DELETE FROM users WHERE id = ?', [id]);
      if (r.affectedRows === 0) return res.status(404).json({ error: 'not_found' });
      return res.json({ ok: true });
    } finally { conn.release(); }
  } catch (err) {
    console.error('Admin delete user error:', err);
    return res.status(500).json({ error: 'server_error' });
  }
});

// Get messages (admin only)
app.get('/api/admin/messages', requireAuth, requireAdmin, async (req, res) => {
  try {
    const conn = await pool.getConnection();
    try {
      const [rows] = await conn.execute('SELECT id, name, email, message, created_at FROM messages ORDER BY id DESC');
      return res.json(rows);
    } finally { conn.release(); }
  } catch (err) {
    console.error('Admin get messages error:', err);
    return res.status(500).json({ error: 'server_error' });
  }
});

// Delete message (admin)
app.delete('/api/admin/messages/:id', requireAuth, requireAdmin, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  try {
    const conn = await pool.getConnection();
    try {
      const [r] = await conn.execute('DELETE FROM messages WHERE id = ?', [id]);
      if (r.affectedRows === 0) return res.status(404).json({ error: 'not_found' });
      return res.json({ ok: true });
    } finally { conn.release(); }
  } catch (err) {
    console.error('Admin delete message error:', err);
    return res.status(500).json({ error: 'server_error' });
  }
});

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
  try {
    pool = mysql.createPool(poolConfig);
    const conn = await pool.getConnection();
    await conn.ping();
    conn.release();
    console.log('MySQL pool created and reachable.');
  } catch (err) {
    console.error('ERROR connecting to MySQL:', err.message || err);
    process.exit(1);
  }

  const sessionStore = new MySQLStore({
  host: poolConfig.host,
  port: poolConfig.port,
  user: poolConfig.user,
  password: poolConfig.password,
  database: poolConfig.database,
  clearExpired: true,
  checkExpirationInterval: 900000,
  expiration: 86400000
});

app.use(session({
  name: 'sid',
  secret: process.env.SESSION_SECRET || 'dev_secret_123',
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: false,
    sameSite: 'lax',
    maxAge: 1000 * 60 * 60 * 2
  }
}));





  // Trust proxy for some local setups (fine to keep enabled)
  app.set('trust proxy', 1);

  
  // ---- Routes ----

  // Register
  app.post('/api/register',
    body('username').trim().isLength({ min: 3, max: 50 }).escape(),
    body('password').isLength({ min: 8 }),
    async (req, res) => {
      if (handleValidationErrors(req, res)) return;
      const { username, password } = req.body;
      try {
        const conn = await pool.getConnection();
        try {
          const [rows] = await conn.execute('SELECT id FROM users WHERE username = ?', [username]);
          if (rows.length) {
            return res.status(400).json({ error: 'Username already taken' });
          }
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
          const ok = bcrypt.compareSync(password, user.password_hash);
          if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

          req.session.userId = user.id;
          req.session.username = username;
          req.session.role = user.role;

          req.session.save(err => {
            if (err) {
              console.error('Session save error:', err);
              return res.status(500).json({ error: 'server_error' });
            }
            return res.json({ ok: true });
          });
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

  // Profile: try to include email, but handle case when column not present
  app.get('/api/profile', requireAuth, async (req, res) => {
    try {
      const conn = await pool.getConnection();
      try {
        // first attempt: try including email
        try {
          const [rows] = await conn.execute('SELECT id, username, email, role, created_at FROM users WHERE id = ?', [req.session.userId]);
          if (!rows.length) return res.status(404).json({ error: 'user_not_found' });
          const u = rows[0];
          return res.json({ user: { id: u.id, username: u.username, email: u.email, role: u.role, created_at: u.created_at } });
        } catch (err) {
          // If email column does not exist, fall back to a safe select without it
          if (err && err.code === 'ER_BAD_FIELD_ERROR') {
            const [rows2] = await conn.execute('SELECT id, username, role, created_at FROM users WHERE id = ?', [req.session.userId]);
            if (!rows2.length) return res.status(404).json({ error: 'user_not_found' });
            const u2 = rows2[0];
            return res.json({ user: { id: u2.id, username: u2.username, role: u2.role, created_at: u2.created_at } });
          }
          throw err;
        }
      } finally { conn.release(); }
    } catch (err) {
      console.error('Profile error:', err);
      return res.status(500).json({ error: 'server_error' });
    }
  });

  // Equipment endpoints (public & admin)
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

  app.post('/api/equipment',
    requireAuth, requireAdmin, csrfProtection,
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

  // Contact form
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

    app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());


  // Health
  app.get('/api/health', (req, res) => res.json({ ok: true }));

  // Serve frontend static files
  app.use(express.static(path.join(__dirname, 'public')));

  // Fallback to index.html (SPA)
  app.use((req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  });

  // Start the server only after DB + session store are ready
  app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}


// launch
init().catch(err => {
  console.error('Fatal init error:', err);
  process.exit(1);
});
