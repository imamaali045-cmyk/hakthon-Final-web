import React, { createContext, useCallback, useContext, useState } from 'react';
import { authApi, setAuthToken } from '../services/api';
import type { ProviderProfile, User } from '../types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  providerProfile: ProviderProfile | null;
  isAuthenticated: boolean;
  setSession: (payload: {
    token: string;
    user: User;
    providerProfile?: ProviderProfile | null;
  }) => void;
  refreshProfile: () => Promise<void>;
  updateWalletBalance: (balance: number) => void;
  setProviderProfile: React.Dispatch<React.SetStateAction<ProviderProfile | null>>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [providerProfile, setProviderProfile] = useState<ProviderProfile | null>(null);

  const setSession = useCallback(
    (payload: {
      token: string;
      user: User;
      providerProfile?: ProviderProfile | null;
    }) => {
      setAuthToken(payload.token);
      setToken(payload.token);
      setUser(payload.user);
      setProviderProfile(payload.providerProfile ?? null);
    },
    []
  );

  const refreshProfile = useCallback(async () => {
    if (!token) return;
    const data = await authApi.getMe();
    setUser(data.user);
    setProviderProfile(data.providerProfile ?? null);
  }, [token]);

  const updateWalletBalance = useCallback((balance: number) => {
    setUser((prev) => (prev ? { ...prev, walletBalance: balance } : prev));
  }, []);

  const logout = useCallback(() => {
    setAuthToken(null);
    setToken(null);
    setUser(null);
    setProviderProfile(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        providerProfile,
        isAuthenticated: Boolean(user && token),
        setSession,
        refreshProfile,
        updateWalletBalance,
        setProviderProfile,
        logout,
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
