/**
 * Crash-Safe Write-Ahead Draft Journal for Mushin.
 * Records uncommitted note edits synchronously before asynchronous disk writes
 * and clears them once the filesystem confirms persistence.
 */

export interface DraftSnapshot {
  noteId: string;
  title: string;
  content: string;
  savedAt: number;
}

const STORAGE_KEY = 'mushin:draft-journal:v1';
const MAX_ENTRIES = 20;

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function getStorage(custom?: StorageLike): StorageLike | null {
  if (custom) return custom;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore restricted storage environments
  }
  return null;
}

export function loadDraftJournal(storage?: StorageLike): Record<string, DraftSnapshot> {
  const store = getStorage(storage);
  if (!store) return {};
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Record<string, DraftSnapshot>;
  } catch {
    return {};
  }
}

function saveDraftJournal(
  journal: Record<string, DraftSnapshot>,
  storage?: StorageLike
): void {
  const store = getStorage(storage);
  if (!store) return;
  try {
    const entries = Object.values(journal)
      .sort((a, b) => b.savedAt - a.savedAt)
      .slice(0, MAX_ENTRIES);
    const bounded: Record<string, DraftSnapshot> = {};
    for (const item of entries) {
      bounded[item.noteId] = item;
    }
    store.setItem(STORAGE_KEY, JSON.stringify(bounded));
  } catch {
    // Quota exceeded or storage disabled — fail silently without interrupting typing
  }
}

export function recordDraftSnapshot(
  noteId: string,
  title: string,
  content: string,
  storage?: StorageLike,
  now = Date.now()
): void {
  if (!noteId || !content.trim()) return;
  const journal = loadDraftJournal(storage);
  journal[noteId] = {
    noteId,
    title: title || 'Untitled Note',
    content,
    savedAt: now,
  };
  saveDraftJournal(journal, storage);
}

export function clearDraftSnapshot(noteId: string, storage?: StorageLike): void {
  if (!noteId) return;
  const journal = loadDraftJournal(storage);
  if (!(noteId in journal)) return;
  delete journal[noteId];
  saveDraftJournal(journal, storage);
}

export function findRecoverableDraft(
  noteId: string,
  currentContent: string,
  storage?: StorageLike
): DraftSnapshot | null {
  if (!noteId) return null;
  const journal = loadDraftJournal(storage);
  const draft = journal[noteId];
  if (!draft) return null;
  if (draft.content.trim() === currentContent.trim()) {
    clearDraftSnapshot(noteId, storage);
    return null;
  }
  return draft;
}

export function formatDraftAge(savedAt: number, now = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((now - savedAt) / 1000));
  if (diffSec < 45) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}
