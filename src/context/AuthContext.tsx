import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { getAuthToken, onUnauthorized, setAuthToken } from '../api/client';
import { getMyProfile, login as loginApi, logout as logoutApi } from '../api/endpoints';
import type { LoginRequest, UserProfile } from '../types/api';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (credentials: LoginRequest) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  setUser: (user: UserProfile | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export class ManagerRoleRequiredError extends Error {
  constructor() {
    super('관리자 계정만 웹 콘솔에 로그인할 수 있습니다. 작업자는 모바일 앱을 이용해 주세요.');
    this.name = 'ManagerRoleRequiredError';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(() => Boolean(getAuthToken()));

  const refreshProfile = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const profile = await getMyProfile();
      if (profile.role !== 'manager') {
        setAuthToken(null);
        setUser(null);
        return;
      }
      setUser(profile);
    } catch {
      setAuthToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);

  useEffect(() => {
    return onUnauthorized(() => {
      setUser(null);
    });
  }, []);

  const login = useCallback(async (credentials: LoginRequest) => {
    const res = await loginApi(credentials);
    if (res.user.role !== 'manager') {
      setAuthToken(null);
      throw new ManagerRoleRequiredError();
    }
    setAuthToken(res.token);
    try {
      const profile = await getMyProfile();
      setUser(profile);
    } catch {
      setUser({
        id: res.user.id,
        name: res.user.name,
        role: res.user.role,
        team: res.user.team,
        site: res.user.site,
        phone: null,
        notify: { status_change: true, info_request: true },
      });
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      if (getAuthToken()) {
        await logoutApi();
      }
    } catch {
      // 이미 만료된 토큰이어도 클라이언트 로그아웃 진행
    } finally {
      setAuthToken(null);
      setUser(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      login,
      logout,
      refreshProfile,
      setUser,
    }),
    [user, loading, login, logout, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
