import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  applyPaletteToDocument,
  DEFAULT_PALETTE_CONFIG,
  getCommunityPreferences,
  getReadingPreferences,
  loadStoredPaletteConfig,
  PALETTE_STORAGE_KEY,
  resolveTokensForMode,
  sanitizePaletteConfig,
  saveCommunityPreferences,
  saveReadingPreferences,
  type CommunityPreferences,
  type CustomPaletteColors,
  type PalettePresetId,
  type ReadingPreferences,
  type ThemeTokens,
  type UserPaletteConfig
} from '../lib/palette';
import { supabase } from '../lib/supabase';

export type AppTheme = 'dark' | 'light';

interface ThemeContextValue {
  theme: AppTheme;
  setTheme: (theme: AppTheme) => void;
  toggleTheme: () => void;
  palette: UserPaletteConfig;
  tokens: ThemeTokens;
  setPalettePreset: (presetId: PalettePresetId) => void;
  updateCustomColors: (patch: Partial<CustomPaletteColors>) => void;
  resetPalette: () => void;
  readingPrefs: ReadingPreferences;
  updateReadingPrefs: (patch: Partial<ReadingPreferences>) => void;
  communityPrefs: CommunityPreferences;
  updateCommunityPrefs: (patch: Partial<CommunityPreferences>) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

const STORAGE_KEY = 'luminous-theme';

function getInitialTheme(): AppTheme {
  if (typeof window === 'undefined') return 'dark';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<AppTheme>(getInitialTheme);
  const [palette, setPalette] = useState<UserPaletteConfig>(loadStoredPaletteConfig);
  const [readingPrefs, setReadingPrefs] = useState<ReadingPreferences>(getReadingPreferences);
  const [communityPrefs, setCommunityPrefs] = useState<CommunityPreferences>(getCommunityPreferences);

  const tokens = useMemo(() => resolveTokensForMode(palette, theme), [palette, theme]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }

    applyPaletteToDocument(theme, palette);
  }, [palette, theme]);

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', communityPrefs.reduceMotion);
  }, [communityPrefs.reduceMotion]);

  // Listen for account-synced palette updates emitted when a user signs in
  useEffect(() => {
    function handlePaletteSync(e: Event) {
      const detail = (e as CustomEvent<unknown>).detail;
      const valid = sanitizePaletteConfig(detail);
      if (!valid) return;
      setPalette(valid);
      try {
        window.localStorage.setItem(PALETTE_STORAGE_KEY, JSON.stringify(valid));
      } catch {
        // ignore
      }
    }
    window.addEventListener('luminous-palette-sync', handlePaletteSync);
    return () => window.removeEventListener('luminous-palette-sync', handlePaletteSync);
  }, []);

  const persistPalette = useCallback((next: UserPaletteConfig) => {
    setPalette(next);
    try {
      window.localStorage.setItem(PALETTE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }

    // Best-effort sync to authenticated user metadata so preferences roam across devices
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        void supabase.auth.updateUser({ data: { color_palette: next } });
      }
    });
  }, []);

  const setPalettePreset = useCallback(
    (presetId: PalettePresetId) => {
      persistPalette({
        ...palette,
        presetId
      });
    },
    [palette, persistPalette]
  );

  const updateCustomColors = useCallback(
    (patch: Partial<CustomPaletteColors>) => {
      const candidate = sanitizePaletteConfig({
        presetId: 'custom',
        custom: { ...palette.custom, ...patch }
      });
      if (candidate) {
        persistPalette(candidate);
      }
    },
    [palette.custom, persistPalette]
  );

  const resetPalette = useCallback(() => {
    persistPalette(DEFAULT_PALETTE_CONFIG);
  }, [persistPalette]);

  const updateReadingPrefs = useCallback(
    (patch: Partial<ReadingPreferences>) => {
      const next: ReadingPreferences = { ...readingPrefs, ...patch };
      setReadingPrefs(next);
      saveReadingPreferences(next);
    },
    [readingPrefs]
  );

  const updateCommunityPrefs = useCallback(
    (patch: Partial<CommunityPreferences>) => {
      const next: CommunityPreferences = { ...communityPrefs, ...patch };
      setCommunityPrefs(next);
      saveCommunityPreferences(next);
    },
    [communityPrefs]
  );

  const setTheme = (next: AppTheme) => setThemeState(next);
  const toggleTheme = () => setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        palette,
        tokens,
        setPalettePreset,
        updateCustomColors,
        resetPalette,
        readingPrefs,
        updateReadingPrefs,
        communityPrefs,
        updateCommunityPrefs
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
