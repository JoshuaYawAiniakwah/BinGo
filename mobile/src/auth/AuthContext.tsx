import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ApiError, apiFetch } from '../api/client';
import { clearToken, loadToken, saveToken } from './storage';

export type Role = 'resident' | 'collector';

export type User = {
  id: string;
  name: string;
  phone: string;
  role: Role;
};

type SignupInput = { name: string; phone: string; password: string; role: Role };

type AuthState = {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (phone: string, password: string) => Promise<void>;
  signup: (input: SignupInput) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

type AuthResponse = { token: string; user: User };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // On launch: if a token is saved, ask the server who it belongs to
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const saved = await loadToken();
        if (!saved) return;
        const data = await apiFetch<{ user: User }>('/auth/me', { token: saved });
        if (!cancelled) {
          setToken(saved);
          setUser(data.user);
        }
      } catch (err) {
        // 401 means the token is invalid or expired, so forget it.
        // A network problem keeps the token for next time.
        if (err instanceof ApiError && err.status === 401) await clearToken();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const finishLogin = useCallback(async (data: AuthResponse) => {
    await saveToken(data.token);
    setToken(data.token);
    setUser(data.user);
  }, []);

  const login = useCallback(
    async (phone: string, password: string) => {
      const data = await apiFetch<AuthResponse>('/auth/login', {
        method: 'POST',
        body: { phone, password },
      });
      await finishLogin(data);
    },
    [finishLogin]
  );

  const signup = useCallback(
    async (input: SignupInput) => {
      const data = await apiFetch<AuthResponse>('/auth/signup', {
        method: 'POST',
        body: input,
      });
      await finishLogin(data);
    },
    [finishLogin]
  );

  const logout = useCallback(async () => {
    await clearToken();
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, token, loading, login, signup, logout }),
    [user, token, loading, login, signup, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
