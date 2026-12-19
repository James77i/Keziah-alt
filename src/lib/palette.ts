export type PalettePresetId =
  | 'luminous-gold'
  | 'midnight-sapphire'
  | 'crimson-velvet'
  | 'emerald-botanical'
  | 'amethyst-dusk'
  | 'warm-parchment'
  | 'custom';

export interface ThemeTokens {
  accent: string;
  accentHover: string;
  accentStrong: string;
  accentFg: string;
  canvas: string;
  surface: string;
  sidebar: string;
  footer: string;
}

export interface PalettePreset {
  id: Exclude<PalettePresetId, 'custom'>;
  name: string;
  subtitle: string;
  light: ThemeTokens;
  dark: ThemeTokens;
}

export interface CustomPaletteColors {
  lightAccent: string;
  darkAccent: string;
  lightCanvas: string;
  lightSurface: string;
  darkCanvas: string;
  darkSurface: string;
}

export interface UserPaletteConfig {
  presetId: PalettePresetId;
  custom: CustomPaletteColors;
}

export type DefaultReaderCanvas = 'auto' | 'midnight' | 'paper' | 'sepia';
export type DefaultReadingMode = 'vertical' | 'horizontal';

export interface ReadingPreferences {
  defaultMode: DefaultReadingMode;
  defaultFontSize: number;
  defaultCanvas: DefaultReaderCanvas;
}

export interface CommunityPreferences {
  incomingNotifications: boolean;
  deviceNotifications: boolean;
  reduceMotion: boolean;
}

export const PALETTE_STORAGE_KEY = 'luminous-palette-v1';
export const READING_PREFS_STORAGE_KEY = 'luminous-reading-prefs-v1';
export const COMMUNITY_PREFS_STORAGE_KEY = 'luminous-community-prefs-v1';

export const DEFAULT_CUSTOM_COLORS: CustomPaletteColors = {
  lightAccent: '#b98b4d',
  darkAccent: '#dfb777',
  lightCanvas: '#F2F3F5',
  lightSurface: '#FFFFFF',
  darkCanvas: '#000000',
  darkSurface: '#121212'
};

export const DEFAULT_PALETTE_CONFIG: UserPaletteConfig = {
  presetId: 'luminous-gold',
  custom: { ...DEFAULT_CUSTOM_COLORS }
};

export const DEFAULT_READING_PREFERENCES: ReadingPreferences = {
  defaultMode: 'vertical',
  defaultFontSize: 19,
  defaultCanvas: 'auto'
};

export const DEFAULT_COMMUNITY_PREFERENCES: CommunityPreferences = {
  incomingNotifications: true,
  deviceNotifications: true,
  reduceMotion: false
};

export const PALETTE_PRESETS: PalettePreset[] = [
  {
    id: 'luminous-gold',
    name: 'Luminous Gold',
    subtitle: 'Signature warm brass & pure obsidian',
    light: {
      accent: '#b98b4d',
      accentHover: '#a67a3e',
      accentStrong: '#8a642f',
      accentFg: '#ffffff',
      canvas: '#F2F3F5',
      surface: '#ffffff',
      sidebar: '#ffffff',
      footer: '#E8EAEE'
    },
    dark: {
      accent: '#dfb777',
      accentHover: '#e7c793',
      accentStrong: '#dfb777',
      accentFg: '#000000',
      canvas: '#000000',
      surface: '#121212',
      sidebar: '#0d0d0d',
      footer: '#000000'
    }
  },
  {
    id: 'midnight-sapphire',
    name: 'Midnight Sapphire',
    subtitle: 'Crisp slate neutral & cobalt ink',
    light: {
      accent: '#2563EB',
      accentHover: '#1D4ED8',
      accentStrong: '#1E40AF',
      accentFg: '#ffffff',
      canvas: '#EEF2F7',
      surface: '#ffffff',
      sidebar: '#ffffff',
      footer: '#E3E9F2'
    },
    dark: {
      accent: '#60A5FA',
      accentHover: '#93C5FD',
      accentStrong: '#60A5FA',
      accentFg: '#06101F',
      canvas: '#050811',
      surface: '#0F1629',
      sidebar: '#0B1120',
      footer: '#050811'
    }
  },
  {
    id: 'crimson-velvet',
    name: 'Crimson Velvet',
    subtitle: 'Deep burgundy inspired by Crimson Trails',
    light: {
      accent: '#B91C1C',
      accentHover: '#991B1B',
      accentStrong: '#881337',
      accentFg: '#ffffff',
      canvas: '#F6F1F2',
      surface: '#ffffff',
      sidebar: '#ffffff',
      footer: '#ECE4E6'
    },
    dark: {
      accent: '#F87171',
      accentHover: '#FCA5A5',
      accentStrong: '#F87171',
      accentFg: '#140507',
      canvas: '#0A0506',
      surface: '#170D10',
      sidebar: '#12090C',
      footer: '#0A0506'
    }
  },
  {
    id: 'emerald-botanical',
    name: 'Emerald Botanical',
    subtitle: 'Calm sage mist & deep forest teal',
    light: {
      accent: '#0F766E',
      accentHover: '#115E59',
      accentStrong: '#134E4A',
      accentFg: '#ffffff',
      canvas: '#EFF4F2',
      surface: '#ffffff',
      sidebar: '#ffffff',
      footer: '#E3ECE8'
    },
    dark: {
      accent: '#34D399',
      accentHover: '#6EE7B7',
      accentStrong: '#34D399',
      accentFg: '#04140E',
      canvas: '#050C0A',
      surface: '#0E1A16',
      sidebar: '#091410',
      footer: '#050C0A'
    }
  },
  {
    id: 'amethyst-dusk',
    name: 'Amethyst Dusk',
    subtitle: 'Evening violet & quiet lavender ink',
    light: {
      accent: '#7C3AED',
      accentHover: '#6D28D9',
      accentStrong: '#5B21B6',
      accentFg: '#ffffff',
      canvas: '#F3F1F7',
      surface: '#ffffff',
      sidebar: '#ffffff',
      footer: '#E9E5F0'
    },
    dark: {
      accent: '#C084FC',
      accentHover: '#D8B4FE',
      accentStrong: '#C084FC',
      accentFg: '#12071F',
      canvas: '#08060E',
      surface: '#141022',
      sidebar: '#0F0B1A',
      footer: '#08060E'
    }
  },
  {
    id: 'warm-parchment',
    name: 'Warm Parchment',
    subtitle: 'Bookshop linen & burnished amber',
    light: {
      accent: '#B45309',
      accentHover: '#92400E',
      accentStrong: '#78350F',
      accentFg: '#ffffff',
      canvas: '#F5EFE4',
      surface: '#FCF9F3',
      sidebar: '#FCF9F3',
      footer: '#EBE2D2'
    },
    dark: {
      accent: '#FBBF24',
      accentHover: '#FCD34D',
      accentStrong: '#FBBF24',
      accentFg: '#171005',
      canvas: '#120E0A',
      surface: '#1D1712',
      sidebar: '#17120E',
      footer: '#120E0A'
    }
  }
];

export function isValidHex(val: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(val.trim());
}

export function normalizeHex(val: string, fallback: string): string {
  const trimmed = val.trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(trimmed)) return trimmed.toUpperCase();
  if (/^[0-9A-Fa-f]{6}$/.test(trimmed)) return `#${trimmed.toUpperCase()}`;
  return fallback;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `#${[clamp(r), clamp(g), clamp(b)]
    .map((x) => x.toString(16).padStart(2, '0'))
    .join('')}`;
}

export function mixHex(hexA: string, hexB: string, weightB: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex(r1 * (1 - w) + r2 * w, g1 * (1 - w) + g2 * w, b1 * (1 - w) + b2 * w);
}

export function getRelativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = getRelativeLuminance(hexA);
  const lumB = getRelativeLuminance(hexB);
  const brightest = Math.max(lumA, lumB);
  const darkest = Math.min(lumA, lumB);
  return (brightest + 0.05) / (darkest + 0.05);
}

export function pickContrastingForeground(bgHex: string): string {
  const darkInk = '#111111';
  const lightInk = '#FFFFFF';
  return getContrastRatio(bgHex, darkInk) >= getContrastRatio(bgHex, lightInk) ? darkInk : lightInk;
}

export function ensureReadableAccentText(accentHex: string, surfaceHex: string, isDark: boolean): string {
  let candidate = accentHex;
  const targetRatio = 4.5;
  for (let i = 0; i < 8; i += 1) {
    if (getContrastRatio(candidate, surfaceHex) >= targetRatio) return candidate;
    candidate = isDark ? mixHex(candidate, '#FFFFFF', 0.16) : mixHex(candidate, '#111111', 0.18);
  }
  return candidate;
}

export function resolveTokensForMode(
  config: UserPaletteConfig,
  mode: 'light' | 'dark'
): ThemeTokens {
  if (config.presetId !== 'custom') {
    const found = PALETTE_PRESETS.find((p) => p.id === config.presetId) || PALETTE_PRESETS[0];
    return found[mode];
  }

  const c = config.custom;
  if (mode === 'light') {
    const accent = normalizeHex(c.lightAccent, DEFAULT_CUSTOM_COLORS.lightAccent);
    const canvas = normalizeHex(c.lightCanvas, DEFAULT_CUSTOM_COLORS.lightCanvas);
    const surface = normalizeHex(c.lightSurface, DEFAULT_CUSTOM_COLORS.lightSurface);
    return {
      accent,
      accentHover: mixHex(accent, '#111111', 0.14),
      accentStrong: ensureReadableAccentText(accent, surface, false),
      accentFg: pickContrastingForeground(accent),
      canvas,
      surface,
      sidebar: surface,
      footer: mixHex(canvas, '#111111', 0.05)
    };
  }

  const accent = normalizeHex(c.darkAccent, DEFAULT_CUSTOM_COLORS.darkAccent);
  const canvas = normalizeHex(c.darkCanvas, DEFAULT_CUSTOM_COLORS.darkCanvas);
  const surface = normalizeHex(c.darkSurface, DEFAULT_CUSTOM_COLORS.darkSurface);
  return {
    accent,
    accentHover: mixHex(accent, '#FFFFFF', 0.14),
    accentStrong: ensureReadableAccentText(accent, surface, true),
    accentFg: pickContrastingForeground(accent),
    canvas,
    surface,
    sidebar: mixHex(canvas, surface, 0.72),
    footer: canvas
  };
}

export function sanitizePaletteConfig(raw: unknown): UserPaletteConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const presetId = typeof obj.presetId === 'string' ? obj.presetId : 'luminous-gold';
  const validPreset =
    presetId === 'custom' || PALETTE_PRESETS.some((p) => p.id === presetId)
      ? (presetId as PalettePresetId)
      : 'luminous-gold';

  const rawCustom = (obj.custom && typeof obj.custom === 'object' ? obj.custom : {}) as Record<
    string,
    unknown
  >;

  const custom: CustomPaletteColors = {
    lightAccent: normalizeHex(
      typeof rawCustom.lightAccent === 'string' ? rawCustom.lightAccent : '',
      DEFAULT_CUSTOM_COLORS.lightAccent
    ),
    darkAccent: normalizeHex(
      typeof rawCustom.darkAccent === 'string' ? rawCustom.darkAccent : '',
      DEFAULT_CUSTOM_COLORS.darkAccent
    ),
    lightCanvas: normalizeHex(
      typeof rawCustom.lightCanvas === 'string' ? rawCustom.lightCanvas : '',
      DEFAULT_CUSTOM_COLORS.lightCanvas
    ),
    lightSurface: normalizeHex(
      typeof rawCustom.lightSurface === 'string' ? rawCustom.lightSurface : '',
      DEFAULT_CUSTOM_COLORS.lightSurface
    ),
    darkCanvas: normalizeHex(
      typeof rawCustom.darkCanvas === 'string' ? rawCustom.darkCanvas : '',
      DEFAULT_CUSTOM_COLORS.darkCanvas
    ),
    darkSurface: normalizeHex(
      typeof rawCustom.darkSurface === 'string' ? rawCustom.darkSurface : '',
      DEFAULT_CUSTOM_COLORS.darkSurface
    )
  };

  return { presetId: validPreset, custom };
}

export function loadStoredPaletteConfig(): UserPaletteConfig {
  if (typeof window === 'undefined') return DEFAULT_PALETTE_CONFIG;
  try {
    const raw = window.localStorage.getItem(PALETTE_STORAGE_KEY);
    if (!raw) return DEFAULT_PALETTE_CONFIG;
    const parsed = sanitizePaletteConfig(JSON.parse(raw));
    return parsed || DEFAULT_PALETTE_CONFIG;
  } catch {
    return DEFAULT_PALETTE_CONFIG;
  }
}

export function applyPaletteToDocument(mode: 'light' | 'dark', config: UserPaletteConfig): ThemeTokens {
  const tokens = resolveTokensForMode(config, mode);
  if (typeof document === 'undefined') return tokens;

  const root = document.documentElement;
  root.style.setProperty('--li-accent', tokens.accent);
  root.style.setProperty('--li-accent-hover', tokens.accentHover);
  root.style.setProperty('--li-accent-strong', tokens.accentStrong);
  root.style.setProperty('--li-accent-fg', tokens.accentFg);
  root.style.setProperty('--li-canvas', tokens.canvas);
  root.style.setProperty('--li-surface', tokens.surface);
  root.style.setProperty('--li-sidebar', tokens.sidebar);
  root.style.setProperty('--li-footer', tokens.footer);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', tokens.canvas);
  }
  return tokens;
}

export function getReadingPreferences(): ReadingPreferences {
  if (typeof window === 'undefined') return DEFAULT_READING_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(READING_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_READING_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<ReadingPreferences>;
    return {
      defaultMode: parsed.defaultMode === 'horizontal' ? 'horizontal' : 'vertical',
      defaultFontSize:
        typeof parsed.defaultFontSize === 'number' &&
        parsed.defaultFontSize >= 15 &&
        parsed.defaultFontSize <= 24
          ? parsed.defaultFontSize
          : 19,
      defaultCanvas:
        parsed.defaultCanvas === 'midnight' ||
        parsed.defaultCanvas === 'paper' ||
        parsed.defaultCanvas === 'sepia'
          ? parsed.defaultCanvas
          : 'auto'
    };
  } catch {
    return DEFAULT_READING_PREFERENCES;
  }
}

export function saveReadingPreferences(prefs: ReadingPreferences) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(READING_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

export function getCommunityPreferences(): CommunityPreferences {
  if (typeof window === 'undefined') return DEFAULT_COMMUNITY_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(COMMUNITY_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_COMMUNITY_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<CommunityPreferences>;
    return {
      incomingNotifications: parsed.incomingNotifications !== false,
      deviceNotifications: parsed.deviceNotifications !== false,
      reduceMotion: parsed.reduceMotion === true
    };
  } catch {
    return DEFAULT_COMMUNITY_PREFERENCES;
  }
}

export function saveCommunityPreferences(prefs: CommunityPreferences) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(COMMUNITY_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('reduce-motion', prefs.reduceMotion);
  }
}
