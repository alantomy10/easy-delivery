import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setToken } from '../services/api';
import { LoginResponse } from '../types';

interface AuthState {
  isLoading: boolean;
  isSignedIn: boolean;
  userId: number | null;
  userName: string;
  role: 'manager' | 'agent' | null;
  agentId: number | null;
  token: string | null;
}

interface AuthContextType extends AuthState {
  signIn: (data: LoginResponse) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

const STORAGE_KEY = '@easydelivery_auth';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    isLoading: true,
    isSignedIn: false,
    userId: null,
    userName: '',
    role: null,
    agentId: null,
    token: null,
  });

  useEffect(() => {
    loadStoredAuth();
  }, []);

  async function loadStoredAuth() {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) {
        const data = JSON.parse(stored);
        setToken(data.token);
        setState({
          isLoading: false,
          isSignedIn: true,
          userId: data.userId,
          userName: data.userName,
          role: data.role,
          agentId: data.agentId,
          token: data.token,
        });
      } else {
        setState(prev => ({ ...prev, isLoading: false }));
      }
    } catch {
      setState(prev => ({ ...prev, isLoading: false }));
    }
  }

  async function signIn(data: LoginResponse) {
    setToken(data.token);
    const authData = {
      userId: data.user_id,
      userName: data.name,
      role: data.role,
      agentId: data.agent_id || null,
      token: data.token,
    };
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(authData));
    setState({
      isLoading: false,
      isSignedIn: true,
      ...authData,
    });
  }

  async function signOut() {
    setToken(null);
    await AsyncStorage.removeItem(STORAGE_KEY);
    setState({
      isLoading: false,
      isSignedIn: false,
      userId: null,
      userName: '',
      role: null,
      agentId: null,
      token: null,
    });
  }

  return (
    <AuthContext.Provider value={{ ...state, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
