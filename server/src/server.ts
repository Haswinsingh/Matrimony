import app from './app';
import { connectDatabase, disconnectDatabase } from './config/database';
import { env } from './config/env';

async function bootstrap() {
  if (env.MONGODB_URI) {
    try {
      await connectDatabase();
      console.log('Connected to MongoDB Atlas');
    } catch (error) {
      console.error('MongoDB connection failed:', error instanceof Error ? error.message : error);
      if (env.NODE_ENV === 'production') {
        process.exit(1);
      }
    }
  } else {
    console.warn('MONGODB_URI is not set; starting server without database connection');
  }

  const server = app.listen(env.PORT, () => {
    console.log(`Tamil Matrimony API running on port ${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = async () => {
    await disconnectDatabase();
    server.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => {
    void shutdown();
  });

  process.on('SIGINT', () => {
    void shutdown();
  });
}

void bootstrap();
