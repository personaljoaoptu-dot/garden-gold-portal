import React, { createContext, useContext, useState, useEffect } from 'react';
import { Profile } from '../types';
import { api } from '../lib/api';
import { MockStorageDatabase } from '../lib/mockDatabase';

interface AuthContextType {
  user: Profile | null;
  loading: boolean;
  isSupabaseLive: boolean;
  login: (cref: string, password: string) => Promise<{ success: boolean; error?: string }>;
  register: (fullName: string, cref: string, password: string, phone?: string, email?: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  updateProfile: (updated: Partial<Profile>) => Promise<boolean>;
  saveOwnProfile: (data: {
    full_name: string;
    email: string;
    phone: string;
    current_password?: string;
    new_password?: string;
  }) => Promise<{ success: boolean; error?: string }>;
  resetDatabase: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    async function initAuth() {
      try {
        const res = await api.getCurrentSession();
        if (res.success && res.profile) {
          setUser(res.profile);
          MockStorageDatabase.setCurrentUser(res.profile);
        } else {
          setUser(null);
          MockStorageDatabase.setCurrentUser(null);
        }
      } catch (err) {
        console.error('Erro na inicialização de autenticação:', err);
        setUser(null);
      } finally {
        setLoading(false);
      }
    }

    initAuth();

    const handleUnauthorized = () => {
      setUser(null);
      MockStorageDatabase.setCurrentUser(null);
    };
    window.addEventListener('gg-unauthorized', handleUnauthorized);
    return () => window.removeEventListener('gg-unauthorized', handleUnauthorized);
  }, []);

  const login = async (cref: string, password: string): Promise<{ success: boolean; error?: string }> => {
    setLoading(true);
    try {
      const res = await api.login(cref, password);
      if (res.success && res.profile) {
        setUser(res.profile);
        MockStorageDatabase.setCurrentUser(res.profile);
        return { success: true };
      }
      return { success: false, error: res.error || 'CREF ou senha inválidos.' };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Erro ao realizar login.' };
    } finally {
      setLoading(false);
    }
  };

  const register = async (
    fullName: string,
    cref: string,
    password: string,
    phone?: string,
    email?: string
  ): Promise<{ success: boolean; error?: string }> => {
    setLoading(true);
    try {
      const res = await api.register(fullName, cref, password, phone, email);
      if (res.success && res.profile) {
        setUser(res.profile);
        MockStorageDatabase.setCurrentUser(res.profile);
        return { success: true };
      }
      return { success: false, error: res.error || 'Erro ao realizar cadastro.' };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Erro ao cadastrar.' };
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    await api.logout();
    setUser(null);
    MockStorageDatabase.setCurrentUser(null);
  };

  const updateProfile = async (updated: Partial<Profile>): Promise<boolean> => {
    if (!user) return false;
    const merged: Profile = { ...user, ...updated, updated_at: new Date().toISOString() };
    setUser(merged);
    MockStorageDatabase.setCurrentUser(merged);
    return true;
  };

  const saveOwnProfile = async (data: {
    full_name: string;
    email: string;
    phone: string;
    current_password?: string;
    new_password?: string;
  }): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Usuário não autenticado.' };
    const res = await api.updateOwnProfile(user.id, data);
    if (res.success && res.profile) {
      setUser(res.profile);
      MockStorageDatabase.setCurrentUser(res.profile);
      return { success: true };
    }
    return { success: false, error: res.error || 'Erro ao salvar seus dados.' };
  };

  const resetDatabase = async () => {
    await api.reset();
    MockStorageDatabase.resetToSeed();
    setUser(null);
    window.location.reload();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isSupabaseLive: true,
        login,
        register,
        logout,
        updateProfile,
        saveOwnProfile,
        resetDatabase
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth deve ser utilizado dentro de AuthProvider');
  return context;
};
