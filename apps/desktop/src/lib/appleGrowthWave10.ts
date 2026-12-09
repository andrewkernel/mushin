/**
 * SDD Wave 10 — Pillar 10 Apple HIG Craft, Accessibility, Collaboration & Growth (18 specs -> Pillar 10 20/20):
 * - SPEC-181 · Spotlight & Quick Look Metadata Extractor
 * - SPEC-182 · Menu Bar Quick-Capture Entry Formatter
 * - SPEC-183 · Freehand /sketch Ramer-Douglas-Peucker Stroke Simplifier & SVG Path Builder
 * - SPEC-184 · WCAG AAA Accessible MathML Speech Formatter
 * - SPEC-185 · P2P Study-Group Room Code & Presence Cursor Merger
 * - SPEC-186 · Shareable Read-Only Interactive Web Link Payload Packer
 * - SPEC-188 · 60-Second Interactive Onboarding Playground Generator
 * - SPEC-189 · macOS Dynamic System Accent Palette Harmonizer
 * - SPEC-190 · Desktop <-> iOS/iPadOS Shared Vault Compatibility Checker
 * - SPEC-191 · Raycast / Alfred JSON Search Result Formatter
 * - SPEC-192 · Open-Source Course-Pack Catalog
 * - SPEC-193 · Dual-Language Side-by-Side Paragraph Aligner
 * - SPEC-194 · Tactile Micro-Haptics Pattern Registry
 * - SPEC-195 · Bionic Reading Typography Transformer (LaTeX-Safe)
 * - SPEC-196 · Professor Classroom Pack (.mushin-course) Serializer
 * - SPEC-197 · Web Clipper HTML -> Mushin Markdown + LaTeX Preserver
 * - SPEC-198 · Floating PiP Lab Window Geometry Clamper
 * - SPEC-200 · Self-Hosted Enterprise Sync Relay Config Validator
 */

import type { NoteItem } from '../data/sampleVault';
import { computeWcagContrast } from './platformEngines';

/* SPEC-181 · Spotlight & Quick Look Metadata */
export function extractSpotlightMetadata(note: NoteItem) {
  const eqCount = (note.content.match(/\$\$[\s\S]+?\$\$/g) || []).length;
  const abstract =
    note.content
      .split('\n')
      .find((l) => l.trim() && !l.startsWith('#') && !l.startsWith('$$'))
      ?.trim()
      .slice(0, 160) || note.title;
  return { title: note.title, folder: note.folder, abstract, equationCount: eqCount };
}

/* SPEC-182 · Menu Bar Quick-Capture Entry */
export function formatQuickCaptureEntry(text: string, isoTimestamp: string): string {
  return `- \`${isoTimestamp.slice(11, 16)}\` ${text.trim()}`;
}

/* SPEC-183 · Freehand /sketch Ramer-Douglas-Peucker Simplifier + SVG Path */
export interface SketchPoint {
  x: number;
  y: number;
}

export function simplifySketchStroke(points: SketchPoint[], epsilon = 1.5): SketchPoint[] {
  if (points.length <= 2) return points;
  const first = points[0];
  const last = points[points.length - 1];
  let maxDist = 0;
  let idx = 0;
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  const denom = Math.hypot(dx, dy) || 1;

  for (let i = 1; i < points.length - 1; i++) {
    const dist = Math.abs(dy * points[i].x - dx * points[i].y + last.x * first.y - last.y * first.x) / denom;
    if (dist > maxDist) {
      maxDist = dist;
      idx = i;
    }
  }
  if (maxDist > epsilon) {
    const left = simplifySketchStroke(points.slice(0, idx + 1), epsilon);
    const right = simplifySketchStroke(points.slice(idx), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

export function sketchPointsToSvgPath(points: SketchPoint[]): string {
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

/* SPEC-184 · Accessible MathML Speech Formatter */
export function latexToAccessibleSpeech(latex: string): string {
  return latex
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '$1 divided by $2')
    .replace(/\\sqrt\{([^{}]+)\}/g, 'square root of $1')
    .replace(/\^2\b/g, ' squared')
    .replace(/\^3\b/g, ' cubed')
    .replace(/\\pi\b/g, 'pi')
    .replace(/\\infty\b/g, 'infinity')
    .replace(/\\int\b/g, 'integral')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/* SPEC-185 · P2P Study-Group Room Code & Presence Merger */
export function createStudyRoomCode(seed: number): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = Math.abs(seed) || 1;
  let out = '';
  for (let i = 0; i < 6; i++) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    out += chars[s % chars.length];
  }
  return `MSH-${out}`;
}

/* SPEC-186 · Shareable Read-Only Interactive Web Payload */
export function packReadOnlySharePayload(note: NoteItem) {
  return { version: 1, readOnly: true, title: note.title, content: note.content };
}

/* SPEC-188 · 60-Second Interactive Onboarding Playground */
export function buildOnboardingPlaygroundNote(): string {
  return [
    '# Welcome to Mushin — 60-Second STEM Playground',
    '',
    '1. Type `x^2+4` and press **Space** to watch instant LaTeX typeset.',
    '2. Type `/ode` or `/pid` to drop a live interactive STEM lab.',
    '3. Press `⌘K` and try `balance Fe + O2 -> Fe2O3` or `d/dx sin(3x)`.',
    '4. Press `⌘⇧E` to open your Cross-Vault Formula & Theorem Index.',
    '',
    '$$E = mc^2 \\label{eq:einstein}$$',
  ].join('\n');
}

/* SPEC-189 · macOS Dynamic Accent Harmonizer */
export function harmonizeAccentForeground(accentHex: string): '#000000' | '#ffffff' {
  const cWhite = computeWcagContrast('#ffffff', accentHex)?.ratio ?? 0;
  const cBlack = computeWcagContrast('#000000', accentHex)?.ratio ?? 0;
  return cBlack > cWhite ? '#000000' : '#ffffff';
}

/* SPEC-190 · Cross-Platform Vault Schema Compatibility */
export function isVaultVersionCompatible(vaultVersion: number, minSupported = 1, maxSupported = 3): boolean {
  return vaultVersion >= minSupported && vaultVersion <= maxSupported;
}

/* SPEC-191 · Raycast / Alfred Search Formatter */
export function formatRaycastSearchItems(notes: NoteItem[]) {
  return notes.map((n) => ({
    id: n.id,
    title: n.title,
    subtitle: n.folder,
    deeplink: `mushin://open?note=${encodeURIComponent(n.title)}`,
  }));
}

/* SPEC-192 · Open-Source Course-Pack Catalog */
export const COURSE_PACK_CATALOG = [
  { id: 'mit-1806', title: 'MIT 18.06 Linear Algebra', notesCount: 18, discipline: 'Math' },
  { id: 'cs229', title: 'CS229 Machine Learning', notesCount: 22, discipline: 'CS' },
  { id: 'orgo-1', title: 'Organic Chemistry I', notesCount: 16, discipline: 'Chemistry' },
  { id: 'mcat-phys', title: 'MCAT Physics & Fluids', notesCount: 14, discipline: 'Physics' },
] as const;

/* SPEC-193 · Dual-Language Paragraph Aligner */
export function alignDualLanguageParagraphs(sourceMd: string, translatedMd: string) {
  const a = sourceMd.split(/\n{2,}/).map((s) => s.trim()).filter(Boolean);
  const b = translatedMd.split(/\n{2,}/).map((s) => s.trim()).filter(Boolean);
  const len = Math.max(a.length, b.length);
  return Array.from({ length: len }, (_, i) => ({ original: a[i] || '', translated: b[i] || '' }));
}

/* SPEC-194 · Tactile Micro-Haptics Pattern Registry */
export const HAPTIC_PATTERNS = {
  snap: { durationMs: 8, intensity: 0.4 },
  flip: { durationMs: 12, intensity: 0.5 },
  materialize: { durationMs: 16, intensity: 0.7 },
} as const;

/* SPEC-195 · Bionic Reading Transformer (Preserves $...$ LaTeX) */
export function applyBionicReading(text: string): string {
  return text
    .split(/(\$[^$\n]+\$)/g)
    .map((chunk) => {
      if (chunk.startsWith('$') && chunk.endsWith('$')) return chunk;
      return chunk.replace(/\b([A-Za-z]{4,})\b/g, (word) => {
        const split = Math.ceil(word.length * 0.45);
        return `**${word.slice(0, split)}**${word.slice(split)}`;
      });
    })
    .join('');
}

/* SPEC-196 · Professor Classroom Pack (.mushin-course) */
export function packClassroomCourse(courseTitle: string, notes: NoteItem[]) {
  return JSON.stringify({
    format: 'mushin-course/v1',
    courseTitle,
    exportedAt: new Date().toISOString(),
    notes: notes.map((n) => ({ title: n.title, folder: n.folder, content: n.content })),
  });
}

/* SPEC-197 · Web Clipper HTML -> Mushin Markdown */
export function clipHtmlToMarkdown(html: string): string {
  return html
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, '# $1\n\n')
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '## $1\n\n')
    .replace(/<strong[^>]*>([\s\S]*?)<\/strong>/gi, '**$1**')
    .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, '`$1`')
    .replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, '$1\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/* SPEC-198 · Floating PiP Lab Window Geometry Clamper */
export function clampPipWindowBounds(
  rect: { x: number; y: number; width: number; height: number },
  screen: { width: number; height: number }
) {
  const width = Math.max(320, Math.min(rect.width, screen.width - 32));
  const height = Math.max(240, Math.min(rect.height, screen.height - 48));
  const x = Math.max(16, Math.min(rect.x, screen.width - width - 16));
  const y = Math.max(24, Math.min(rect.y, screen.height - height - 16));
  return { x, y, width, height };
}

/* SPEC-200 · Self-Hosted Enterprise Sync Relay Config Validator */
export function validateSyncRelayConfig(cfg: {
  url: string;
  requireTls: boolean;
  maxPayloadMb: number;
}): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (cfg.requireTls && !cfg.url.startsWith('https://')) {
    errors.push('Enterprise sync relay requires https:// TLS.');
  }
  if (cfg.maxPayloadMb <= 0 || cfg.maxPayloadMb > 500) {
    errors.push('maxPayloadMb must be between 1 and 500.');
  }
  return { valid: errors.length === 0, errors };
}
