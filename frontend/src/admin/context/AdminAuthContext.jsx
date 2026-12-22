import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import adminApi, {
  ADMIN_PROFILE_KEY,
  clearAdminSession,
  getAdminToken,
  setAdminSession
} from '../api/adminApi';

const AdminAuthContext = createContext(null);

const readStoredAdmin = () => {
  try {
    const raw = localStorage.getItem(ADMIN_PROFILE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export function AdminAuthProvider({ children }) {
  const [admin, setAdmin] = useState(readStoredAdmin);
  const [loading, setLoading] = useState(() => Boolean(getAdminToken()));

  const refresh = useCallback(async () => {
    const token = getAdminToken();
    if (!token) {
      clearAdminSession();
      setAdmin(null);
      setLoading(false);
      return null;
    }
    try {
      const { data } = await adminApi.get('/admin/auth/me');
      const profile = data?.admin || data?.data || null;
      if (!profile) {
        clearAdminSession();
        setAdmin(null);
        return null;
      }
      setAdmin(profile);
      setAdminSession(token, profile);
      return profile;
    } catch {
      clearAdminSession();
      setAdmin(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const completeLogin = useCallback((payload) => {
    setAdminSession(payload.token, payload.admin);
    setAdmin(payload.admin);
    return payload.admin;
  }, []);

  const login = useCallback(async (email, password) => {
    const { data } = await adminApi.post('/admin/auth/login', { email, password });
    if (data.mfaRequired) {
      return { mfaRequired: true, challengeToken: data.challengeToken };
    }
    const loggedIn = completeLogin(data);
    return { mfaRequired: false, admin: loggedIn };
  }, [completeLogin]);

  const loginWithGoogle = useCallback(async (idToken) => {
    const { data } = await adminApi.post('/admin/auth/google', { idToken });
    if (data.mfaRequired) {
      return { mfaRequired: true, challengeToken: data.challengeToken };
    }
    const loggedIn = completeLogin(data);
    return { mfaRequired: false, admin: loggedIn };
  }, [completeLogin]);

  const verifyMfa = useCallback(async (challengeToken, code) => {
    const { data } = await adminApi.post('/admin/auth/mfa', { challengeToken, code });
    const loggedIn = completeLogin(data);
    return loggedIn;
  }, [completeLogin]);

  const logout = useCallback(async () => {
    try {
      await adminApi.post('/admin/auth/logout');
    } catch {
      /* session may already be invalid */
    }
    clearAdminSession();
    setAdmin(null);
  }, []);

  const hasPermission = useCallback((permission) => {
    if (!admin) return false;
    const permissions = admin.permissions || [];
    return permissions.includes('*') || permissions.includes(permission) || admin.role === 'super_admin';
  }, [admin]);

  const hasAnyPermission = useCallback((list = []) => {
    if (!admin) return false;
    const permissions = admin.permissions || [];
    if (permissions.includes('*') || admin.role === 'super_admin') return true;
    return list.some((permission) => permissions.includes(permission));
  }, [admin]);

  const value = useMemo(() => ({
    admin,
    loading,
    login,
    loginWithGoogle,
    verifyMfa,
    logout,
    refresh,
    hasPermission,
    hasAnyPermission,
    setAdmin
  }), [admin, loading, login, loginWithGoogle, verifyMfa, logout, refresh, hasPermission, hasAnyPermission]);

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export const useAdminAuth = () => {
  const context = useContext(AdminAuthContext);
  if (!context) throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  return context;
};
