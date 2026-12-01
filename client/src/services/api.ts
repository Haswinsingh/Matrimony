import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

const DEFAULT_API_ORIGIN = import.meta.env.PROD
  ? 'https://matrimony-bxzo.vercel.app'
  : 'http://localhost:5000';

export function resolveApiBaseUrl(rawUrl?: string): string {
  const candidate = rawUrl?.trim();
  const isHostedBrowser =
    typeof window !== 'undefined' &&
    Boolean(window.location?.hostname) &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1';

  const pointsToLocalhost =
    Boolean(candidate) && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(candidate!);

  const safeOrigin =
    candidate && candidate.length > 0 && !(isHostedBrowser && pointsToLocalhost)
      ? candidate
      : isHostedBrowser
        ? 'https://matrimony-bxzo.vercel.app'
        : DEFAULT_API_ORIGIN;

  const base = safeOrigin.replace(/\/+$/, '');
  if (base.endsWith('/api/v1')) {
    return base;
  }
  return `${base}/api/v1`;
}

const API_BASE_URL = resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL);
const CSRF_STORAGE_KEY = 'tm_csrf_token';

let accessTokenStore: string | null = null;
let csrfTokenStore: string | null = null;
let refreshPromise: Promise<string | null> | null = null;

export function setAccessToken(token: string | null): void {
  accessTokenStore = token;
}

export function getAccessToken(): string | null {
  return accessTokenStore;
}

function setCsrfToken(token: string | null): void {
  csrfTokenStore = token;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      if (token) {
        window.sessionStorage.setItem(CSRF_STORAGE_KEY, token);
      } else {
        window.sessionStorage.removeItem(CSRF_STORAGE_KEY);
      }
    }
  } catch {
    // Ignore restricted storage contexts
  }
}

function getCookie(name: string): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[2]) : undefined;
}

function getCsrfToken(): string | undefined {
  if (csrfTokenStore) return csrfTokenStore;
  const fromCookie = getCookie(CSRF_STORAGE_KEY);
  if (fromCookie) return fromCookie;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage.getItem(CSRF_STORAGE_KEY) ?? undefined;
    }
  } catch {
    // Ignore restricted storage contexts
  }
  return undefined;
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (accessTokenStore) {
    config.headers.Authorization = `Bearer ${accessTokenStore}`;
  }

  const csrfToken = getCsrfToken();
  if (csrfToken) {
    config.headers['X-CSRF-Token'] = csrfToken;
  }

  return config;
});

async function silentRefresh(): Promise<string | null> {
  try {
    const csrfToken = getCsrfToken();
    const res = await axios.post(
      `${API_BASE_URL}/auth/refresh`,
      {},
      {
        withCredentials: true,
        headers: csrfToken ? { 'X-CSRF-Token': csrfToken } : {},
      },
    );
    const newAccessToken: string | undefined = res.data?.data?.accessToken;
    const newCsrfToken: string | undefined = res.data?.data?.csrfToken;
    if (newCsrfToken) {
      setCsrfToken(newCsrfToken);
    }
    if (newAccessToken) {
      setAccessToken(newAccessToken);
      return newAccessToken;
    }
    setAccessToken(null);
    setCsrfToken(null);
    return null;
  } catch {
    setAccessToken(null);
    setCsrfToken(null);
    return null;
  }
}

api.interceptors.response.use(
  (response) => {
    const responseCsrf: string | undefined = response.data?.data?.csrfToken;
    if (responseCsrf) {
      setCsrfToken(responseCsrf);
    }
    if (response.config?.url?.includes('/auth/logout')) {
      setCsrfToken(null);
    }
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined;

    if (originalRequest?.url?.includes('/auth/logout')) {
      setCsrfToken(null);
    }

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/login') &&
      !originalRequest.url?.includes('/auth/register') &&
      !originalRequest.url?.includes('/auth/refresh')
    ) {
      originalRequest._retry = true;

      if (!refreshPromise) {
        refreshPromise = silentRefresh().finally(() => {
          refreshPromise = null;
        });
      }

      const newToken = await refreshPromise;
      if (newToken) {
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return api(originalRequest);
      }
    }

    return Promise.reject(error);
  },
);
