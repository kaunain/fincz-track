import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { authAPI, userAPI } from './api';
import type { AuthResponse, UserProfile } from '../types';

interface AuthContextValue {
  user: UserProfile | null;
  isAuthenticated: boolean;
  loading: boolean;
  loginWithToken: (token: string) => Promise<void>;
  demoLogin: () => Promise<AuthResponse>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    const token = localStorage.getItem('auth_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await userAPI.getCurrentUser();
      setUser(data);
    } catch {
      localStorage.removeItem('auth_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshUser();
  }, []);

  const loginWithToken = async (token: string) => {
    localStorage.setItem('auth_token', token);
    await refreshUser();
  };

  const demoLogin = async () => {
    const { data } = await authAPI.demoLogin();
    if (data.token) {
      await loginWithToken(data.token);
    }
    return data;
  };

  const logout = () => {
    const token = localStorage.getItem('auth_token');
    if (token) {
      void authAPI.logout().catch(() => {});
    }
    localStorage.removeItem('auth_token');
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        loading,
        loginWithToken,
        demoLogin,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
