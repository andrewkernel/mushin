import type { NoteItem } from '../data/sampleVault';

export type FormulaIndexKind = 'equation' | 'theorem' | 'exam';

export interface FormulaIndexEntry {
  id: string;
  kind: FormulaIndexKind;
  noteId: string;
  noteTitle: string;
  folder: string;
  section: string;
  line: number;
  title?: string;
  latex?: string;
  body?: string;
}

/**
 * Scans every note in the vault (ignoring fenced code blocks) and extracts
 * display equations ($$...$$) plus [!THEOREM] and [!EXAM] callouts.
 */
export function extractVaultFormulaIndex(notes: NoteItem[]): FormulaIndexEntry[] {
  const entries: FormulaIndexEntry[] = [];

  for (const note of notes) {
    const lines = (note.content || '').replace(/\r\n/g, '\n').split('\n');
    let inFence = false;
    let currentSection = note.title;
    let i = 0;

    while (i < lines.length) {
      const trimmed = lines[i].trim();

      if (trimmed.startsWith('```')) {
        inFence = !inFence;
        i++;
        continue;
      }
      if (inFence) {
        i++;
        continue;
      }

      const hMatch = trimmed.match(/^#{1,3}\s+(.+)$/);
      if (hMatch) {
        currentSection = hMatch[1].replace(/[*`$]/g, '').trim();
        i++;
        continue;
      }

      // Display equation $$...$$
      if (trimmed.startsWith('$$')) {
        const startLine = i + 1;
        let latex: string;
        if (trimmed.length > 4 && trimmed.endsWith('$$')) {
          latex = trimmed.slice(2, -2).trim();
          i++;
        } else {
          const buf: string[] = [];
          const firstRest = trimmed.slice(2).trim();
          if (firstRest) buf.push(firstRest);
          i++;
          while (i < lines.length) {
            const cur = lines[i].trim();
            if (cur.endsWith('$$')) {
              const before = cur.slice(0, -2).trim();
              if (before) buf.push(before);
              i++;
              break;
            }
            buf.push(lines[i]);
            i++;
          }
          latex = buf.join('\n').trim();
        }
        if (latex) {
          entries.push({
            id: `${note.id}:eq:${startLine}`,
            kind: 'equation',
            noteId: note.id,
            noteTitle: note.title,
            folder: note.folder,
            section: currentSection,
            line: startLine,
            latex,
          });
        }
        continue;
      }

      // [!THEOREM] or [!EXAM] callout blocks
      const calloutMatch = trimmed.match(/^>\s*\[!(THEOREM|EXAM)\]\s*(.*)$/i);
      if (calloutMatch) {
        const startLine = i + 1;
        const kind: FormulaIndexKind =
          calloutMatch[1].toUpperCase() === 'THEOREM' ? 'theorem' : 'exam';
        const title = calloutMatch[2].trim() || (kind === 'theorem' ? 'Theorem' : 'Exam Hint');
        const bodyLines: string[] = [];
        i++;
        while (i < lines.length && lines[i].trim().startsWith('>')) {
          bodyLines.push(lines[i].trim().replace(/^>\s?/, ''));
          i++;
        }
        entries.push({
          id: `${note.id}:${kind}:${startLine}`,
          kind,
          noteId: note.id,
          noteTitle: note.title,
          folder: note.folder,
          section: currentSection,
          line: startLine,
          title,
          body: bodyLines.join(' ').trim(),
        });
        continue;
      }

      i++;
    }
  }

  return entries;
}

export function filterFormulaIndex(
  entries: FormulaIndexEntry[],
  query: string,
  kindFilter: 'all' | FormulaIndexKind = 'all'
): FormulaIndexEntry[] {
  const q = query.trim().toLowerCase();
  return entries.filter((entry) => {
    if (kindFilter !== 'all' && entry.kind !== kindFilter) return false;
    if (!q) return true;
    const haystack = [
      entry.noteTitle,
      entry.folder,
      entry.section,
      entry.title || '',
      entry.latex || '',
      entry.body || '',
    ]
      .join(' ')
      .toLowerCase();
    return q.split(/\s+/).every((tok) => haystack.includes(tok));
  });
}

export function exportFormulaIndexMarkdown(entries: FormulaIndexEntry[]): string {
  const lines: string[] = [
    '# Master Vault Formula & Theorem Index',
    '',
    `> Generated offline by Mushin · ${entries.length} indexed items`,
    '',
  ];
  const byNote = new Map<string, FormulaIndexEntry[]>();
  for (const e of entries) {
    const list = byNote.get(e.noteTitle) || [];
    list.push(e);
    byNote.set(e.noteTitle, list);
  }
  for (const [noteTitle, list] of byNote.entries()) {
    lines.push(`## ${noteTitle}`, '');
    for (const item of list) {
      if (item.kind === 'equation' && item.latex) {
        lines.push(`**${item.section}** (line ${item.line}):`, '', `$$${item.latex}$$`, '');
      } else {
        const badge = item.kind === 'theorem' ? 'THEOREM' : 'EXAM';
        lines.push(`> [!${badge}] ${item.title || badge}`, `> ${item.body || ''}`, '');
      }
    }
  }
  return lines.join('\n').trim() + '\n';
}
