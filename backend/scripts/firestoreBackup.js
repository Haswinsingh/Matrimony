/**
 * Runs a native Firestore managed export to Google Cloud Storage.
 * Requires gcloud CLI authentication and FIRESTORE_BACKUP_GCS_BUCKET=gs://...
 */
'use strict';

require('dotenv').config();
const { spawn } = require('child_process');

function runBackup() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const bucket = process.env.FIRESTORE_BACKUP_GCS_BUCKET;
  if (!projectId || !/^[a-z0-9][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId)) {
    throw new Error('FIREBASE_PROJECT_ID must be a valid Google Cloud project ID.');
  }
  if (!bucket || !/^gs:\/\/[a-z0-9][a-z0-9._-]*(?:\/[a-zA-Z0-9_./-]*)?$/.test(bucket) || bucket.includes('..')) {
    throw new Error('FIRESTORE_BACKUP_GCS_BUCKET must be a gs://bucket[/prefix] path.');
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const destination = `${bucket.replace(/\/$/, '')}/firestore-exports/${timestamp}`;
  const args = ['firestore', 'export', destination, '--project', projectId];

  return new Promise((resolve, reject) => {
    const childProcess = spawn('gcloud', args, {
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
    childProcess.once('error', reject);
    childProcess.once('close', (code) => {
      if (code === 0) resolve(destination);
      else reject(new Error(`gcloud firestore export exited with status ${code}.`));
    });
  });
}

if (require.main === module) {
  runBackup()
    .then(destination => console.log(`Native Firestore backup complete: ${destination}`))
    .catch((err) => {
      console.error('Firestore backup failed:', err.message);
      process.exitCode = 1;
    });
}

module.exports = { runBackup };
