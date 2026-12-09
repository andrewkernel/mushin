/**
 * Pure Knowledge Graph & Smart Query Engines:
 * - SPEC-083 · Shortest Learning Path BFS Finder
 * - SPEC-088 · Cross-Note Definition Drift Detector
 * - SPEC-092 · Saved Smart Query Folder Evaluator
 * - SPEC-098 · Orphan Rescue Top-3 Semantic Match Finder
 */

import type { NoteItem } from '../data/sampleVault';

/* SPEC-083 · Shortest Learning Path in Wikilink Graph */
export function findShortestLearningPath(
  notes: NoteItem[],
  startTitle: string,
  targetTitle: string
): string[] | null {
  const adj = new Map<string, string[]>();
  const titleMap = new Map<string, string>();
  for (const n of notes) {
    titleMap.set(n.title.toLowerCase(), n.title);
    const links: string[] = [];
    for (const m of (n.content || '').matchAll(/\[\[([^\]|#]+)/g)) {
      links.push(m[1].trim().toLowerCase());
    }
    adj.set(n.title.toLowerCase(), links);
  }

  const start = startTitle.toLowerCase();
  const goal = targetTitle.toLowerCase();
  if (!titleMap.has(start) || !titleMap.has(goal)) return null;
  if (start === goal) return [titleMap.get(start)!];

  const queue: string[][] = [[start]];
  const visited = new Set<string>([start]);
  while (queue.length > 0) {
    const path = queue.shift()!;
    const cur = path[path.length - 1];
    for (const nxt of adj.get(cur) || []) {
      if (visited.has(nxt) || !titleMap.has(nxt)) continue;
      const nextPath = [...path, nxt];
      if (nxt === goal) return nextPath.map((k) => titleMap.get(k)!);
      visited.add(nxt);
      queue.push(nextPath);
    }
  }
  return null;
}

/* SPEC-088 · Definition Drift Detector */
export function detectDefinitionDrift(notes: NoteItem[]): Array<{
  term: string;
  occurrences: Array<{ noteTitle: string; definition: string }>;
}> {
  const byTerm = new Map<string, Array<{ noteTitle: string; definition: string }>>();
  const defRe = /\*\*([^*:\n]{2,40})\*\*\s*:\s+([^.\n]{6,200})/;
  for (const n of notes) {
    for (const line of (n.content || '').split('\n')) {
      const m = line.match(defRe);
      if (!m) continue;
      const key = m[1].trim().toLowerCase();
      const list = byTerm.get(key) || [];
      list.push({ noteTitle: n.title, definition: m[2].trim() });
      byTerm.set(key, list);
    }
  }
  const drifts: Array<{ term: string; occurrences: Array<{ noteTitle: string; definition: string }> }> = [];
  for (const [term, occ] of byTerm.entries()) {
    const uniqueDefs = new Set(occ.map((o) => o.definition.toLowerCase()));
    if (uniqueDefs.size > 1) {
      drifts.push({ term, occurrences: occ });
    }
  }
  return drifts;
}

/* SPEC-092 · Smart Query Folder Evaluator ("tag:#exam AND has:equation") */
export function evaluateSmartQuery(notes: NoteItem[], query: string): NoteItem[] {
  const clauses = query
    .split(/\s+AND\s+/i)
    .map((c) => c.trim())
    .filter(Boolean);
  if (clauses.length === 0) return notes;

  return notes.filter((n) =>
    clauses.every((clause) => {
      if (/^has:equation$/i.test(clause)) return /\$\$[\s\S]+?\$\$|\$[^$\n]+\$/.test(n.content);
      if (/^has:lab$/i.test(clause)) return /:::artifact\s+/i.test(n.content);
      if (/^has:todo$/i.test(clause)) return /^-\s+\[\s\]\s+/m.test(n.content);
      const tagM = clause.match(/^tag:#?(.+)$/i);
      if (tagM) {
        const t = tagM[1].toLowerCase();
        const noteTags = (n as NoteItem & { tags?: string[] }).tags;
        return (
          Boolean(noteTags?.some((x) => x.toLowerCase() === t)) ||
          n.content.toLowerCase().includes(`#${t}`)
        );
      }
      const folderM = clause.match(/^folder:(.+)$/i);
      if (folderM) return n.folder.toLowerCase().includes(folderM[1].toLowerCase());
      return (
        n.title.toLowerCase().includes(clause.toLowerCase()) ||
        n.content.toLowerCase().includes(clause.toLowerCase())
      );
    })
  );
}

/* SPEC-098 · Orphan Rescue Top-3 Semantic Suggestions */
export function suggestLinksForOrphan(orphan: NoteItem, notes: NoteItem[], topK = 3): NoteItem[] {
  const tokenize = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 3)
    );
  const srcTokens = tokenize(`${orphan.title} ${orphan.content}`);
  return notes
    .filter((n) => n.id !== orphan.id)
    .map((n) => {
      const t = tokenize(`${n.title} ${n.content}`);
      let overlap = 0;
      for (const w of srcTokens) if (t.has(w)) overlap++;
      const score = overlap / Math.max(1, Math.sqrt(srcTokens.size * t.size));
      return { note: n, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map((x) => x.note);
}
