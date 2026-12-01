import { describe, expect, it } from 'vitest';
import { resolveApiBaseUrl } from '../services/api';

describe('API Base URL resolution', () => {
  it('normalizes production Vercel URL without duplicating /api/v1', () => {
    expect(resolveApiBaseUrl('https://matrimony-bxzo.vercel.app')).toBe(
      'https://matrimony-bxzo.vercel.app/api/v1',
    );
    expect(resolveApiBaseUrl('https://matrimony-bxzo.vercel.app/')).toBe(
      'https://matrimony-bxzo.vercel.app/api/v1',
    );
    expect(resolveApiBaseUrl('https://matrimony-bxzo.vercel.app/api/v1')).toBe(
      'https://matrimony-bxzo.vercel.app/api/v1',
    );
  });

  it('preserves localhost development URL with /api/v1 prefix', () => {
    expect(resolveApiBaseUrl('http://localhost:5000')).toBe('http://localhost:5000/api/v1');
    expect(resolveApiBaseUrl('http://localhost:5000/api/v1')).toBe('http://localhost:5000/api/v1');
  });

  it('falls back cleanly when rawUrl is empty or whitespace', () => {
    expect(resolveApiBaseUrl('')).toMatch(/\/api\/v1$/);
    expect(resolveApiBaseUrl('   ')).toMatch(/\/api\/v1$/);
  });
});
