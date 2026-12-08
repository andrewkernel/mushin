export interface NoteSnapshot {
  id: string;
  noteId: string;
  timestamp: number;
  label: string;
  content: string;
  wordCount: number;
}

const HISTORY_KEY = 'mushin.versionHistory.v1';
const MAX_SNAPSHOTS_PER_NOTE = 25;

function readAll(): Record<string, NoteSnapshot[]> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, NoteSnapshot[]>;
  } catch {
    return {};
  }
}

function writeAll(map: Record<string, NoteSnapshot[]>) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function listSnapshots(noteId: string): NoteSnapshot[] {
  const all = readAll();
  return all[noteId] || [];
}

export function saveSnapshot(
  noteId: string,
  content: string,
  label = 'Auto-snapshot'
): { saved: boolean; snapshot: NoteSnapshot | null; list: NoteSnapshot[] } {
  const all = readAll();
  const existing = all[noteId] || [];

  // Deduplicate if identical to latest snapshot
  if (existing.length > 0 && existing[0].content === content) {
    return { saved: false, snapshot: null, list: existing };
  }

  const wordCount = content.trim().split(/\s+/).filter(Boolean).length;
  const snapshot: NoteSnapshot = {
    id: `snap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    noteId,
    timestamp: Date.now(),
    label,
    content,
    wordCount,
  };

  const next = [snapshot, ...existing].slice(0, MAX_SNAPSHOTS_PER_NOTE);
  all[noteId] = next;
  writeAll(all);
  return { saved: true, snapshot, list: next };
}

export function deleteSnapshot(noteId: string, snapshotId: string): NoteSnapshot[] {
  const all = readAll();
  const next = (all[noteId] || []).filter((s) => s.id !== snapshotId);
  all[noteId] = next;
  writeAll(all);
  return next;
}

export function computeLineDelta(prevContent: string, nextContent: string): { added: number; removed: number } {
  const prevLines = new Set(prevContent.split('\n').map((l) => l.trim()).filter(Boolean));
  const nextLines = new Set(nextContent.split('\n').map((l) => l.trim()).filter(Boolean));
  let added = 0;
  let removed = 0;
  nextLines.forEach((l) => {
    if (!prevLines.has(l)) added++;
  });
  prevLines.forEach((l) => {
    if (!nextLines.has(l)) removed++;
  });
  return { added, removed };
}
