import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../app';

describe('Server Phase 1 Baseline', () => {
  it('GET /health returns 200 with healthy status and database field', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.service).toBe('tamil-matrimony-api');
    expect(res.body.data).toHaveProperty('database');
  });

  it('GET /api/v1/health returns 200 with healthy status', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.service).toBe('tamil-matrimony-api');
  });

  it('enforces exact-origin CORS without wildcard when credentials enabled', async () => {
    const allowedOrigin = 'https://matrimony-ten-amber.vercel.app';
    const okRes = await request(app)
      .options('/api/v1/health')
      .set('Origin', allowedOrigin)
      .set('Access-Control-Request-Method', 'GET');
    expect(okRes.status).toBe(204);
    expect(okRes.headers['access-control-allow-origin']).toBe(allowedOrigin);
    expect(okRes.headers['access-control-allow-origin']).not.toBe('*');
    expect(okRes.headers['access-control-allow-credentials']).toBe('true');

    const badRes = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'https://unauthorized-site.example.com');
    expect(badRes.status).toBe(403);
    expect(badRes.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('returns 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/v1/nonexistent');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('includes Helmet security headers and hides x-powered-by', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});
