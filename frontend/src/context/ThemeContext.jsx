import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { useAuth } from './useAuth';
import { applyThemeFavicon } from '../utils/themeFavicon';

const ThemeContext = createContext();

export const useTheme = () => useContext(ThemeContext);

const defaultTheme = {
  preset: 'cream-citrus',
  primaryColor: '#F0882C',
  msgIncomingBg: '#ECEAC9',
  msgOutgoingBg: 'linear-gradient(135deg, #F0882C 0%, #D9721A 100%)',
  chatBg: '#F7F1E3',
  sidebarBg: '#ECEAC9',
  borderRadius: '16px',
  fontFamily: "'Poppins', 'Times New Roman', 'Inter', sans-serif",
};

// Surface tokens that must flip with the color mode (dark ↔ light).
// These are intentionally NOT set inline in light mode so the stylesheet
// `body.theme-light` palette can take over with correct contrast.
const SURFACE_TOKENS = ['--theme-chat-bg', '--theme-sidebar-bg', '--theme-msg-in-bg'];

const resolveSystemMode = () =>
  window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';

export const ThemeProvider = ({ children }) => {
  const { user, isAuthenticated } = useAuth();
  const [theme, setThemeState] = useState(() => {
    // 1. Try to load from localStorage first for instant render
    const saved = localStorage.getItem('gajim_theme');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.preset === 'default' || parsed.primaryColor === '#7c3aed') {
          return defaultTheme;
        }
        return { ...defaultTheme, ...parsed };
      } catch (e) {
        return defaultTheme;
      }
    }
    return defaultTheme;
  });

  // Color mode: 'dark' | 'light' | 'system' (persisted separately)
  const [mode, setModeState] = useState(() => {
    const saved = localStorage.getItem('gajim_theme_mode');
    return saved === 'dark' || saved === 'system' ? saved : 'light';
  });

  const [systemMode, setSystemMode] = useState(resolveSystemMode);

  // Follow OS preference when mode === 'system'
  useEffect(() => {
    if (mode !== 'system') return undefined;
    const mql = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = (e) => setSystemMode(e.matches ? 'light' : 'dark');
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [mode]);

  // Sync when appearance theme changes in AppearanceContext
  useEffect(() => {
    const handleAppearanceMode = (e) => {
      if (e.detail?.mode && (e.detail.mode === 'light' || e.detail.mode === 'dark') && e.detail.mode !== mode) {
        setModeState(e.detail.mode);
      }
    };
    window.addEventListener('appearance-mode-changed', handleAppearanceMode);
    return () => window.removeEventListener('appearance-mode-changed', handleAppearanceMode);
  }, [mode]);

  const resolvedMode = mode === 'system' ? systemMode : mode;

  // 2. Sync with User data from MongoDB on login
  useEffect(() => {
    if (isAuthenticated && user?.theme) {
      const mergedTheme = { ...defaultTheme, ...user.theme };
      setThemeState(mergedTheme);
      localStorage.setItem('gajim_theme', JSON.stringify(mergedTheme));
    }
  }, [user, isAuthenticated]);

  // 3. Inject CSS Variables dynamically whenever theme changes
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--theme-primary', theme.primaryColor);
    root.style.setProperty('--theme-msg-out-bg', theme.msgOutgoingBg);
    root.style.setProperty('--theme-radius', theme.borderRadius);
    root.style.setProperty('--theme-font', theme.fontFamily);

    let hasCustomAppearanceTheme = false;
    const appearance = localStorage.getItem('appearance_studio_v2');
    try {
      const parsed = JSON.parse(appearance);
      if (parsed && parsed.activeThemeId && parsed.activeThemeId !== 'default') {
        hasCustomAppearanceTheme = true;
      }
    } catch {
      /* ignore JSON parse error */
    }

    if (!hasCustomAppearanceTheme) {
      if (resolvedMode === 'light') {
        // Let the stylesheet's light palette control surfaces for contrast.
        SURFACE_TOKENS.forEach((t) => root.style.removeProperty(t));
      } else {
        root.style.setProperty('--theme-chat-bg', theme.chatBg);
        root.style.setProperty('--theme-sidebar-bg', theme.sidebarBg);
        root.style.setProperty('--theme-msg-in-bg', theme.msgIncomingBg);
      }
    }

    // Apply special classes to body & root for complex themes
    document.body.classList.toggle('theme-glass', theme.preset === 'glassmorphism');
    document.body.classList.toggle('theme-amoled', theme.preset === 'amoled');

    if (resolvedMode === 'light') {
      root.classList.add('theme-light');
      root.classList.remove('theme-dark', 'theme-galaxy');
      document.body.classList.add('theme-light', 'theme-cream-citrus');
      document.body.classList.remove('theme-dark', 'theme-galaxy');
    } else {
      root.classList.remove('theme-light', 'theme-cream-citrus');
      root.classList.add('theme-dark', 'theme-galaxy');
      document.body.classList.remove('theme-light', 'theme-cream-citrus');
      document.body.classList.add('theme-dark', 'theme-galaxy');
    }

    // Native form controls + scrollbars follow the mode
    root.style.colorScheme = resolvedMode === 'light' ? 'light' : 'dark';
    applyThemeFavicon(resolvedMode === 'dark');
  }, [theme, resolvedMode]);

  // Update theme locally and persist to MongoDB
  const updateTheme = useCallback(async (newThemeUpdates) => {
    const updatedTheme = { ...theme, ...newThemeUpdates };
    setThemeState(updatedTheme);
    localStorage.setItem('gajim_theme', JSON.stringify(updatedTheme));

    if (isAuthenticated) {
      try {
        await api.put('/users/theme', { theme: newThemeUpdates });
      } catch (err) {
        console.error('Failed to save theme to server:', err);
      }
    }
  }, [theme, isAuthenticated]);

  const resetTheme = useCallback(async () => {
    setThemeState(defaultTheme);
    localStorage.removeItem('gajim_theme');
    if (isAuthenticated) {
      try {
        await api.put('/users/theme', { theme: defaultTheme });
      } catch (err) {
        console.error('Failed to reset theme on server:', err);
      }
    }
  }, [isAuthenticated]);

  // Toggle color mode: 'dark' | 'light' | 'system'
  const setMode = useCallback((nextMode) => {
    if (!['dark', 'light', 'system'].includes(nextMode)) return;
    setModeState(nextMode);
    localStorage.setItem('gajim_theme_mode', nextMode);
  }, []);

  const toggleTheme = useCallback(() => {
    const nextMode = resolvedMode === 'dark' ? 'light' : 'dark';
    setModeState(nextMode);
    localStorage.setItem('gajim_theme_mode', nextMode);
    const nextThemeId = nextMode === 'light' ? 'cream-citrus' : 'galaxy';
    try {
      const savedAppearance = localStorage.getItem('appearance_studio_v2');
      const parsed = savedAppearance ? JSON.parse(savedAppearance) : {};
      localStorage.setItem('appearance_studio_v2', JSON.stringify({
        ...parsed,
        activeThemeId: nextThemeId,
        activeEffectId: nextMode === 'light' ? 'none' : 'stars',
      }));
    } catch {
      /* ignore localStorage error */
    }
    window.dispatchEvent(new CustomEvent('app-theme-changed', { detail: { themeId: nextThemeId, mode: nextMode } }));
  }, [resolvedMode]);

  return (
    <ThemeContext.Provider
      value={{ theme, updateTheme, resetTheme, defaultTheme, mode, setMode, resolvedMode, toggleTheme }}
    >
      {children}
    </ThemeContext.Provider>
  );
};
