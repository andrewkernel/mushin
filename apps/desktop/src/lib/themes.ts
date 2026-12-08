export interface ThemeDefinition {
  id: string;
  name: string;
  source: string;
  vibe: string;
  light: boolean;
  cosmic?: boolean;
  monoHeadings?: boolean;
  tokens: {
    bg: string;
    rail: string;
    surface: string;
    surfaceElevated: string;
    fg: string;
    fg2: string;
    muted: string;
    meta: string;
    border: string;
    borderSoft: string;
    accent: string;
    accentHover: string;
    accentOn: string;
  };
}

export const THEMES: ThemeDefinition[] = [
  {
    id: 'linear',
    name: 'Linear',
    source: 'open-design / linear-app',
    vibe: 'Achromatic precision dark',
    light: false,
    tokens: {
      bg: '#08090a',
      rail: '#0d0e10',
      surface: '#141518',
      surfaceElevated: '#191a1e',
      fg: '#f7f8f8',
      fg2: '#d0d6e0',
      muted: '#8a8f98',
      meta: '#62666d',
      border: 'rgba(255, 255, 255, 0.08)',
      borderSoft: 'rgba(255, 255, 255, 0.05)',
      accent: '#5e6ad2',
      accentHover: '#7170ff',
      accentOn: '#ffffff',
    },
  },
  {
    id: 'recordmee',
    name: 'Carbon Amber',
    source: 'recordmee.com',
    vibe: 'Concentric charcoal & tactile amber',
    light: false,
    tokens: {
      bg: '#0f0f0f',
      rail: '#141414',
      surface: '#1a1a1a',
      surfaceElevated: '#222222',
      fg: '#fafafa',
      fg2: '#d4d4d4',
      muted: '#a3a3a3',
      meta: '#737373',
      border: '#262626',
      borderSoft: '#2e2e2e',
      accent: '#F6821F',
      accentHover: '#fa9b4a',
      accentOn: '#141414',
    },
  },
  {
    id: 'cosmic',
    name: 'Cosmic',
    source: 'open-design / cosmic',
    vibe: 'Starfield depth & luminous violet',
    light: false,
    cosmic: true,
    tokens: {
      bg: '#070711',
      rail: '#0b0b19',
      surface: '#111126',
      surfaceElevated: '#171734',
      fg: '#f8f7ff',
      fg2: '#d6ccff',
      muted: '#9d8ad4',
      meta: '#7563a8',
      border: '#2b204d',
      borderSoft: '#1f1838',
      accent: '#c084fc',
      accentHover: '#d8b4fe',
      accentOn: '#13051f',
    },
  },
  {
    id: 'raycast',
    name: 'Raycast',
    source: 'open-design / raycast',
    vibe: 'Deep obsidian void & crimson signal',
    light: false,
    tokens: {
      bg: '#07080a',
      rail: '#0b0c0e',
      surface: '#101113',
      surfaceElevated: '#17181b',
      fg: '#f9f9f9',
      fg2: '#cecece',
      muted: '#9c9c9d',
      meta: '#6a6b6c',
      border: 'rgba(255, 255, 255, 0.07)',
      borderSoft: 'rgba(255, 255, 255, 0.04)',
      accent: '#FF6363',
      accentHover: '#ff7a7a',
      accentOn: '#ffffff',
    },
  },
  {
    id: 'xai',
    name: 'xAI Mono',
    source: 'open-design / x-ai',
    vibe: 'Monospace luxury & zero color noise',
    light: false,
    monoHeadings: true,
    tokens: {
      bg: '#0c0d10',
      rail: '#111317',
      surface: '#171a20',
      surfaceElevated: '#1f232b',
      fg: '#ffffff',
      fg2: 'rgba(255, 255, 255, 0.76)',
      muted: 'rgba(255, 255, 255, 0.50)',
      meta: 'rgba(255, 255, 255, 0.34)',
      border: 'rgba(255, 255, 255, 0.10)',
      borderSoft: 'rgba(255, 255, 255, 0.06)',
      accent: '#ffffff',
      accentHover: '#e5e7eb',
      accentOn: '#0c0d10',
    },
  },
  {
    id: 'mushin',
    name: 'Mushin Ink',
    source: 'built-in / sumi-e',
    vibe: 'Japanese ink-wash & muted bronze',
    light: false,
    tokens: {
      bg: '#171816',
      rail: '#1c1d1a',
      surface: '#222420',
      surfaceElevated: '#292b26',
      fg: '#e0ddd3',
      fg2: '#c5c2b8',
      muted: '#9a9a8f',
      meta: '#6e6e65',
      border: '#34352f',
      borderSoft: '#292a25',
      accent: '#c0a47b',
      accentHover: '#d1b790',
      accentOn: '#171816',
    },
  },
  {
    id: 'cursor-light',
    name: 'Cursor Daylight',
    source: 'open-design / cursor',
    vibe: 'Warm paper cream & editorial ink',
    light: true,
    tokens: {
      bg: '#f2f1ed',
      rail: '#ebeae5',
      surface: '#e4e2dc',
      surfaceElevated: '#faf9f6',
      fg: '#26251e',
      fg2: 'rgba(38, 37, 30, 0.84)',
      muted: 'rgba(38, 37, 30, 0.55)',
      meta: 'rgba(38, 37, 30, 0.40)',
      border: 'rgba(38, 37, 30, 0.11)',
      borderSoft: 'rgba(38, 37, 30, 0.06)',
      accent: '#26251e',
      accentHover: '#11110e',
      accentOn: '#f2f1ed',
    },
  },
];

export function applyThemeTokens(theme: ThemeDefinition) {
  const root = document.documentElement;
  root.style.setProperty('--bg', theme.tokens.bg);
  root.style.setProperty('--rail', theme.tokens.rail);
  root.style.setProperty('--surface', theme.tokens.surface);
  root.style.setProperty('--surface-elevated', theme.tokens.surfaceElevated);
  root.style.setProperty('--fg', theme.tokens.fg);
  root.style.setProperty('--fg-2', theme.tokens.fg2);
  root.style.setProperty('--muted', theme.tokens.muted);
  root.style.setProperty('--meta', theme.tokens.meta);
  root.style.setProperty('--border', theme.tokens.border);
  root.style.setProperty('--border-soft', theme.tokens.borderSoft);
  root.style.setProperty('--accent', theme.tokens.accent);
  root.style.setProperty('--accent-hover', theme.tokens.accentHover);
  root.style.setProperty('--accent-on', theme.tokens.accentOn);
}
