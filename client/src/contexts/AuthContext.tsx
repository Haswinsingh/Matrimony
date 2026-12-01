import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, setAccessToken } from '../services/api';
import type { AuthSessionResponse, AuthUser, Gender } from '../types/auth';

interface RegisterInput {
  fullName: string;
  email: string;
  mobile: string;
  password: string;
  gender: Gender;
}

interface LoginInput {
  identifier: string;
  password: string;
  portalGender?: Gender;
}

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  register: (input: RegisterInput) => Promise<AuthUser>;
  login: (input: LoginInput) => Promise<AuthUser>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (user: AuthUser | null) => void;
}

const AUTH_SYNC_STORAGE_KEY = 'tm_auth_sync';

function broadcastAuthEvent(event: 'LOGIN' | 'LOGOUT', userId?: string) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        AUTH_SYNC_STORAGE_KEY,
        JSON.stringify({ event, userId: userId ?? null, ts: Date.now() }),
      );
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.get<{ data: { user: AuthUser } }>('/auth/me');
      setUser(res.data.data.user);
    } catch {
      setUser(null);
      setAccessToken(null);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    async function restoreSession() {
      try {
        const res = await api.post<{ data: AuthSessionResponse }>('/auth/refresh');
        if (!mounted) return;
        setAccessToken(res.data.data.accessToken);
        setUser(res.data.data.user);
      } catch {
        if (!mounted) return;
        setAccessToken(null);
        setUser(null);
      } finally {
        if (mounted) setIsLoading(false);
      }
    }
    void restoreSession();

    const handleStorageSync = (e: StorageEvent) => {
      if (e.key !== AUTH_SYNC_STORAGE_KEY || !e.newValue) return;
      try {
        const payload = JSON.parse(e.newValue) as { event?: string };
        if (payload.event === 'LOGOUT') {
          setAccessToken(null);
          setUser(null);
        } else if (payload.event === 'LOGIN') {
          void restoreSession();
        }
      } catch {
        // Ignore malformed storage payload
      }
    };

    window.addEventListener('storage', handleStorageSync);
    return () => {
      mounted = false;
      window.removeEventListener('storage', handleStorageSync);
    };
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    setAccessToken(null);
    setUser(null);
    const res = await api.post<{ data: AuthSessionResponse }>('/auth/register', input);
    setAccessToken(res.data.data.accessToken);
    setUser(res.data.data.user);
    broadcastAuthEvent('LOGIN', res.data.data.user.id);
    return res.data.data.user;
  }, []);

  const login = useCallback(async (input: LoginInput) => {
    // Clear any prior cached client session state before portal sign-in
    setAccessToken(null);
    setUser(null);

    const endpoint =
      input.portalGender === 'MALE'
        ? '/auth/login/male'
        : input.portalGender === 'FEMALE'
          ? '/auth/login/female'
          : '/auth/login';

    const res = await api.post<{ data: AuthSessionResponse }>(endpoint, {
      identifier: input.identifier,
      password: input.password,
      ...(input.portalGender ? { portalGender: input.portalGender } : {}),
    });

    setAccessToken(res.data.data.accessToken);
    setUser(res.data.data.user);
    broadcastAuthEvent('LOGIN', res.data.data.user.id);
    return res.data.data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setAccessToken(null);
      setUser(null);
      broadcastAuthEvent('LOGOUT');
    }
  }, []);

  const logoutAll = useCallback(async () => {
    try {
      await api.post('/auth/logout-all');
    } finally {
      setAccessToken(null);
      setUser(null);
      broadcastAuthEvent('LOGOUT');
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        register,
        login,
        logout,
        logoutAll,
        refreshUser,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
