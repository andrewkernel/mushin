/**
 * SDD Wave 8–9 — Pillar 5 Knowledge Graph & Research Extensions (10 specs):
 * - SPEC-081 · Side-by-Side PDF Deep-Link Excerpt Card Builder/Parser
 * - SPEC-082 · Graph Mastery Heatmap Node Colorizer
 * - SPEC-084 · Time-Travel Knowledge Graph Snapshot Filter
 * - SPEC-085 · Local 1-Hop / 2-Hop Ego-Graph Extractor
 * - SPEC-086 · Zotero .bib Entry Parser for [@ Autocomplete
 * - SPEC-089 · Spatial Infinite Canvas Node/Edge Serialization & Bounds
 * - SPEC-093 · Visual Backlink Matrix & 2-Hop Bridge-Note Finder
 * - SPEC-094 · arXiv / DOI URL Identifier Extractor
 * - SPEC-099 · Graph Vector SVG Exporter
 * - SPEC-100 · Course Workspace Context Manager
 */

import type { NoteItem } from '../data/sampleVault';

/* SPEC-081 · PDF Deep-Link Excerpt Card */
export function formatPdfQuoteCard(pdfName: string, page: number, quote: string): string {
  return `> "${quote.trim()}"\n> — [[${pdfName}#page=${Math.max(1, Math.floor(page))}]]`;
}

export function parsePdfDeepLink(text: string): { pdfName: string; page: number } | null {
  const m = text.match(/\[\[([^\]#]+\.pdf)#page=(\d+)\]\]/i);
  if (!m) return null;
  return { pdfName: m[1].trim(), page: parseInt(m[2], 10) };
}

/* SPEC-082 · Graph Mastery Heatmap Colorizer */
export function getMasteryNodeColor(retention: number): '#ef4444' | '#f59e0b' | '#10b981' {
  if (retention < 0.65) return '#ef4444';
  if (retention < 0.85) return '#f59e0b';
  return '#10b981';
}

/* SPEC-084 · Time-Travel Knowledge Graph Snapshot Filter */
export function filterGraphByTimestamp<T extends { createdAtMs: number }>(
  nodes: T[],
  cutoffMs: number
): T[] {
  return nodes.filter((n) => n.createdAtMs <= cutoffMs);
}

/* SPEC-085 · 1-Hop / 2-Hop Local Ego-Graph Extractor */
export function extractEgoGraph(
  centerId: string,
  edges: Array<{ from: string; to: string }>,
  hops: 1 | 2 = 1
): { nodeIds: string[]; edges: Array<{ from: string; to: string }> } {
  const visited = new Set<string>([centerId]);
  let frontier = new Set<string>([centerId]);

  for (let h = 0; h < hops; h++) {
    const next = new Set<string>();
    for (const e of edges) {
      if (frontier.has(e.from) && !visited.has(e.to)) next.add(e.to);
      if (frontier.has(e.to) && !visited.has(e.from)) next.add(e.from);
    }
    for (const id of next) visited.add(id);
    frontier = next;
  }

  return {
    nodeIds: Array.from(visited),
    edges: edges.filter((e) => visited.has(e.from) && visited.has(e.to)),
  };
}

/* SPEC-086 · BibTeX File Parser for [@ Autocomplete */
export interface BibEntry {
  key: string;
  title: string;
  author: string;
  year: string;
}

export function parseBibtexEntries(bibText: string): BibEntry[] {
  const entries: BibEntry[] = [];
  const blockRe = /@\w+\{([^,\s]+),([\s\S]*?)\n\}/g;
  let m: RegExpExecArray | null;
  while ((m = blockRe.exec(bibText)) !== null) {
    const key = m[1].trim();
    const body = m[2];
    const field = (name: string) =>
      body.match(new RegExp(`${name}\\s*=\\s*[{"]([^}"]+)[}"]`, 'i'))?.[1]?.trim() || '';
    entries.push({
      key,
      title: field('title'),
      author: field('author'),
      year: field('year'),
    });
  }
  return entries;
}

/* SPEC-089 · Spatial Infinite Canvas Layout Bounds */
export interface CanvasCard {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  noteId?: string;
  text?: string;
}

export function computeCanvasBoundingBox(cards: CanvasCard[]) {
  if (cards.length === 0) return { minX: 0, minY: 0, maxX: 800, maxY: 600 };
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const c of cards) {
    minX = Math.min(minX, c.x);
    minY = Math.min(minY, c.y);
    maxX = Math.max(maxX, c.x + c.w);
    maxY = Math.max(maxY, c.y + c.h);
  }
  return { minX, minY, maxX, maxY };
}

/* SPEC-093 · Bridge-Note Finder */
export function findBridgeNotes(notes: NoteItem[]): Array<{ title: string; degree: number }> {
  const degrees = new Map<string, number>();
  for (const n of notes) {
    const links = Array.from((n.content || '').matchAll(/\[\[([^\]|#]+)/g)).map((m) => m[1].trim());
    degrees.set(n.title, (degrees.get(n.title) || 0) + links.length);
    for (const target of links) {
      degrees.set(target, (degrees.get(target) || 0) + 1);
    }
  }
  return Array.from(degrees.entries())
    .map(([title, degree]) => ({ title, degree }))
    .sort((a, b) => b.degree - a.degree);
}

/* SPEC-094 · arXiv / DOI Identifier Extractor */
export function extractPaperIdentifierFromUrl(urlOrId: string): { kind: 'arxiv' | 'doi'; id: string } | null {
  const arxiv = urlOrId.match(/(?:arxiv\.org\/(?:abs|pdf)\/|arxiv:)\s*(\d{4}\.\d{4,5}(?:v\d+)?)/i);
  if (arxiv) return { kind: 'arxiv', id: arxiv[1] };
  const doi = urlOrId.match(/(10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+)/);
  if (doi) return { kind: 'doi', id: doi[1] };
  return null;
}

/* SPEC-099 · Graph Vector SVG Exporter */
export function exportGraphToSvg(
  nodes: Array<{ id: string; label: string; x: number; y: number }>,
  edges: Array<{ from: string; to: string }>
): string {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const lines = edges
    .map((e) => {
      const a = byId.get(e.from);
      const b = byId.get(e.to);
      return a && b ? `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#52525b" stroke-width="1.2"/>` : '';
    })
    .join('');
  const circles = nodes
    .map(
      (n) =>
        `<circle cx="${n.x}" cy="${n.y}" r="8" fill="#8b5cf6"/><text x="${n.x + 12}" y="${n.y + 4}" fill="#f4f4f5" font-size="11">${n.label}</text>`
    )
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" style="background:#09090b">${lines}${circles}</svg>`;
}

/* SPEC-100 · Course Workspace Context Manager */
export interface CourseWorkspaceContext {
  id: string;
  name: string;
  openTabIds: string[];
  activeNoteId: string;
  folderFilter: string;
}

export function switchWorkspaceContext(
  contexts: CourseWorkspaceContext[],
  id: string
): CourseWorkspaceContext | null {
  return contexts.find((c) => c.id === id) || null;
}
