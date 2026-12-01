import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { connectDatabase, getDatabaseStatus } from '../config/database';
import { env } from '../config/env';
import { sendSuccess } from '../utils/apiResponse';

const router = Router();

router.get('/', async (_req: Request, res: Response) => {
  let dbStatus = getDatabaseStatus();
  let pingStatus: 'ok' | 'failed' | 'unconfigured' = 'unconfigured';

  if (env.NODE_ENV !== 'test' && env.MONGODB_URI) {
    try {
      const conn = await connectDatabase();
      if (conn.connection.db) {
        await conn.connection.db.admin().ping();
      }
      dbStatus = getDatabaseStatus();
      pingStatus = dbStatus === 'connected' ? 'ok' : 'failed';
    } catch {
      dbStatus = 'disconnected';
      pingStatus = 'failed';
    }
  } else if (dbStatus === 'connected' && mongoose.connection.db) {
    try {
      await mongoose.connection.db.admin().ping();
      pingStatus = 'ok';
    } catch {
      dbStatus = 'disconnected';
      pingStatus = 'failed';
    }
  }

  const isHealthy = !(env.NODE_ENV !== 'test' && env.MONGODB_URI && pingStatus !== 'ok');

  if (!isHealthy) {
    res.status(503).json({
      success: false,
      message: 'Database connectivity check failed',
      data: {
        status: 'degraded',
        service: 'tamil-matrimony-api',
        environment: env.NODE_ENV,
        version: env.API_VERSION,
        database: dbStatus,
        databasePing: pingStatus,
        timestamp: new Date().toISOString(),
      },
    });
    return;
  }

  return sendSuccess(res, 200, 'Tamil Matrimony API is healthy', {
    status: 'ok',
    service: 'tamil-matrimony-api',
    environment: env.NODE_ENV,
    version: env.API_VERSION,
    database: dbStatus,
    databasePing: pingStatus,
    timestamp: new Date().toISOString(),
  });
});

export default router;
