/**
 * SDD Wave 8 — Pillar 1 Core Editor Engines (12 specs):
 * - SPEC-004 · Collapsible Headings & Proof Folding Range Calculator
 * - SPEC-006 · Drag-and-Drop Top-Level Block Reorderer
 * - SPEC-007 · Multi-Cursor Occurrence Finder & Batch Replacer
 * - SPEC-008 · Split-Pane Workspace Layout Controller
 * - SPEC-009 · Wikilink Hover Preview Extractor
 * - SPEC-010 · Vim Modal Motion & Command Engine
 * - SPEC-011 · LaTeX Matrix Grid Codec (\begin{bmatrix} <-> string[][])
 * - SPEC-012 · Offline Code Syntax Tokenizer
 * - SPEC-014 · Mermaid Flowchart Parser
 * - SPEC-015 · Inline Audio Timestamp Marker Codec ([▶ 14:22])
 * - SPEC-018 · Active Heading Breadcrumb & Scroll Progress
 * - SPEC-020 · Typewriter Scroll Viewport Offset Calculator
 */

import type { NoteItem } from '../data/sampleVault';

/* SPEC-004 · Collapsible Heading Ranges */
export function computeFoldableHeadingRanges(markdown: string): Array<{
  headingLine: number;
  level: number;
  title: string;
  endLine: number;
}> {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const headings: Array<{ line: number; level: number; title: string }> = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].trim().match(/^(#{1,6})\s+(.+)$/);
    if (m) headings.push({ line: i, level: m[1].length, title: m[2].trim() });
  }
  return headings.map((h, idx) => {
    let endLine = lines.length - 1;
    for (let j = idx + 1; j < headings.length; j++) {
      if (headings[j].level <= h.level) {
        endLine = headings[j].line - 1;
        break;
      }
    }
    return { headingLine: h.line, level: h.level, title: h.title, endLine };
  });
}

/* SPEC-006 · Drag-and-Drop Top-Level Block Reorder */
export function reorderMarkdownBlocks(markdown: string, fromIdx: number, toIdx: number): string {
  const blocks = markdown.replace(/\r\n/g, '\n').split(/\n{2,}/);
  if (fromIdx < 0 || fromIdx >= blocks.length || toIdx < 0 || toIdx >= blocks.length || fromIdx === toIdx) {
    return markdown;
  }
  const copy = [...blocks];
  const [moved] = copy.splice(fromIdx, 1);
  copy.splice(toIdx, 0, moved);
  return copy.join('\n\n');
}

/* SPEC-007 · Multi-Cursor Occurrence Finder & Batch Replace */
export function findMultiCursorRanges(text: string, needle: string): Array<{ start: number; end: number }> {
  if (!needle) return [];
  const ranges: Array<{ start: number; end: number }> = [];
  let idx = 0;
  while ((idx = text.indexOf(needle, idx)) !== -1) {
    ranges.push({ start: idx, end: idx + needle.length });
    idx += needle.length;
  }
  return ranges;
}

export function applyMultiCursorReplace(
  text: string,
  ranges: Array<{ start: number; end: number }>,
  replacement: string
): string {
  const sorted = [...ranges].sort((a, b) => b.start - a.start);
  let out = text;
  for (const r of sorted) {
    out = out.slice(0, r.start) + replacement + out.slice(r.end);
  }
  return out;
}

/* SPEC-008 · Split-Pane Layout Controller */
export interface SplitPaneState {
  enabled: boolean;
  primaryNoteId: string;
  secondaryNoteId: string | null;
  ratio: number; // 0.25..0.75
}

export function updateSplitPaneRatio(state: SplitPaneState, ratio: number): SplitPaneState {
  return { ...state, ratio: Math.max(0.25, Math.min(0.75, ratio)) };
}

export function swapSplitPanes(state: SplitPaneState): SplitPaneState {
  if (!state.secondaryNoteId) return state;
  return { ...state, primaryNoteId: state.secondaryNoteId, secondaryNoteId: state.primaryNoteId };
}

/* SPEC-009 · Wikilink Hover Preview Extractor */
export function extractWikilinkPreview(targetTitle: string, notes: NoteItem[]): {
  title: string;
  folder: string;
  excerpt: string;
  equations: string[];
} | null {
  const clean = targetTitle.split('#')[0].split('|')[0].trim().toLowerCase();
  const note = notes.find((n) => n.title.toLowerCase() === clean);
  if (!note) return null;
  const lines = note.content.replace(/\r\n/g, '\n').split('\n');
  const excerpt =
    lines.find((l) => l.trim() && !l.trim().startsWith('#') && !l.trim().startsWith('$$'))?.trim().slice(0, 180) ||
    'Empty note';
  const equations = Array.from(note.content.matchAll(/\$\$([\s\S]*?)\$\$/g))
    .map((m) => m[1].trim())
    .filter(Boolean)
    .slice(0, 2);
  return { title: note.title, folder: note.folder, excerpt, equations };
}

/* SPEC-010 · Vim Modal Motion & Command Engine */
export function applyVimNormalCommand(
  lines: string[],
  cursorLine: number,
  cmd: 'j' | 'k' | 'dd' | 'gg' | 'G'
): { lines: string[]; cursorLine: number; yanked?: string } {
  if (lines.length === 0) return { lines: [''], cursorLine: 0 };
  const cur = Math.max(0, Math.min(lines.length - 1, cursorLine));
  if (cmd === 'j') return { lines, cursorLine: Math.min(lines.length - 1, cur + 1) };
  if (cmd === 'k') return { lines, cursorLine: Math.max(0, cur - 1) };
  if (cmd === 'gg') return { lines, cursorLine: 0 };
  if (cmd === 'G') return { lines, cursorLine: lines.length - 1 };
  // dd
  const copy = [...lines];
  const [yanked] = copy.splice(cur, 1);
  if (copy.length === 0) copy.push('');
  return { lines: copy, cursorLine: Math.min(copy.length - 1, cur), yanked };
}

/* SPEC-011 · LaTeX Matrix Grid Codec */
export function parseLatexMatrix(latex: string): { env: string; grid: string[][] } | null {
  const m = latex.match(/\\begin\{([pbvBV]?matrix)\}([\s\S]*?)\\end\{\1\}/);
  if (!m) return null;
  const env = m[1];
  const rows = m[2]
    .trim()
    .split(/\\\\/)
    .map((r) => r.trim())
    .filter(Boolean)
    .map((r) => r.split('&').map((c) => c.trim()));
  if (rows.length === 0) return null;
  const cols = Math.max(...rows.map((r) => r.length));
  return {
    env,
    grid: rows.map((r) => Array.from({ length: cols }, (_, i) => r[i] ?? '0')),
  };
}

export function serializeLatexMatrix(grid: string[][], env = 'bmatrix'): string {
  const body = grid.map((r) => r.join(' & ')).join(' \\\\ ');
  return `\\begin{${env}} ${body} \\end{${env}}`;
}

/* SPEC-012 · Offline Code Syntax Tokenizer */
export interface CodeToken {
  kind: 'keyword' | 'string' | 'number' | 'comment' | 'plain';
  text: string;
}

const CODE_KEYWORDS = new Set([
  'def', 'return', 'import', 'from', 'for', 'while', 'if', 'else', 'elif', 'class',
  'const', 'let', 'var', 'function', 'export', 'async', 'await', 'fn', 'pub', 'struct',
  'SELECT', 'FROM', 'WHERE', 'INSERT', 'INTO',
]);

export function tokenizeCodeLine(line: string): CodeToken[] {
  const tokens: CodeToken[] = [];
  const rx = /(\/\/.*$|#.*$|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b|[^\sA-Za-z0-9_"']+|\s+)/g;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(line)) !== null) {
    const t = m[0];
    if (t.startsWith('//') || t.startsWith('#')) tokens.push({ kind: 'comment', text: t });
    else if (t.startsWith('"') || t.startsWith("'")) tokens.push({ kind: 'string', text: t });
    else if (/^\d/.test(t)) tokens.push({ kind: 'number', text: t });
    else if (CODE_KEYWORDS.has(t)) tokens.push({ kind: 'keyword', text: t });
    else tokens.push({ kind: 'plain', text: t });
  }
  return tokens;
}

/* SPEC-014 · Inline Mermaid Flowchart Parser */
export function parseMermaidFlowchart(src: string): {
  direction: 'TD' | 'LR';
  nodes: Array<{ id: string; label: string }>;
  edges: Array<{ from: string; to: string; label?: string }>;
} {
  const lines = src.replace(/\r\n/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean);
  const direction: 'TD' | 'LR' = /\bLR\b/.test(lines[0] || '') ? 'LR' : 'TD';
  const nodeMap = new Map<string, string>();
  const edges: Array<{ from: string; to: string; label?: string }> = [];

  const regNode = (raw: string) => {
    const m = raw.trim().match(/^([A-Za-z0-9_]+)(?:\[([^\]]+)\])?$/);
    const id = m ? m[1] : raw.trim();
    const label = m?.[2]?.trim() || nodeMap.get(id) || id;
    nodeMap.set(id, label);
    return id;
  };

  for (const line of lines.slice(1)) {
    const em = line.match(/^(.+?)\s*-->(?:\|([^|]+)\|)?\s*(.+)$/);
    if (em) {
      const from = regNode(em[1]);
      const to = regNode(em[3]);
      edges.push({ from, to, label: em[2]?.trim() });
    }
  }
  return {
    direction,
    nodes: Array.from(nodeMap.entries()).map(([id, label]) => ({ id, label })),
    edges,
  };
}

/* SPEC-015 · Inline Audio Timestamp Marker Codec */
export function extractAudioMarkers(markdown: string): Array<{ label: string; seconds: number }> {
  const out: Array<{ label: string; seconds: number }> = [];
  for (const m of markdown.matchAll(/\[▶\s*(\d{1,2}):(\d{2})(?::(\d{2}))?\]/g)) {
    const p1 = Number(m[1]);
    const p2 = Number(m[2]);
    const p3 = m[3] !== undefined ? Number(m[3]) : null;
    const seconds = p3 !== null ? p1 * 3600 + p2 * 60 + p3 : p1 * 60 + p2;
    out.push({ label: m[0], seconds });
  }
  return out;
}

/* SPEC-018 · Active Heading Breadcrumb & Scroll Progress */
export function computeSectionBreadcrumb(
  folder: string,
  noteTitle: string,
  markdown: string,
  activeLine: number
): { crumbs: string[]; progressPct: number } {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  let h1 = '';
  let h2 = '';
  for (let i = 0; i <= Math.min(activeLine, lines.length - 1); i++) {
    const m = lines[i].trim().match(/^(#{1,2})\s+(.+)$/);
    if (!m) continue;
    if (m[1].length === 1) {
      h1 = m[2].trim();
      h2 = '';
    } else {
      h2 = m[2].trim();
    }
  }
  const crumbs = [folder, noteTitle, ...(h1 && h1 !== noteTitle ? [h1] : []), ...(h2 ? [h2] : [])];
  const progressPct = lines.length > 1 ? Math.min(100, Math.max(0, (activeLine / (lines.length - 1)) * 100)) : 100;
  return { crumbs, progressPct };
}

/* SPEC-020 · Typewriter Scroll Viewport Offset */
export function computeTypewriterScrollTop(
  caretTopPx: number,
  viewportHeightPx: number,
  anchorFraction = 0.45
): number {
  return Math.max(0, Math.round(caretTopPx - viewportHeightPx * anchorFraction));
}
