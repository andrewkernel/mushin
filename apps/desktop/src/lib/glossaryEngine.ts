/**
 * SPEC-096 · Concept Glossary Auto-Generator
 * SPEC-097 · Cross-Note Symbol Table
 */

import type { NoteItem } from '../data/sampleVault';

export interface GlossaryEntry {
  term: string;
  definition: string;
  sourceNote: string;
}

export interface SymbolEntry {
  symbol: string;
  count: number;
  notes: string[];
}

export function extractConceptGlossary(notes: NoteItem[]): GlossaryEntry[] {
  const seen = new Map<string, GlossaryEntry>();
  const defRe = /^\s*(?:[-*]\s+)?\*\*([^*:\n]{2,48})\*\*\s*[:—–-]\s+(.{8,240})$/;

  for (const note of notes) {
    const lines = (note.content || '').replace(/\r\n/g, '\n').split('\n');
    for (const line of lines) {
      const m = line.match(defRe);
      if (!m) continue;
      const term = m[1].trim();
      const key = term.toLowerCase();
      if (!seen.has(key)) {
        seen.set(key, {
          term,
          definition: m[2].trim(),
          sourceNote: note.title,
        });
      }
    }
  }
  return Array.from(seen.values()).sort((a, b) => a.term.localeCompare(b.term));
}

export function extractSymbolTable(notes: NoteItem[]): SymbolEntry[] {
  const map = new Map<string, { count: number; notes: Set<string> }>();
  const symRe = /\\(?:alpha|beta|gamma|delta|epsilon|theta|lambda|mu|nu|xi|pi|rho|sigma|tau|phi|psi|omega|Gamma|Delta|Theta|Lambda|Sigma|Phi|Psi|Omega|nabla|hbar)/g;

  for (const note of notes) {
    const matches = (note.content || '').match(symRe);
    if (!matches) continue;
    for (const sym of matches) {
      const cur = map.get(sym) || { count: 0, notes: new Set<string>() };
      cur.count += 1;
      cur.notes.add(note.title);
      map.set(sym, cur);
    }
  }

  return Array.from(map.entries())
    .map(([symbol, data]) => ({
      symbol,
      count: data.count,
      notes: Array.from(data.notes),
    }))
    .sort((a, b) => b.count - a.count);
}

export function formatGlossaryMarkdown(entries: GlossaryEntry[]): string {
  const lines = [
    '# Concept Glossary',
    '',
    `> Compiled offline by Mushin · ${entries.length} definitions`,
    '',
    ...entries.map((e) => `- **${e.term}**: ${e.definition} *(from [[${e.sourceNote}]])*`),
  ];
  return lines.join('\n') + '\n';
}
