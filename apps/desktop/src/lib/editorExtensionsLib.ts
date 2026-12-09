/**
 * Core Editor Utility Engines:
 * - SPEC-005 · Footnote & Sidenote Extractor ([^1])
 * - SPEC-013 · Table Column Sorter, Formula Evaluator (=SUM, =AVG) & CSV/TSV Parser
 * - SPEC-016 · Smart Typographic Auto-Pair & Fraction Wrapper
 * - SPEC-019 · Word-Level LCS Diff Engine for Version History Snapshots
 */

/* SPEC-005 · Footnote Extractor */
export interface FootnoteItem {
  id: string;
  text: string;
}

export function extractFootnotes(markdown: string): {
  definitions: Record<string, string>;
  references: string[];
} {
  const definitions: Record<string, string> = {};
  const references: string[] = [];
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');

  for (const line of lines) {
    const def = line.match(/^\[\^([^\]]+)\]:\s*(.+)$/);
    if (def) {
      definitions[def[1].trim()] = def[2].trim();
    } else {
      for (const m of line.matchAll(/\[\^([^\]]+)\]/g)) {
        const key = m[1].trim();
        if (!references.includes(key)) references.push(key);
      }
    }
  }
  return { definitions, references };
}

/* SPEC-013 · Table Sorting, Formula Cells & CSV/TSV Paste */
export function parseDelimitedToTable(raw: string): string[][] {
  const lines = raw
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];
  const delim = lines[0].includes('\t') ? '\t' : ',';
  const rows = lines.map((l) => l.split(delim).map((c) => c.trim().replace(/^"|"$/g, '')));
  const maxCols = Math.max(1, ...rows.map((r) => r.length));
  return rows.map((r) => Array.from({ length: maxCols }, (_, i) => r[i] ?? ''));
}

export function sortTableRows(rows: string[][], colIdx: number, asc = true): string[][] {
  if (rows.length <= 1) return rows;
  const [header, ...body] = rows;
  const sorted = [...body].sort((a, b) => {
    const va = a[colIdx] ?? '';
    const vb = b[colIdx] ?? '';
    const na = Number(va);
    const nb = Number(vb);
    const cmp = Number.isFinite(na) && Number.isFinite(nb) && va !== '' && vb !== ''
      ? na - nb
      : va.localeCompare(vb);
    return asc ? cmp : -cmp;
  });
  return [header, ...sorted];
}

export function evaluateTableFormula(rows: string[][], colIdx: number, formula: 'SUM' | 'AVG'): number {
  const nums = rows
    .slice(1)
    .map((r) => Number(r[colIdx]))
    .filter((n) => Number.isFinite(n));
  if (nums.length === 0) return 0;
  const sum = nums.reduce((a, b) => a + b, 0);
  return formula === 'SUM' ? sum : sum / nums.length;
}

/* SPEC-016 · Smart Auto-Pair & Fraction Wrapper */
export function wrapSelectionWithOperator(selection: string, trigger: '/' | '(' | '[' | '$'): string {
  const s = selection.trim();
  if (!s) return trigger;
  if (trigger === '/') return `\\frac{${s}}{}`;
  if (trigger === '(') return `(${s})`;
  if (trigger === '[') return `[${s}]`;
  return `$${s}$`;
}

/* SPEC-019 · Word-Level Diff Engine */
export interface WordDiffToken {
  type: 'equal' | 'add' | 'remove';
  text: string;
}

export function computeWordDiff(before: string, after: string): WordDiffToken[] {
  const a = before.split(/(\s+)/).filter((t) => t.length > 0);
  const b = after.split(/(\s+)/).filter((t) => t.length > 0);
  const m = a.length;
  const n = b.length;

  // DP LCS table
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const out: WordDiffToken[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      out.push({ type: 'equal', text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ type: 'remove', text: a[i++] });
    } else {
      out.push({ type: 'add', text: b[j++] });
    }
  }
  while (i < m) out.push({ type: 'remove', text: a[i++] });
  while (j < n) out.push({ type: 'add', text: b[j++] });
  return out;
}
