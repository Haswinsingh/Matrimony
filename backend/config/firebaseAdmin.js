/**
 * Firebase Admin SDK initialisation – single shared instance.
 * Reads credentials from the environment; never from frontend variables.
 *
 * Required env vars (at least one credential strategy):
 *   GOOGLE_APPLICATION_CREDENTIALS  – path to a service-account JSON file, OR
 *   FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY – inline credentials
 */
'use strict';

const admin = require('firebase-admin');

function getAdminApp() {
  if (admin.apps.length) return admin.apps[0];

  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId) {
    throw new Error('FIREBASE_PROJECT_ID is not set. Firebase Admin SDK cannot initialise.');
  }

  let credential;

  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    // Path-based credential (local dev or CI with key file)
    credential = admin.credential.applicationDefault();
  } else if (process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) {
    // Inline credential (production hosting like Railway / Render)
    credential = admin.credential.cert({
      projectId,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      // Hosting platforms escape newlines; restore them.
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    });
  } else {
    throw new Error(
      'No Firebase Admin credential found. ' +
      'Set GOOGLE_APPLICATION_CREDENTIALS or ' +
      'FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY.'
    );
  }

  return admin.initializeApp({ credential, projectId });
}

// Initialise eagerly so the error surfaces at startup, not on the first request.
getAdminApp();

module.exports = { admin, getAdminApp };
