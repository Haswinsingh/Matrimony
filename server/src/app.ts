import express, { Express } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import { notFoundHandler } from './middleware/notFound';
import healthRoutes from './routes/health.routes';
import authRoutes from './routes/auth.routes';
import adminRoutes from './routes/admin.routes';
import registrationRoutes from './routes/registration.routes';
import profilesRoutes from './routes/profiles.routes';
import preferencesRoutes from './routes/preferences.routes';
import horoscopeRoutes from './routes/horoscope.routes';
import usersRoutes from './routes/users.routes';
import searchRoutes from './routes/search.routes';
import matchesRoutes from './routes/matches.routes';
import shortlistsRoutes from './routes/shortlists.routes';
import interestsRoutes from './routes/interests.routes';
import blocksRoutes from './routes/blocks.routes';
import reportsRoutes from './routes/reports.routes';

export function createApp(): Express {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          return callback(null, true);
        }
        if (env.allowedOriginsList.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
    }),
  );

  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 200,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        success: false,
        message: 'Too many requests. Please try again later.',
      },
    }),
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());

  const apiPrefix = `/api/${env.API_VERSION}`;
  app.use(`${apiPrefix}/health`, healthRoutes);
  app.use(`${apiPrefix}/auth`, authRoutes);
  app.use(`${apiPrefix}/admin`, adminRoutes);
  app.use(`${apiPrefix}/registration`, registrationRoutes);
  app.use(`${apiPrefix}/profiles`, profilesRoutes);
  app.use(`${apiPrefix}/preferences`, preferencesRoutes);
  app.use(`${apiPrefix}/horoscope`, horoscopeRoutes);
  app.use(`${apiPrefix}/users`, usersRoutes);
  app.use(`${apiPrefix}/search`, searchRoutes);
  app.use(`${apiPrefix}/matches`, matchesRoutes);
  app.use(`${apiPrefix}/shortlists`, shortlistsRoutes);
  app.use(`${apiPrefix}/interests`, interestsRoutes);
  app.use(`${apiPrefix}/blocks`, blocksRoutes);
  app.use(`${apiPrefix}/reports`, reportsRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
