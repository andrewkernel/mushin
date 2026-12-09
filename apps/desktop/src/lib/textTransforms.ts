export interface NoteReadability {
  words: number;
  sentences: number;
  equations: number;
  readingMinutes: number;
  speakingMinutes: number;
  gradeLevel: number;
  equationDensityPct: number;
  openTasks: number;
  doneTasks: number;
}

export interface ExtractedEquation {
  index: number;
  latex: string;
  display: boolean;
}

export interface ParsedNoteFlashcard {
  front: string;
  back: string;
}

export function formatMarkdownTables(md: string): { content: string; tablesFormatted: number } {
  const lines = md.split('\n');
  const out: string[] = [];
  let i = 0;
  let tablesFormatted = 0;

  while (i < lines.length) {
    if (
      lines[i].trim().startsWith('|') &&
      i + 1 < lines.length &&
      /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])
    ) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i]);
        i++;
      }
      const rows = tableLines.map((line) =>
        line
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim())
      );
      const colCount = Math.max(...rows.map((r) => r.length));
      const widths = new Array<number>(colCount).fill(3);
      rows.forEach((row, rIdx) => {
        if (rIdx === 1) return;
        for (let c = 0; c < colCount; c++) {
          widths[c] = Math.max(widths[c], (row[c] ?? '').length);
        }
      });
      rows.forEach((row, rIdx) => {
        if (rIdx === 1) {
          out.push('| ' + widths.map((w) => '-'.repeat(w)).join(' | ') + ' |');
        } else {
          const cells = widths.map((w, c) => (row[c] ?? '').padEnd(w, ' '));
          out.push('| ' + cells.join(' | ') + ' |');
        }
      });
      tablesFormatted++;
    } else {
      out.push(lines[i]);
      i++;
    }
  }
  return { content: out.join('\n'), tablesFormatted };
}

export function normalizeLatexDelimiters(md: string): { content: string; fixes: number } {
  let fixes = 0;
  let next = md.replace(/\\\[([\s\S]*?)\\\]/g, (_m, inner: string) => {
    fixes++;
    return `$$${inner.trim()}$$`;
  });
  next = next.replace(/\\\(([\s\S]*?)\\\)/g, (_m, inner: string) => {
    fixes++;
    return `$${inner.trim()}$`;
  });
  // Balance unclosed display $$ blocks if odd count
  const displayMatches = next.match(/\$\$/g);
  if (displayMatches && displayMatches.length % 2 === 1) {
    next = `${next.trimEnd()}\n$$\n`;
    fixes++;
  }
  return { content: next, fixes };
}

export function polishTypography(md: string): { content: string; replacements: number } {
  let replacements = 0;
  // Only polish outside fenced code blocks and math blocks
  const segments = md.split(/(```[\s\S]*?```|\$\$[\s\S]*?\$\$|\$[^$\n]+\$)/g);
  const polished = segments.map((seg, idx) => {
    if (idx % 2 === 1) return seg;
    let s = seg;
    const rules: [RegExp, string][] = [
      [/\s--\s/g, ' — '],
      [/\s->\s/g, ' → '],
      [/\s<-\s/g, ' ← '],
      [/\s=>\s/g, ' ⇒ '],
      [/\s<=>\s/g, ' ⇔ '],
      [/\s!=\s/g, ' ≠ '],
      [/\s<=\s/g, ' ≤ '],
      [/\s>=\s/g, ' ≥ '],
      [/\s\+-\s/g, ' ± '],
    ];
    for (const [rx, rep] of rules) {
      const before = s;
      s = s.replace(rx, rep);
      if (s !== before) replacements++;
    }
    return s;
  });
  return { content: polished.join(''), replacements };
}

export function cleanupWhitespace(md: string): string {
  return md
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd() + '\n';
}

export function sortBulletLists(md: string): { content: string; sortedBlocks: number } {
  const lines = md.split('\n');
  const out: string[] = [];
  let i = 0;
  let sortedBlocks = 0;
  while (i < lines.length) {
    if (/^- (?!\[[ xX]\])/.test(lines[i])) {
      const block: string[] = [];
      while (i < lines.length && /^- (?!\[[ xX]\])/.test(lines[i])) {
        block.push(lines[i]);
        i++;
      }
      if (block.length > 1) {
        const sorted = [...block].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
        out.push(...sorted);
        sortedBlocks++;
      } else {
        out.push(...block);
      }
    } else {
      out.push(lines[i]);
      i++;
    }
  }
  return { content: out.join('\n'), sortedBlocks };
}

export function deduplicateListItems(md: string): { content: string; removed: number } {
  const lines = md.split('\n');
  const out: string[] = [];
  const seenInBlock = new Set<string>();
  let removed = 0;
  for (const line of lines) {
    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      const key = line.trim().toLowerCase();
      if (seenInBlock.has(key)) {
        removed++;
        continue;
      }
      seenInBlock.add(key);
      out.push(line);
    } else {
      seenInBlock.clear();
      out.push(line);
    }
  }
  return { content: out.join('\n'), removed };
}

export function toggleListStyle(md: string, target: 'bullet' | 'numbered' | 'checklist'): string {
  const lines = md.split('\n');
  let num = 1;
  return lines
    .map((line) => {
      const m = line.match(/^(\s*)(?:[-*]\s+\[[ xX]\]\s+|[-*]\s+|\d+\.\s+)(.+)$/);
      if (!m) {
        num = 1;
        return line;
      }
      const indent = m[1];
      const body = m[2];
      if (target === 'bullet') return `${indent}- ${body}`;
      if (target === 'checklist') return `${indent}- [ ] ${body}`;
      const res = `${indent}${num}. ${body}`;
      num++;
      return res;
    })
    .join('\n');
}

export function generateTableOfContents(md: string): string {
  const headings: { level: number; text: string }[] = [];
  for (const line of md.split('\n')) {
    const m = line.match(/^(#{2,4})\s+(.+)$/);
    if (m && m[2].trim().toLowerCase() !== 'contents') {
      headings.push({ level: m[1].length, text: m[2].trim() });
    }
  }
  if (headings.length === 0) return md;
  const tocLines = [
    '## Contents',
    '',
    ...headings.map((h) => `${'  '.repeat(h.level - 2)}- ${h.text}`),
    '',
  ];
  const tocBlock = tocLines.join('\n');
  // Replace existing Contents section if present
  if (/^## Contents\n[\s\S]*?(?=\n## |\n# |$)/m.test(md)) {
    return md.replace(/^## Contents\n[\s\S]*?(?=\n## |\n# |$)/m, tocBlock.trimEnd());
  }
  // Insert right after first H1, or at top
  const firstH1 = md.match(/^# .+\n/);
  if (firstH1 && firstH1.index !== undefined) {
    const pos = firstH1.index + firstH1[0].length;
    return `${md.slice(0, pos)}\n${tocBlock}${md.slice(pos).replace(/^\n+/, '\n')}`;
  }
  return `${tocBlock}\n${md}`;
}

export function extractEquations(md: string): ExtractedEquation[] {
  const results: ExtractedEquation[] = [];
  const withoutCode = md.replace(/```[\s\S]*?```/g, '');
  let idx = 1;
  const rx = /\$\$([\s\S]*?)\$\$|\$([^$\n]+?)\$/g;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(withoutCode)) !== null) {
    const display = m[1] !== undefined;
    const raw = (m[1] ?? m[2] ?? '').trim();
    if (raw.length > 0) {
      results.push({ index: idx++, latex: raw, display });
    }
  }
  return results;
}

export function appendEquationAppendix(md: string): { content: string; count: number } {
  const eqs = extractEquations(md);
  if (eqs.length === 0) return { content: md, count: 0 };
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const eq of eqs) {
    if (!seen.has(eq.latex)) {
      seen.add(eq.latex);
      unique.push(eq.latex);
    }
  }
  const block = [
    '',
    '## Equation Appendix',
    '',
    ...unique.map((latex, i) => `${i + 1}. $$${latex}$$`),
    '',
  ].join('\n');
  return { content: `${md.trimEnd()}\n${block}`, count: unique.length };
}

export function extractOpenTodosSummary(md: string): { content: string; count: number } {
  const todos: string[] = [];
  for (const line of md.split('\n')) {
    const m = line.match(/^\s*-\s+\[\s\]\s+(.+)$/);
    if (m) todos.push(m[1].trim());
  }
  if (todos.length === 0) return { content: md, count: 0 };
  const summary = [
    '## Open Action Items',
    '',
    ...todos.map((t) => `- [ ] ${t}`),
    '',
  ].join('\n');
  return { content: `${summary}\n${md}`, count: todos.length };
}

export function stripMarkdownToPlainText(md: string): string {
  return md
    .replace(/:::artifact\s+\w+/g, '')
    .replace(/```[\s\S]*?```/g, (block) => block.replace(/```\w*\n?/g, '').trim())
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, target: string, alias?: string) => alias || target)
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function extractNoteTags(md: string): string[] {
  const withoutCodeAndMath = md
    .replace(/```[\s\S]*?```/g, '')
    .replace(/\$\$[\s\S]*?\$\$/g, '')
    .replace(/\$[^$\n]+\$/g, '');
  const tags = new Set<string>();
  const rx = /(?:^|\s)#([a-zA-Z][a-zA-Z0-9_-]{1,28})\b/g;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(withoutCodeAndMath)) !== null) {
    tags.add(m[1].toLowerCase());
  }
  return Array.from(tags).sort();
}

export function parseFlashcardsFromNote(md: string): ParsedNoteFlashcard[] {
  const cards: ParsedNoteFlashcard[] = [];
  const lines = md.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    // Format 1: Term :: Definition
    const dbl = line.match(/^(?:[-*]\s+)?(.+?)\s*::\s*(.+)$/);
    if (dbl && dbl[1].trim().length >= 2 && dbl[2].trim().length >= 2) {
      cards.push({ front: dbl[1].trim(), back: dbl[2].trim() });
      continue;
    }
    // Format 2: Q: ... followed by A: ...
    const q = line.match(/^(?:\*\*)?Q:(?:\*\*)?\s*(.+)$/i);
    if (q && i + 1 < lines.length) {
      const a = lines[i + 1].trim().match(/^(?:\*\*)?A:(?:\*\*)?\s*(.+)$/i);
      if (a) {
        cards.push({ front: q[1].trim(), back: a[1].trim() });
        i++;
      }
    }
  }
  return cards;
}

function estimateSyllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (w.length <= 3) return 1;
  const cleaned = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const groups = cleaned.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

export function analyzeNoteReadability(md: string): NoteReadability {
  const equations = extractEquations(md).length;
  const openTasks = (md.match(/^\s*-\s+\[\s\]\s+/gm) ?? []).length;
  const doneTasks = (md.match(/^\s*-\s+\[[xX]\]\s+/gm) ?? []).length;
  const plain = stripMarkdownToPlainText(
    md.replace(/\$\$[\s\S]*?\$\$/g, ' ').replace(/\$[^$\n]+\$/g, ' ')
  );
  const wordsArr = plain.split(/\s+/).filter((w) => /[a-zA-Z0-9]/.test(w));
  const words = wordsArr.length;
  const sentences = Math.max(1, (plain.match(/[.!?]+(?:\s|$)/g) ?? []).length);
  const syllables = wordsArr.reduce((acc, w) => acc + estimateSyllables(w), 0);
  const fkGrade =
    words > 0
      ? Math.max(1, Math.min(18, 0.39 * (words / sentences) + 11.8 * (syllables / words) - 15.59))
      : 0;
  const readingMinutes = Math.max(1, Math.ceil(words / 200));
  const speakingMinutes = Math.max(1, Math.ceil(words / 140));
  const equationDensityPct = words > 0 ? Math.min(100, Math.round((equations / Math.max(1, words / 25)) * 100)) : 0;

  return {
    words,
    sentences,
    equations,
    readingMinutes,
    speakingMinutes,
    gradeLevel: Number(fkGrade.toFixed(1)),
    equationDensityPct,
    openTasks,
    doneTasks,
  };
}
