import { useState, useEffect } from 'react';
import { AuthContext } from './createAuthContext';
import api from '../services/api';

const connectSocketLazy = (token) =>
  import('../services/socket')
    .then(({ connectSocket }) => connectSocket(token))
    .catch(() => {});

const disconnectSocketLazy = () =>
  import('../services/socket')
    .then(({ disconnectSocket }) => disconnectSocket())
    .catch(() => {});

// 🔒 Cross-origin deployments (Vercel frontend + Render backend) cannot rely
// on SameSite=Lax HttpOnly cookies — the cookie is not sent cross-site.
// We keep the JWT in localStorage and send it as `Authorization: Bearer`
// (the backend `protect` middleware already supports both).
export const getStoredToken = () => localStorage.getItem('token');

const getCachedUser = () => {
  try {
    const token = getStoredToken();
    const rawUser = localStorage.getItem('user');
    if (!token || !rawUser) return null;
    const parsed = JSON.parse(rawUser);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(getCachedUser);
  const [loading, setLoading] = useState(() => !getCachedUser());
  const [error, setError] = useState(null);

  // Initialize auth state from localStorage and verify profile in parallel
  useEffect(() => {
    const initializeAuth = async () => {
      try {
        const token = getStoredToken();
        if (token && getCachedUser()) {
          connectSocketLazy(token);
        }
        const response = await api.get('/auth/profile');
        setUser(response.data);
        localStorage.setItem('user', JSON.stringify(response.data));
        // Connect socket with the stored token (Bearer header auth)
        connectSocketLazy(getStoredToken() || undefined);
      } catch (err) {
        // No active session on server
        setUser(null);
        localStorage.removeItem('user');
        localStorage.removeItem('token');
      }
      setLoading(false);
    };

    initializeAuth();
  }, []);

  // Register user
  const register = async (username, email, password) => {
    setError(null);
    try {
      const response = await api.post('/auth/register', { username, email, password });
      const { token, ...userData } = response.data;
      // Keep token in localStorage for Authorization header (works cross-origin)
      if (token) localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(userData));
      setUser(userData);
      connectSocketLazy(token || undefined);

      return { success: true };
    } catch (err) {
      const errorMessage = err.response?.data?.message || 'Registration failed. Please try again.';
      setError(errorMessage);
      return { success: false, message: errorMessage };
    }
  };

  // Login user
  const login = async (email, password) => {
    setError(null);
    try {
      const response = await api.post('/auth/login', { email, password });
      const { token, ...userData } = response.data;
      // Keep token in localStorage for Authorization header (works cross-origin)
      if (token) localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(userData));
      setUser(userData);
      connectSocketLazy(token || undefined);

      return { success: true };
    } catch (err) {
      const errorMessage = err.response?.data?.message || 'Login failed. Invalid credentials.';
      setError(errorMessage);
      return { success: false, message: errorMessage };
    }
  };

  // Logout user
  const logout = async () => {
    // Inform server to clear cookie before clearing local state/storage
    try {
      await api.post('/auth/logout');
    } catch (err) {
      // ignore network/session errors during logout cleanup
    }
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    await disconnectSocketLazy();
    setUser(null);
    setError(null);
  };

  // Update local user state instantly
  const updateLocalUser = (updatedData) => {
    setUser(updatedData);
    localStorage.setItem('user', JSON.stringify(updatedData));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        // token is stored server-side in an HttpOnly cookie
        loading,
        error,
        setError,
        register,
        login,
        logout,
        updateLocalUser,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
