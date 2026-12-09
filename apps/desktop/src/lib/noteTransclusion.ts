/**
 * SPEC-001 · Live Block Transclusion (![[Note#Heading]]) with Cycle Detection
 * SPEC-002 · Auto-Numbered Equations (\label{eq:...}) & \eqref{} Resolver
 */

import type { NoteItem } from '../data/sampleVault';

export interface ResolvedTransclusion {
  targetTitle: string;
  heading?: string;
  content: string;
  found: boolean;
  cycleDetected?: boolean;
}

function extractSectionFromMarkdown(markdown: string, heading: string): string | null {
  const target = heading.trim().toLowerCase();
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  let startIdx = -1;
  let startLevel = 0;

  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].trim().match(/^(#{1,6})\s+(.+)$/);
    if (m && m[2].replace(/[*`$]/g, '').trim().toLowerCase() === target) {
      startIdx = i;
      startLevel = m[1].length;
      break;
    }
  }
  if (startIdx === -1) return null;

  const out: string[] = [lines[startIdx]];
  for (let i = startIdx + 1; i < lines.length; i++) {
    const m = lines[i].trim().match(/^(#{1,6})\s+/);
    if (m && m[1].length <= startLevel) break;
    out.push(lines[i]);
  }
  return out.join('\n').trim();
}

/**
 * Resolves ![[Note]] or ![[Note#Heading]] embeds with depth-3 circular guard.
 */
export function resolveTransclusions(
  markdown: string,
  notes: NoteItem[],
  maxDepth = 3,
  visited = new Set<string>()
): string {
  if (maxDepth <= 0) return markdown;
  return markdown.replace(/!\[\[([^\]\n]+)\]\]/g, (full, rawTarget: string) => {
    const [rawTitle, rawHeading] = rawTarget.split('#');
    const title = rawTitle.trim();
    const heading = rawHeading?.trim();
    const visitKey = `${title.toLowerCase()}#${(heading || '').toLowerCase()}`;

    if (visited.has(visitKey)) {
      return `> [!WARNING] Circular Transclusion Blocked\n> Cycle detected while embedding \`${rawTarget}\`.`;
    }

    const note = notes.find((n) => n.title.toLowerCase() === title.toLowerCase());
    if (!note) return full;

    const extracted = heading ? extractSectionFromMarkdown(note.content, heading) : note.content.trim();
    if (!extracted) return full;

    const nextVisited = new Set(visited);
    nextVisited.add(visitKey);
    return resolveTransclusions(extracted, notes, maxDepth - 1, nextVisited);
  });
}

export interface EquationRefMap {
  labels: Record<string, number>;
  resolvedMarkdown: string;
}

/**
 * SPEC-002 · Scans display equations containing \label{eq:name}, assigns sequential
 * numbers (1), (2), ..., and resolves \eqref{eq:name} to (1), (2), ...
 */
export function resolveEquationNumbers(markdown: string): EquationRefMap {
  const labels: Record<string, number> = {};
  let counter = 0;

  // Pass 1: discover \label{...} inside $$...$$ blocks
  const numbered = markdown.replace(/\$\$([\s\S]*?)\$\$/g, (full, body: string) => {
    const labelMatch = body.match(/\\label\{([^}]+)\}/);
    if (!labelMatch) return full;
    const key = labelMatch[1].trim();
    counter += 1;
    labels[key] = counter;
    const cleaned = body.replace(/\\label\{[^}]+\}/g, '').trim();
    return `$$${cleaned} \\tag{${counter}}$$`;
  });

  // Pass 2: replace \eqref{key} with (N)
  const resolvedMarkdown = numbered.replace(/\\eqref\{([^}]+)\}/g, (full, key: string) => {
    const num = labels[key.trim()];
    return num !== undefined ? `(${num})` : full;
  });

  return { labels, resolvedMarkdown };
}
