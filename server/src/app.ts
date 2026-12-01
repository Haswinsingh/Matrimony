import express, { Express } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { connectDatabase } from './config/database';
import { env } from './config/env';
import { AppError, errorHandler } from './middleware/errorHandler';
import { notFoundHandler } from './middleware/notFound';
import healthRoutes from './routes/health.routes';
import authRoutes from './routes/auth.routes';
import adminRoutes from './routes/admin.routes';
import dashboardRoutes from './routes/dashboard.routes';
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
import membershipsRoutes from './routes/memberships.routes';
import paymentsRoutes from './routes/payments.routes';
import notificationsRoutes from './routes/notifications.routes';
import notificationPreferencesRoutes from './routes/notificationPreferences.routes';
import uploadsRoutes from './routes/uploads.routes';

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
        const normalizedOrigin = origin.trim().replace(/\/+$/, '');
        if (env.allowedOriginsList.includes(normalizedOrigin)) {
          return callback(null, true);
        }
        return callback(new AppError('Origin not allowed by CORS', 403));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
      optionsSuccessStatus: 204,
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

  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
      },
    }),
  );
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());

  const apiPrefix = `/api/${env.API_VERSION}`;

  app.use(async (req, _res, next) => {
    if (
      env.NODE_ENV === 'test' ||
      req.path === '/health' ||
      req.path === `${apiPrefix}/health`
    ) {
      next();
      return;
    }

    if (!env.MONGODB_URI) {
      next();
      return;
    }

    try {
      await connectDatabase();
      next();
    } catch (error) {
      next(error);
    }
  });

  app.use('/health', healthRoutes);
  app.use(`${apiPrefix}/health`, healthRoutes);
  app.use(`${apiPrefix}/auth`, authRoutes);
  app.use(`${apiPrefix}/admin`, adminRoutes);
  app.use(`${apiPrefix}/dashboard`, dashboardRoutes);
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
  app.use(`${apiPrefix}/memberships`, membershipsRoutes);
  app.use(`${apiPrefix}/payments`, paymentsRoutes);
  app.use(`${apiPrefix}/notifications`, notificationsRoutes);
  app.use(`${apiPrefix}/notification-preferences`, notificationPreferencesRoutes);
  app.use(`${apiPrefix}/uploads`, uploadsRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
