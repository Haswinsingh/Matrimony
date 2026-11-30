/**
 * Tamil Matrimony – Express server entry point.
 * Establishes MongoDB connection before accepting requests.
 */
'use strict';

require('dotenv').config();

const express  = require('express');
const cors     = require('cors');
const helmet   = require('helmet');

const { connectToDatabase, getDatabaseHealth } = require('./config/database');

// Initialise Firebase Admin eagerly so misconfiguration fails at startup.
require('./config/firebaseAdmin');

const app  = express();
const PORT = process.env.PORT || 4000;

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(helmet());
app.use(cors({
  origin: (process.env.ALLOWED_ORIGINS || 'http://localhost:5174').split(','),
  credentials: true,
}));
app.use(express.json({ limit: '2mb' }));

// ── Health check ─────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  const db = getDatabaseHealth();
  res.status(db.status === 'ok' ? 200 : 503).json({
    service: 'tamil-matrimony-backend',
    database: db,
    timestamp: new Date().toISOString(),
  });
});

// ── API routes (stubs – expanded in Phase 4) ─────────────────────────────────
// app.use('/api/auth',           require('./routes/auth'));
// app.use('/api/profiles',       require('./routes/profiles'));
// app.use('/api/search',         require('./routes/search'));
// app.use('/api/shortlists',     require('./routes/shortlists'));
// app.use('/api/contact-requests', require('./routes/contactRequests'));
// app.use('/api/conversations',  require('./routes/conversations'));
// app.use('/api/events',         require('./routes/events'));
// app.use('/api/payments',       require('./routes/payments'));
// app.use('/api/notifications',  require('./routes/notifications'));
// app.use('/api/admin',          require('./routes/admin'));

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error('[ERROR]', err.message);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

// ── Boot ──────────────────────────────────────────────────────────────────────
(async () => {
  try {
    await connectToDatabase();
    console.log('✅ MongoDB connected');
    app.listen(PORT, () => console.log(`✅ Server listening on port ${PORT}`));
  } catch (err) {
    console.error('❌ Failed to start server:', err.message);
    process.exit(1);
  }
})();
