import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = path.resolve(__dirname, '..', '..', '..');

describe('Stage 11 – Firebase Project Setup, Secrets & Provisioning Safeguards', () => {
  it('ensures provisionFirstAdmin is strictly operator CLI only and not exported as a Cloud Function', () => {
    const indexSrc = fs.readFileSync(path.join(ROOT_DIR, 'functions/src/index.ts'), 'utf8');
    expect(indexSrc).not.toContain('provisionFirstAdmin');

    const adminScriptSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'functions/src/scripts/provisionFirstAdmin.ts'),
      'utf8'
    );
    expect(adminScriptSrc).toContain("setCustomUserClaims(uid, { role: 'ADMIN' })");
    expect(adminScriptSrc).toContain("adminLevel: 'SUPER_ADMIN'");
    expect(adminScriptSrc).toContain("active: true");
  });

  it('ignores local secrets and .firebaserc in .gitignore while providing clean templates', () => {
    const gitignore = fs.readFileSync(path.join(ROOT_DIR, '.gitignore'), 'utf8');
    expect(gitignore).toContain('frontend/.env.*');
    expect(gitignore).toContain('!frontend/.env.example');
    expect(gitignore).toContain('firebase/.firebaserc');
    expect(gitignore).toContain('*serviceAccount*.json');

    const frontendExample = fs.readFileSync(path.join(ROOT_DIR, 'frontend/.env.example'), 'utf8');
    expect(frontendExample).toContain('VITE_FIREBASE_API_KEY=');
    expect(frontendExample).not.toContain('RAZORPAY_KEY_SECRET=');
    expect(frontendExample).not.toContain('RAZORPAY_WEBHOOK_SECRET=');

    const firebasercExample = fs.readFileSync(path.join(ROOT_DIR, 'firebase/.firebaserc.example'), 'utf8');
    expect(firebasercExample).toContain('"staging"');
    expect(firebasercExample).toContain('"production"');
  });

  it('configures emulators, security rules, and composite indexes cleanly', () => {
    const firebaseJson = JSON.parse(
      fs.readFileSync(path.join(ROOT_DIR, 'firebase/firebase.json'), 'utf8')
    );
    expect(firebaseJson.emulators).toMatchObject({
      auth: { port: 9099 },
      functions: { port: 5001 },
      firestore: { port: 8080 },
      storage: { port: 9199 },
      hosting: { port: 5000 },
    });

    const indexesJson = JSON.parse(
      fs.readFileSync(path.join(ROOT_DIR, 'firebase/firestore.indexes.json'), 'utf8')
    );
    const cols = new Set(indexesJson.indexes.map((i: { collectionGroup: string }) => i.collectionGroup));
    expect(cols.has('profiles')).toBe(true);
    expect(cols.has('contactRequests')).toBe(true);
    expect(cols.has('notifications')).toBe(true);
    expect(cols.has('reports')).toBe(true);
    expect(cols.has('payments')).toBe(true);
  });
});
