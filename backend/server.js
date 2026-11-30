/**
 * Express and Socket.IO server entry point for a persistent Node.js host.
 */
'use strict';

require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const { Server } = require('socket.io');
const { connectToDatabase, getDatabaseHealth } = require('./config/database');
require('./config/firebaseAdmin');
const { configureRealtime } = require('./services/realtimeService');

const PORT = process.env.PORT || 4000;
const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:5174')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);

function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error('Origin is not allowed by CORS.'));
    },
    credentials: true,
  }));
  app.use(express.json({
    limit: '2mb',
    verify: (req, _res, buf) => { req.rawBody = buf; },
  }));

  app.get('/api/health', async (_req, res, next) => {
    try {
      const database = await getDatabaseHealth();
      res.status(database.status === 'ok' ? 200 : 503).json({
        service: 'tamil-matrimony-backend',
        database,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      next(err);
    }
  });

  app.use('/api', rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
  }));
  app.use('/api', require('./routes/api'));
  app.use((err, _req, res, _next) => {
    const status = Number.isInteger(err.status) ? err.status : 500;
    if (status >= 500) console.error('[ERROR]', err.message);
    res.status(status).json({
      error: status >= 500 ? 'Internal server error.' : err.message,
    });
  });
  return app;
}

function createServer() {
  const app = createApp();
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
    connectionStateRecovery: {
      maxDisconnectionDuration: 2 * 60 * 1000,
      skipMiddlewares: false,
    },
  });
  configureRealtime(io);
  app.set('io', io);
  return { app, server, io };
}

async function start() {
  await connectToDatabase();
  const { server } = createServer();
  server.listen(PORT, () => console.log(`Backend listening on port ${PORT}`));
  return server;
}

if (require.main === module) {
  start().catch((err) => {
    console.error('Failed to start backend:', err.message);
    process.exitCode = 1;
  });
}

module.exports = { createApp, createServer, start };
