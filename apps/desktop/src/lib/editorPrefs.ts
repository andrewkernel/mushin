export type ReadingWidth = 'narrow' | 'balanced' | 'wide';
export type EditorFontFamily = 'sans' | 'serif' | 'mono' | 'dyslexic';

export interface EditorQoLPrefs {
  readingWidth: ReadingWidth;
  fontFamily: EditorFontFamily;
  fontSizePx: number;
  lineHeight: number;
  highContrastFocus: boolean;
  reducedMotion: boolean;
  compactSidebar: boolean;
  showWordCounts: boolean;
  keyClickAudio: boolean;
  eyeStrainReminder: boolean;
  pomodoroPresetId: string;
  focusGoal: string;
  dailyFocusMinutes: number;
  dailyFocusDate: string;
  completedPomodoros: number;
  pinnedNoteIds: string[];
  recentNoteIds: string[];
}

const PREFS_KEY = 'mushin.qol.prefs.v1';

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const DEFAULT_QOL_PREFS: EditorQoLPrefs = {
  readingWidth: 'balanced',
  fontFamily: 'sans',
  fontSizePx: 15,
  lineHeight: 1.72,
  highContrastFocus: false,
  reducedMotion: false,
  compactSidebar: false,
  showWordCounts: true,
  keyClickAudio: false,
  eyeStrainReminder: false,
  pomodoroPresetId: 'classic',
  focusGoal: '',
  dailyFocusMinutes: 0,
  dailyFocusDate: todayKey(),
  completedPomodoros: 0,
  pinnedNoteIds: [],
  recentNoteIds: [],
};

export function loadQoLPrefs(): EditorQoLPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_QOL_PREFS, dailyFocusDate: todayKey() };
    const parsed = JSON.parse(raw) as Partial<EditorQoLPrefs>;
    const today = todayKey();
    const sameDay = parsed.dailyFocusDate === today;
    return {
      ...DEFAULT_QOL_PREFS,
      ...parsed,
      dailyFocusDate: today,
      dailyFocusMinutes: sameDay ? (parsed.dailyFocusMinutes ?? 0) : 0,
      completedPomodoros: sameDay ? (parsed.completedPomodoros ?? 0) : 0,
      pinnedNoteIds: Array.isArray(parsed.pinnedNoteIds) ? parsed.pinnedNoteIds : [],
      recentNoteIds: Array.isArray(parsed.recentNoteIds) ? parsed.recentNoteIds : [],
    };
  } catch {
    return { ...DEFAULT_QOL_PREFS, dailyFocusDate: todayKey() };
  }
}

export function saveQoLPrefs(prefs: EditorQoLPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

export function applyQoLPrefsToDocument(prefs: EditorQoLPrefs): void {
  const root = document.documentElement;
  const maxWidth =
    prefs.readingWidth === 'narrow' ? '64ch' : prefs.readingWidth === 'wide' ? '104ch' : '78ch';
  const fontStack =
    prefs.fontFamily === 'serif'
      ? "'Georgia', 'Iowan Old Style', 'Times New Roman', serif"
      : prefs.fontFamily === 'mono'
        ? "var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)"
        : prefs.fontFamily === 'dyslexic'
          ? "'Verdana', 'Tahoma', 'Helvetica Neue', sans-serif"
          : "var(--font-sans, -apple-system, BlinkMacSystemFont, 'Inter', sans-serif)";

  root.style.setProperty('--editor-max-width', maxWidth);
  root.style.setProperty('--editor-font-family', fontStack);
  root.style.setProperty('--editor-font-size', `${prefs.fontSizePx}px`);
  root.style.setProperty('--editor-line-height', String(prefs.lineHeight));
  root.style.setProperty('--editor-letter-spacing', prefs.fontFamily === 'dyslexic' ? '0.04em' : 'normal');
  root.classList.toggle('mushin-hc-focus', prefs.highContrastFocus);
  root.classList.toggle('mushin-reduced-motion', prefs.reducedMotion);
}
