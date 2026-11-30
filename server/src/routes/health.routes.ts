import { Router, Request, Response } from 'express';
import { getDatabaseStatus } from '../config/database';
import { env } from '../config/env';
import { sendSuccess } from '../utils/apiResponse';

const router = Router();

router.get('/', (_req: Request, res: Response) => {
  return sendSuccess(res, 200, 'Tamil Matrimony API is healthy', {
    status: 'ok',
    service: 'tamil-matrimony-api',
    environment: env.NODE_ENV,
    version: env.API_VERSION,
    database: getDatabaseStatus(),
    timestamp: new Date().toISOString(),
  });
});

export default router;
