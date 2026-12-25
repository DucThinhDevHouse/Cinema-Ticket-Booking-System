import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest, setAccessToken } from '@/lib/apiClient.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const setSession = useCallback((nextUser, accessToken) => {
    setAccessToken(accessToken);
    setUser(nextUser);
  }, []);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const res = await apiRequest('/auth/refresh', { method: 'POST' });
      if (res?.data?.accessToken && res?.data?.user) {
        setSession(res.data.user, res.data.accessToken);
        return res.data.user;
      }
      clearSession();
      return null;
    } catch {
      clearSession();
      return null;
    }
  }, [clearSession, setSession]);

  useEffect(() => {
    let active = true;
    refreshSession().finally(() => {
      if (active) setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [refreshSession]);

  const login = useCallback(
    async ({ email, password }) => {
      const res = await apiRequest('/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      setSession(res.data.user, res.data.accessToken);
      return res.data;
    },
    [setSession]
  );

  const loginWithGoogle = useCallback(
    async (credential) => {
      const res = await apiRequest('/auth/google', {
        method: 'POST',
        body: { credential },
      });
      setSession(res.data.user, res.data.accessToken);
      return res.data;
    },
    [setSession]
  );

  const register = useCallback(async (payload) => {
    const res = await apiRequest('/auth/register', {
      method: 'POST',
      body: payload,
    });
    return res.data;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      login,
      loginWithGoogle,
      register,
      logout,
      refreshSession,
      setSession,
      clearSession,
    }),
    [user, isLoading, login, loginWithGoogle, register, logout, refreshSession, setSession, clearSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    return {
      user: null,
      isAuthenticated: false,
      isLoading: false,
      login: async () => {},
      loginWithGoogle: async () => {},
      register: async () => {},
      logout: async () => {},
      refreshSession: async () => null,
      setSession: () => {},
      clearSession: () => {},
    };
  }
  return ctx;
}
