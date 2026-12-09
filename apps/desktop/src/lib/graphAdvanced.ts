/**
 * Advanced Graph & Research Integrity Engines:
 * - SPEC-090 · Graph Community Detection (Label Propagation)
 * - SPEC-091 · Nested Tag Taxonomy Tree Builder & Bulk Tag Renamer
 * - SPEC-095 · Immutable Research Lab Notebook Hash-Chained Log Verifier
 */

import type { NoteItem } from '../data/sampleVault';

/* SPEC-090 · Label Propagation Community Detection */
export function detectGraphCommunities(
  nodes: string[],
  edges: Array<{ from: string; to: string }>,
  iterations = 8
): Record<string, string> {
  const adj = new Map<string, string[]>();
  for (const n of nodes) adj.set(n, []);
  for (const e of edges) {
    adj.get(e.from)?.push(e.to);
    adj.get(e.to)?.push(e.from);
  }

  const label = new Map<string, string>();
  for (const n of nodes) label.set(n, n);

  for (let it = 0; it < iterations; it++) {
    let changed = false;
    for (const n of nodes) {
      const neighbors = adj.get(n) || [];
      if (neighbors.length === 0) continue;
      const counts = new Map<string, number>();
      for (const nb of neighbors) {
        const l = label.get(nb) || nb;
        counts.set(l, (counts.get(l) || 0) + 1);
      }
      let bestLabel = label.get(n) || n;
      let bestCount = -1;
      for (const [l, c] of counts.entries()) {
        if (c > bestCount || (c === bestCount && l < bestLabel)) {
          bestCount = c;
          bestLabel = l;
        }
      }
      if (bestLabel !== label.get(n)) {
        label.set(n, bestLabel);
        changed = true;
      }
    }
    if (!changed) break;
  }

  return Object.fromEntries(label.entries());
}

/* SPEC-091 · Nested Tag Taxonomy Tree & Bulk Tag Renamer */
export interface TagTreeNode {
  name: string;
  fullTag: string;
  count: number;
  children: TagTreeNode[];
}

export function buildTagTaxonomyTree(tags: string[]): TagTreeNode[] {
  const root: TagTreeNode[] = [];

  for (const raw of tags) {
    const clean = raw.replace(/^#/, '').trim();
    if (!clean) continue;
    const parts = clean.split('/').filter(Boolean);
    let level = root;
    let prefix = '';

    for (const part of parts) {
      prefix = prefix ? `${prefix}/${part}` : part;
      let node = level.find((n) => n.name === part);
      if (!node) {
        node = { name: part, fullTag: prefix, count: 0, children: [] };
        level.push(node);
      }
      node.count += 1;
      level = node.children;
    }
  }
  return root;
}

export function bulkRenameTagInNotes(
  notes: NoteItem[],
  oldTag: string,
  newTag: string
): Array<{ id: string; content: string; replacements: number }> {
  const cleanOld = oldTag.replace(/^#/, '').trim();
  const cleanNew = newTag.replace(/^#/, '').trim();
  if (!cleanOld || !cleanNew) return [];
  const escaped = cleanOld.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rx = new RegExp(`#${escaped}(?![a-zA-Z0-9_/-])`, 'g');

  return notes.map((n) => {
    const matches = n.content.match(rx);
    return {
      id: n.id,
      content: n.content.replace(rx, `#${cleanNew}`),
      replacements: matches ? matches.length : 0,
    };
  });
}

/* SPEC-095 · Immutable Research Lab Notebook Hash Chain (FNV-1a 64-bit hex) */
export interface LabLogEntry {
  index: number;
  timestamp: string;
  content: string;
  prevHash: string;
  hash: string;
}

function deterministicHexHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return ((h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0'));
}

export function appendLabLogEntry(
  chain: LabLogEntry[],
  content: string,
  timestamp = new Date().toISOString()
): LabLogEntry[] {
  const prevHash = chain.length > 0 ? chain[chain.length - 1].hash : '0000000000000000';
  const index = chain.length;
  const hash = deterministicHexHash(`${index}|${timestamp}|${prevHash}|${content}`);
  return [...chain, { index, timestamp, content, prevHash, hash }];
}

export function verifyLabLogChain(chain: LabLogEntry[]): boolean {
  for (let i = 0; i < chain.length; i++) {
    const e = chain[i];
    const expectedPrev = i === 0 ? '0000000000000000' : chain[i - 1].hash;
    if (e.prevHash !== expectedPrev) return false;
    const expectedHash = deterministicHexHash(`${e.index}|${e.timestamp}|${e.prevHash}|${e.content}`);
    if (e.hash !== expectedHash) return false;
  }
  return true;
}
