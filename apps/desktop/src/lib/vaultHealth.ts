import type { NoteItem as Note } from '../data/sampleVault';

export interface BrokenLinkIssue {
  noteId: string;
  noteTitle: string;
  target: string;
}

export interface VaultHealthReport {
  score: number;
  totalNotes: number;
  totalWords: number;
  totalBytes: number;
  brokenLinks: BrokenLinkIssue[];
  orphanNotes: { id: string; title: string }[];
  unbalancedLatex: { id: string; title: string; reason: string }[];
  stubNotes: { id: string; title: string; words: number }[];
  duplicateTitles: { title: string; noteIds: string[] }[];
}

function normalizeTitleKey(s: string): string {
  return s.trim().toLowerCase();
}

export function analyzeVaultHealth(notes: Note[]): VaultHealthReport {
  const titleMap = new Map<string, Note[]>();
  const idSet = new Set<string>();
  let totalWords = 0;
  let totalBytes = 0;

  for (const n of notes) {
    idSet.add(n.id);
    const key = normalizeTitleKey(n.title);
    const arr = titleMap.get(key) ?? [];
    arr.push(n);
    titleMap.set(key, arr);
    totalBytes += new TextEncoder().encode(n.content).length;
    totalWords += n.content.trim() ? n.content.trim().split(/\s+/).length : 0;
  }

  const brokenLinks: BrokenLinkIssue[] = [];
  const incomingCounts = new Map<string, number>();
  const outgoingCounts = new Map<string, number>();
  const unbalancedLatex: { id: string; title: string; reason: string }[] = [];
  const stubNotes: { id: string; title: string; words: number }[] = [];

  for (const n of notes) {
    const words = n.content.trim() ? n.content.trim().split(/\s+/).length : 0;
    if (words < 15) {
      stubNotes.push({ id: n.id, title: n.title, words });
    }

    // Check wikilinks
    const rx = /\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g;
    let m: RegExpExecArray | null;
    while ((m = rx.exec(n.content)) !== null) {
      const target = m[1].trim();
      const targetKey = normalizeTitleKey(target);
      const matched = titleMap.get(targetKey);
      if (!matched || matched.length === 0) {
        brokenLinks.push({ noteId: n.id, noteTitle: n.title, target });
      } else {
        outgoingCounts.set(n.id, (outgoingCounts.get(n.id) ?? 0) + 1);
        for (const t of matched) {
          if (t.id !== n.id) {
            incomingCounts.set(t.id, (incomingCounts.get(t.id) ?? 0) + 1);
          }
        }
      }
    }

    // Check unbalanced $$ or inline $ outside code blocks
    const withoutCode = n.content.replace(/```[\s\S]*?```/g, '').replace(/`[^`]+`/g, '');
    const displayDelims = (withoutCode.match(/\$\$/g) ?? []).length;
    if (displayDelims % 2 === 1) {
      unbalancedLatex.push({ id: n.id, title: n.title, reason: 'Unclosed $$ display math block' });
    } else {
      const noDisplay = withoutCode.replace(/\$\$[\s\S]*?\$\$/g, '');
      const inlineDelims = (noDisplay.match(/(?<!\\)\$/g) ?? []).length;
      if (inlineDelims % 2 === 1) {
        unbalancedLatex.push({ id: n.id, title: n.title, reason: 'Unclosed $ inline math delimiter' });
      }
    }
  }

  const orphanNotes: { id: string; title: string }[] = [];
  if (notes.length > 1) {
    for (const n of notes) {
      const inc = incomingCounts.get(n.id) ?? 0;
      const out = outgoingCounts.get(n.id) ?? 0;
      if (inc === 0 && out === 0) {
        orphanNotes.push({ id: n.id, title: n.title });
      }
    }
  }

  const duplicateTitles: { title: string; noteIds: string[] }[] = [];
  for (const [, arr] of titleMap.entries()) {
    if (arr.length > 1) {
      duplicateTitles.push({ title: arr[0].title, noteIds: arr.map((x) => x.id) });
    }
  }

  // Score calculation (0-100)
  const penalty =
    brokenLinks.length * 6 +
    unbalancedLatex.length * 8 +
    duplicateTitles.length * 5 +
    Math.min(15, orphanNotes.length * 2) +
    Math.min(10, stubNotes.length * 2);
  const score = Math.max(0, Math.min(100, 100 - penalty));

  return {
    score,
    totalNotes: notes.length,
    totalWords,
    totalBytes,
    brokenLinks,
    orphanNotes,
    unbalancedLatex,
    stubNotes,
    duplicateTitles,
  };
}

export function formatVaultHealthMarkdown(report: VaultHealthReport): string {
  const lines: string[] = [
    `# Vault Health Diagnostics Report`,
    '',
    `- **Health Score:** ${report.score} / 100`,
    `- **Total Notes:** ${report.totalNotes}`,
    `- **Total Words:** ${report.totalWords.toLocaleString()}`,
    `- **Approx. Vault Size:** ${(report.totalBytes / 1024).toFixed(1)} KB`,
    '',
  ];

  if (report.brokenLinks.length > 0) {
    lines.push(`## Broken Wikilinks (${report.brokenLinks.length})`, '');
    for (const b of report.brokenLinks) {
      lines.push(`- [[${b.noteTitle}]] → missing \`[[${b.target}]]\``);
    }
    lines.push('');
  }

  if (report.unbalancedLatex.length > 0) {
    lines.push(`## Unbalanced LaTeX (${report.unbalancedLatex.length})`, '');
    for (const u of report.unbalancedLatex) {
      lines.push(`- [[${u.title}]]: ${u.reason}`);
    }
    lines.push('');
  }

  if (report.orphanNotes.length > 0) {
    lines.push(`## Orphan Notes (${report.orphanNotes.length})`, '');
    for (const o of report.orphanNotes) {
      lines.push(`- [[${o.title}]]`);
    }
    lines.push('');
  }

  if (report.stubNotes.length > 0) {
    lines.push(`## Stub Notes (< 15 words) (${report.stubNotes.length})`, '');
    for (const s of report.stubNotes) {
      lines.push(`- [[${s.title}]] (${s.words} words)`);
    }
    lines.push('');
  }

  if (report.duplicateTitles.length > 0) {
    lines.push(`## Duplicate Titles (${report.duplicateTitles.length})`, '');
    for (const d of report.duplicateTitles) {
      lines.push(`- "${d.title}" (${d.noteIds.length} copies)`);
    }
    lines.push('');
  }

  return lines.join('\n');
}
