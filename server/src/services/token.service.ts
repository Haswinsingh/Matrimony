import crypto from 'crypto';
import { CookieOptions, Response } from 'express';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import type { Gender, UserRole } from '../types/domain';

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  matrimonyId: string;
  gender?: Gender;
  iat?: number;
  exp?: number;
}

export const REFRESH_COOKIE_NAME = 'tm_refresh_token';
export const CSRF_COOKIE_NAME = 'tm_csrf_token';

export function signAccessToken(payload: Omit<AccessTokenPayload, 'iat' | 'exp'>): string {
  const options: SignOptions = {
    algorithm: 'HS256',
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, options);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
    algorithms: ['HS256'],
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
  });

  if (typeof decoded === 'string' || !decoded.sub) {
    throw new Error('Invalid access token payload');
  }

  return decoded as AccessTokenPayload;
}

export function generateOpaqueToken(bytes = 48): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function parseDurationMs(duration: string): number {
  const match = /^(\d+)([smhd])$/.exec(duration.trim());
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const amount = Number(match[1]);
  const unit = match[2];
  const multipliers: Record<string, number> = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return amount * multipliers[unit];
}

function useCrossSiteSecureCookies(): boolean {
  return (
    env.NODE_ENV === 'production' ||
    env.isVercel ||
    env.FRONTEND_URL.startsWith('https://')
  );
}

function baseCookieOptions(): CookieOptions {
  const crossSite = useCrossSiteSecureCookies();
  return {
    httpOnly: true,
    secure: crossSite,
    sameSite: crossSite ? 'none' : 'lax',
    path: '/',
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
}

export function setAuthCookies(res: Response, refreshToken: string): string {
  const maxAge = parseDurationMs(env.JWT_REFRESH_EXPIRES_IN);
  const csrfToken = generateOpaqueToken(24);
  const crossSite = useCrossSiteSecureCookies();

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...baseCookieOptions(),
    maxAge,
  });

  // Double-submit CSRF cookie (readable on same-origin; also returned in JSON response for cross-origin SPAs)
  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    secure: crossSite,
    sameSite: crossSite ? 'none' : 'lax',
    path: '/',
    maxAge,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  });

  return csrfToken;
}

export function clearAuthCookies(res: Response): void {
  const crossSite = useCrossSiteSecureCookies();
  res.clearCookie(REFRESH_COOKIE_NAME, baseCookieOptions());
  res.clearCookie(CSRF_COOKIE_NAME, {
    httpOnly: false,
    secure: crossSite,
    sameSite: crossSite ? 'none' : 'lax',
    path: '/',
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  });
}
