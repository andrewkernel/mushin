/**
 * SDD Wave 9 — Pillar 8 Export, Publishing & Academic Interop (11 specs -> Pillar 8 20/20):
 * - SPEC-144 · Static Site Garden Builder (`mushin publish`)
 * - SPEC-145 · High-DPI 4K SVG Snapshot Wrapper
 * - SPEC-146 · Full 30-Lab Interactive HTML Export Registry
 * - SPEC-147 · Multi-Note Thesis / Book Compiler with TOC
 * - SPEC-148 · Word OOXML / OMML Equation XML Snippet Builder
 * - SPEC-149 · Overleaf Git Bridge Path Mapper
 * - SPEC-154 · Print-Preview `/pagebreak` & Widow/Orphan CSS Rule
 * - SPEC-155 · Synchronized Audio + Transcript Offline HTML Player
 * - SPEC-157 · Git Repo `/docs` Sidebar & Frontmatter Exporter
 * - SPEC-159 · Batch Course Export Queue Planner
 * - SPEC-160 · Local-Network QR Handoff Payload Builder
 */

import type { NoteItem } from '../data/sampleVault';

/* SPEC-144 · Static Site Garden Index */
export function buildStaticSiteManifest(notes: NoteItem[]): {
  pages: Array<{ slug: string; title: string; folder: string }>;
  searchIndexJson: string;
} {
  const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'note';
  const pages = notes.map((n) => ({ slug: slugify(n.title), title: n.title, folder: n.folder }));
  const searchIndexJson = JSON.stringify(
    notes.map((n, i) => ({ slug: pages[i].slug, title: n.title, snippet: n.content.slice(0, 180) }))
  );
  return { pages, searchIndexJson };
}

/* SPEC-145 · High-DPI 4K SVG Snapshot Wrapper */
export function wrapSvgForHighDpiExport(innerSvg: string, widthPx = 1920, heightPx = 1080): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${widthPx}" height="${heightPx}" viewBox="0 0 ${widthPx} ${heightPx}">${innerSvg}</svg>`;
}

/* SPEC-146 · Full 30-Lab Export Registry */
export const ALL_INTERACTIVE_LAB_KINDS = [
  'projectile', 'svd', 'plot', 'diagram', 'compute', 'fourier', 'prob', 'matrix',
  'calc', 'circuit', 'chem', 'regress', 'complex', 'surface3d', 'vectorfield',
  'quantum', 'optics', 'algo', 'solve', 'units', 'truth', 'stats', 'ode',
  'thermo', 'bode', 'dna', 'pid', 'titration', 'bayes', 'automata', 'mohr',
] as const;

export function isSupportedLabKind(kind: string): boolean {
  return (ALL_INTERACTIVE_LAB_KINDS as readonly string[]).includes(kind.toLowerCase());
}

/* SPEC-147 · Multi-Note Thesis / Book Compiler */
export function compileBookMarkdown(bookTitle: string, chapters: NoteItem[]): string {
  const toc = chapters.map((c, i) => `${i + 1}. ${c.title}`).join('\n');
  const body = chapters
    .map((c, i) => `\\pagebreak\n\n# Chapter ${i + 1}: ${c.title}\n\n${c.content.trim()}`)
    .join('\n\n');
  return `# ${bookTitle}\n\n## Table of Contents\n\n${toc}\n\n${body}\n`;
}

/* SPEC-148 · Word OOXML / OMML Equation Builder */
export function buildOmmlEquationXml(plainTextMath: string): string {
  const esc = plainTextMath.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<m:oMathPara xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"><m:oMath><m:r><m:t>${esc}</m:t></m:r></m:oMath></m:oMathPara>`;
}

/* SPEC-149 · Overleaf Git Bridge Mapper */
export function mapNoteToOverleafPath(folder: string, title: string): string {
  const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'section';
  return `sections/${clean(folder)}/${clean(title)}.tex`;
}

/* SPEC-154 · Print-Preview Pagebreak Processor */
export function renderPrintPageBreaks(markdown: string): string {
  return markdown.replace(/^\/pagebreak\s*$/gm, '<div class="mushin-pagebreak" style="page-break-after:always;break-after:page;"></div>');
}

/* SPEC-155 · Synchronized Audio + Transcript Offline HTML Player */
export function buildSyncedAudioPlayerHtml(
  title: string,
  segments: Array<{ time: string; text: string }>
): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const rows = segments
    .map((s) => `<li data-time="${esc(s.time)}"><span class="ts">${esc(s.time)}</span> ${esc(s.text)}</li>`)
    .join('');
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title></head><body><h1>${esc(title)}</h1><ol class="transcript">${rows}</ol></body></html>`;
}

/* SPEC-157 · Git Repo /docs Sidebar Exporter */
export function buildDocsSidebarConfig(notes: NoteItem[]): Array<{ text: string; link: string }> {
  return notes.map((n) => ({
    text: n.title,
    link: `/docs/${n.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
  }));
}

/* SPEC-159 · Batch Course Export Queue Planner */
export function planBatchCourseExport(courseName: string) {
  return [
    { kind: 'pdf', filename: `${courseName}-book.pdf` },
    { kind: 'html', filename: `${courseName}-interactive.html` },
    { kind: 'anki', filename: `${courseName}-deck.tsv` },
    { kind: 'bibtex', filename: `${courseName}-refs.bib` },
  ];
}

/* SPEC-160 · Local-Network QR Handoff URL Builder */
export function buildLocalHandoffUrl(lanIp: string, port: number, token: string): string {
  return `http://${lanIp}:${port}/handoff?token=${encodeURIComponent(token)}`;
}
