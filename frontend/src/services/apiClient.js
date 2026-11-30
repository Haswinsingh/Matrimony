/**
 * Central API client for all backend requests.
 * Automatically attaches the Firebase ID token to every request.
 * Never sends MONGODB_URI or backend secrets.
 */

import { getAuth } from 'firebase/auth';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? 'http://localhost:4000' : '');

/**
 * Returns the current user's Firebase ID token (refreshes if needed).
 * Returns null when the user is not signed in.
 */
async function getIdToken() {
  const user = getAuth().currentUser;
  if (!user) return null;
  return user.getIdToken(/* forceRefresh */ false);
}

/**
 * Core fetch wrapper.
 * @param {string} path   – API path, e.g. '/api/profiles'
 * @param {object} opts   – fetch options
 * @param {boolean} auth  – attach Firebase token (default: true)
 */
async function request(path, opts = {}, auth = true) {
  if (!BASE_URL) {
    throw new Error('VITE_API_BASE_URL must be configured for production API requests.');
  }
  const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };

  if (auth) {
    const token = await getIdToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${BASE_URL}${path}`, { ...opts, headers });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const err = new Error(body.error || `HTTP ${response.status}`);
    err.status = response.status;
    err.data   = body;
    throw err;
  }

  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

export const apiClient = {
  get:    (path, auth = true)         => request(path, { method: 'GET' }, auth),
  post:   (path, body, auth = true)   => request(path, { method: 'POST',   body: JSON.stringify(body) }, auth),
  patch:  (path, body, auth = true)   => request(path, { method: 'PATCH',  body: JSON.stringify(body) }, auth),
  put:    (path, body, auth = true)   => request(path, { method: 'PUT',    body: JSON.stringify(body) }, auth),
  delete: (path, auth = true)         => request(path, { method: 'DELETE' }, auth),
};

export default apiClient;
