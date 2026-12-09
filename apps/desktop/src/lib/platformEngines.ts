/**
 * Platform, Accessibility & Growth Engines:
 * - SPEC-177 · Centralized Keybinding Registry & Collision Detector
 * - SPEC-178 · WCAG AA / AAA Theme Contrast Ratio Validator
 * - SPEC-180 · Deterministic Versioned State Migration Runner
 * - SPEC-187 · Course Syllabus Text -> Study Planner Deadlines Extractor
 * - SPEC-199 · Offline "Year in Research" Wrapped Summary Aggregator
 */

import type { NoteItem } from '../data/sampleVault';

/* SPEC-177 · Keybinding Conflict Detector */
export interface KeybindingDef {
  id: string;
  combo: string; // e.g. "Mod+Shift+E"
  label: string;
}

export function detectKeybindingConflicts(bindings: KeybindingDef[]): Array<{ combo: string; ids: string[] }> {
  const byCombo = new Map<string, string[]>();
  for (const b of bindings) {
    const key = b.combo.trim().toLowerCase();
    const list = byCombo.get(key) || [];
    list.push(b.id);
    byCombo.set(key, list);
  }
  return Array.from(byCombo.entries())
    .filter(([, ids]) => ids.length > 1)
    .map(([combo, ids]) => ({ combo, ids }));
}

/* SPEC-178 · WCAG Relative Luminance & Contrast Ratio */
function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relLuminance([r, g, b]: [number, number, number]): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function computeWcagContrast(fgHex: string, bgHex: string): {
  ratio: number;
  passAA: boolean;
  passAAA: boolean;
} | null {
  const fg = hexToRgb(fgHex);
  const bg = hexToRgb(bgHex);
  if (!fg || !bg) return null;
  const l1 = relLuminance(fg);
  const l2 = relLuminance(bg);
  const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  return { ratio: Number(ratio.toFixed(2)), passAA: ratio >= 4.5, passAAA: ratio >= 7.0 };
}

/* SPEC-180 · Versioned State Migration Runner */
export function runStateMigrations<T extends { schemaVersion?: number }>(
  initialState: T,
  migrations: Array<{ toVersion: number; migrate: (s: Record<string, unknown>) => Record<string, unknown> }>
): Record<string, unknown> {
  const sorted = [...migrations].sort((a, b) => a.toVersion - b.toVersion);
  let state: Record<string, unknown> = { ...initialState };
  let curVer = typeof initialState.schemaVersion === 'number' ? initialState.schemaVersion : 0;

  for (const step of sorted) {
    if (step.toVersion > curVer) {
      state = { ...step.migrate(state), schemaVersion: step.toVersion };
      curVer = step.toVersion;
    }
  }
  return state;
}

/* SPEC-187 · Syllabus Deadlines Auto-Extractor */
export interface ExtractedDeadline {
  title: string;
  dateLabel: string;
  kind: 'exam' | 'homework' | 'project';
}

export function extractSyllabusDeadlines(syllabusText: string): ExtractedDeadline[] {
  const out: ExtractedDeadline[] = [];
  const lines = syllabusText.replace(/\r\n/g, '\n').split('\n');
  const dateRe = /\b((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2})\b/i;

  for (const line of lines) {
    const dm = line.match(dateRe);
    if (!dm) continue;
    const lower = line.toLowerCase();
    const kind: ExtractedDeadline['kind'] =
      /\b(?:midterm|final|exam|quiz)\b/.test(lower)
        ? 'exam'
        : /\b(?:project|paper|presentation)\b/.test(lower)
          ? 'project'
          : 'homework';
    out.push({
      title: line.replace(dm[0], '').replace(/[-:–—]+/g, ' ').trim() || `${kind.toUpperCase()} deadline`,
      dateLabel: dm[1],
      kind,
    });
  }
  return out;
}

/* SPEC-199 · Offline "Year in Research" Wrapped Aggregator */
export function buildYearInResearchWrapped(notes: NoteItem[], masteredCardsCount: number) {
  let totalWords = 0;
  let totalEquations = 0;
  let totalLabs = 0;
  const folderCounts = new Map<string, number>();

  for (const n of notes) {
    const text = n.content || '';
    totalWords += text.trim() ? text.trim().split(/\s+/).length : 0;
    totalEquations += (text.match(/\$\$[\s\S]+?\$\$/g) || []).length;
    totalLabs += (text.match(/^:::artifact\s+/gm) || []).length;
    folderCounts.set(n.folder, (folderCounts.get(n.folder) || 0) + 1);
  }

  let topDiscipline = 'General';
  let topCount = 0;
  for (const [f, c] of folderCounts.entries()) {
    if (c > topCount) {
      topCount = c;
      topDiscipline = f;
    }
  }

  return {
    totalNotes: notes.length,
    totalWords,
    totalEquations,
    totalLabs,
    masteredCardsCount,
    topDiscipline,
  };
}
