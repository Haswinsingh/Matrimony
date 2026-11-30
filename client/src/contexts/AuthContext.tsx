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
    return () => {
      mounted = false;
    };
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const res = await api.post<{ data: AuthSessionResponse }>('/auth/register', input);
    setAccessToken(res.data.data.accessToken);
    setUser(res.data.data.user);
    return res.data.data.user;
  }, []);

  const login = useCallback(async (input: LoginInput) => {
    const res = await api.post<{ data: AuthSessionResponse }>('/auth/login', input);
    setAccessToken(res.data.data.accessToken);
    setUser(res.data.data.user);
    return res.data.data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  const logoutAll = useCallback(async () => {
    try {
      await api.post('/auth/logout-all');
    } finally {
      setAccessToken(null);
      setUser(null);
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
