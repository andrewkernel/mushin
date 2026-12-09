/**
 * SDD Wave 9 — Pillar 7 Vault Sync, Indexing & Storage Engines (13 specs -> Pillar 7 20/20):
 * - SPEC-121 · LWW-Element-Set CRDT Multi-Device Note Merger
 * - SPEC-122 · Git Vault Porcelain Status Parser
 * - SPEC-123 · Trigram Inverted Index (Sub-5ms Substring & LaTeX Search)
 * - SPEC-124 · Content-Addressed Asset Dedup & Orphan Sweeper
 * - SPEC-125 · Biometric/Passphrase Vault Auto-Lock Controller
 * - SPEC-126 · 30-Day Soft-Delete Trash & Restore Manager
 * - SPEC-131 · Multi-Vault Registry Switcher
 * - SPEC-133 · Selective Sync & Large-Media Pinning Filter
 * - SPEC-134 · Incremental Background Delta Indexer
 * - SPEC-136 · Vault Storage Telemetry Aggregator
 * - SPEC-137 · Read-Only Semester Archive Guard
 * - SPEC-139 · Portable Archive Checksum Packager & Verifier
 * - SPEC-140 · Headless `mushin` CLI Argument Parser
 */

/* SPEC-121 · LWW CRDT Note Sync Merger */
export interface CrdtNoteRecord {
  id: string;
  content: string;
  lamportTs: number;
  deviceId: string;
  deleted?: boolean;
}

export function mergeCrdtNoteSets(local: CrdtNoteRecord[], remote: CrdtNoteRecord[]): CrdtNoteRecord[] {
  const merged = new Map<string, CrdtNoteRecord>();
  for (const item of [...local, ...remote]) {
    const cur = merged.get(item.id);
    if (
      !cur ||
      item.lamportTs > cur.lamportTs ||
      (item.lamportTs === cur.lamportTs && item.deviceId > cur.deviceId)
    ) {
      merged.set(item.id, item);
    }
  }
  return Array.from(merged.values());
}

/* SPEC-122 · Git Porcelain Status Parser */
export function parseGitPorcelainStatus(stdout: string): {
  staged: string[];
  modified: string[];
  untracked: string[];
} {
  const staged: string[] = [];
  const modified: string[] = [];
  const untracked: string[] = [];
  for (const line of stdout.split(/\r?\n/)) {
    if (line.length < 4) continue;
    const x = line[0];
    const y = line[1];
    const file = line.slice(3).trim();
    if (x === '?' && y === '?') untracked.push(file);
    else {
      if (x !== ' ') staged.push(file);
      if (y !== ' ') modified.push(file);
    }
  }
  return { staged, modified, untracked };
}

/* SPEC-123 · Trigram Inverted Index */
export class TrigramIndex {
  private map = new Map<string, Set<string>>();

  addDocument(id: string, text: string): void {
    const low = text.toLowerCase();
    for (let i = 0; i <= low.length - 3; i++) {
      const tri = low.slice(i, i + 3);
      let set = this.map.get(tri);
      if (!set) {
        set = new Set<string>();
        this.map.set(tri, set);
      }
      set.add(id);
    }
  }

  search(query: string): string[] {
    const low = query.trim().toLowerCase();
    if (low.length < 3) return [];
    let result: Set<string> | null = null;
    for (let i = 0; i <= low.length - 3; i++) {
      const hits = this.map.get(low.slice(i, i + 3));
      if (!hits) return [];
      if (result === null) {
        result = new Set(hits);
      } else {
        for (const id of result) {
          if (!hits.has(id)) result.delete(id);
        }
      }
      if (result.size === 0) return [];
    }
    return result ? Array.from(result) : [];
  }
}

/* SPEC-124 · Content-Addressed Asset Dedup & Orphan Sweeper */
export function findOrphanedAssets(allAssetPaths: string[], noteContents: string[]): string[] {
  const joined = noteContents.join('\n');
  return allAssetPaths.filter((p) => !joined.includes(p));
}

/* SPEC-125 · Vault Auto-Lock Policy */
export function shouldLockVault(lastActivityMs: number, timeoutMinutes: number, nowMs = Date.now()): boolean {
  if (timeoutMinutes <= 0) return false;
  return nowMs - lastActivityMs >= timeoutMinutes * 60_000;
}

/* SPEC-126 · 30-Day Soft-Delete Trash Sweeper */
export function partitionExpiredTrash<T extends { deletedAtMs: number }>(
  items: T[],
  retentionDays = 30,
  nowMs = Date.now()
): { active: T[]; expired: T[] } {
  const cutoff = nowMs - retentionDays * 86_400_000;
  return {
    active: items.filter((i) => i.deletedAtMs > cutoff),
    expired: items.filter((i) => i.deletedAtMs <= cutoff),
  };
}

/* SPEC-131 · Multi-Vault Registry */
export interface VaultProfile {
  id: string;
  name: string;
  rootPath: string;
  lastOpenedAt: number;
}

export function upsertVaultProfile(list: VaultProfile[], next: VaultProfile): VaultProfile[] {
  return [next, ...list.filter((v) => v.rootPath !== next.rootPath)].slice(0, 12);
}

/* SPEC-133 · Selective Sync Policy Filter */
export function classifySyncFile(filePath: string, sizeBytes: number, maxSyncBytes = 10 * 1024 * 1024): 'sync' | 'local-only' {
  if (filePath.endsWith('.md') || filePath.endsWith('.json')) return 'sync';
  return sizeBytes <= maxSyncBytes ? 'sync' : 'local-only';
}

/* SPEC-134 · Incremental Delta Indexer */
export function diffChangedNoteIds(
  prevHashes: Record<string, string>,
  nextHashes: Record<string, string>
): { changed: string[]; removed: string[] } {
  const changed: string[] = [];
  const removed: string[] = [];
  for (const [id, h] of Object.entries(nextHashes)) {
    if (prevHashes[id] !== h) changed.push(id);
  }
  for (const id of Object.keys(prevHashes)) {
    if (!(id in nextHashes)) removed.push(id);
  }
  return { changed, removed };
}

/* SPEC-136 · Vault Storage Telemetry */
export function summarizeVaultStorage(files: Array<{ ext: string; bytes: number }>) {
  let markdownBytes = 0;
  let mediaBytes = 0;
  let audioBytes = 0;
  for (const f of files) {
    const e = f.ext.toLowerCase();
    if (e === '.md') markdownBytes += f.bytes;
    else if (['.wav', '.webm', '.mp3', '.m4a'].includes(e)) audioBytes += f.bytes;
    else mediaBytes += f.bytes;
  }
  return { markdownBytes, mediaBytes, audioBytes, totalBytes: markdownBytes + mediaBytes + audioBytes };
}

/* SPEC-137 · Read-Only Semester Archive Guard */
export function isFolderReadOnly(folder: string, lockedFolders: string[]): boolean {
  const f = folder.trim().toLowerCase();
  return lockedFolders.some((lf) => f === lf.trim().toLowerCase() || f.startsWith(`${lf.trim().toLowerCase()}/`));
}

/* SPEC-139 · Archive Integrity Checksum */
export function computeArchiveChecksum(payload: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/* SPEC-140 · Headless `mushin` CLI Argument Parser */
export function parseMushinCliArgs(argv: string[]): {
  command: 'add' | 'search' | 'export' | 'doctor' | 'help';
  arg: string;
} {
  const cmd = (argv[0] || 'help').toLowerCase();
  const arg = argv.slice(1).join(' ').trim();
  if (cmd === 'add' || cmd === 'search' || cmd === 'export' || cmd === 'doctor') {
    return { command: cmd, arg };
  }
  return { command: 'help', arg };
}
