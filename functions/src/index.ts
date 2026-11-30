import { onRequest } from 'firebase-functions/v2/https';
import { setGlobalOptions } from 'firebase-functions/v2/options';
import { FUNCTIONS_REGION } from './config/constants';

// Ensure Firebase Admin SDK initializes once at module load
import './config/firebase';

setGlobalOptions({
  region: FUNCTIONS_REGION,
  maxInstances: 10,
});

/**
 * Stage 1 service health endpoint for verifying Cloud Functions v2 deployment and emulator startup.
 */
export const healthCheck = onRequest({ cors: true }, (_req, res) => {
  res.status(200).json({
    ok: true,
    service: 'tamil-matrimony-functions',
    region: FUNCTIONS_REGION,
    timestamp: new Date().toISOString(),
  });
});

export * from './auth';
export * from './profiles';
export * from './payments';
export * from './admin';
export * from './horoscope';
export * from './matching';
export * from './contacts';
export * from './notifications';
export * from './search';
export * from './messaging';
export * from './events';
