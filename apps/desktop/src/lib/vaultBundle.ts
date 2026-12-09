import type { NoteItem } from '../data/sampleVault';

export interface MushinVaultBundle {
  schemaVersion: 1;
  exportedAt: string;
  vaultName: string;
  customFolders: string[];
  notes: Array<Pick<NoteItem, 'id' | 'title' | 'folder' | 'content' | 'updatedAt' | 'backlinks'>>;
}

export function serializeVaultBundle(
  vaultName: string,
  customFolders: string[],
  notes: NoteItem[]
): string {
  const bundle: MushinVaultBundle = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    vaultName,
    customFolders,
    notes: notes.map((n) => ({
      id: n.id,
      title: n.title,
      folder: n.folder,
      content: n.content,
      updatedAt: n.updatedAt,
      backlinks: n.backlinks || [],
    })),
  };
  return JSON.stringify(bundle, null, 2);
}

export function parseVaultBundle(
  rawJson: string
): { bundle: MushinVaultBundle | null; error?: string } {
  try {
    const parsed = JSON.parse(rawJson) as Partial<MushinVaultBundle>;
    if (parsed.schemaVersion !== 1 || !Array.isArray(parsed.notes) || parsed.notes.length === 0) {
      return { bundle: null, error: 'Invalid Mushin vault backup bundle (missing schemaVersion or notes).' };
    }
    const validNotes = parsed.notes
      .filter((n) => n && typeof n.title === 'string' && typeof n.content === 'string')
      .map((n, idx) => ({
        id: typeof n.id === 'string' && n.id ? n.id : `restored-${Date.now()}-${idx}`,
        title: n.title.trim() || `Restored Note ${idx + 1}`,
        folder: typeof n.folder === 'string' && n.folder.trim() ? n.folder.trim() : 'Inbox',
        content: n.content,
        updatedAt: typeof n.updatedAt === 'string' ? n.updatedAt : 'Restored',
        backlinks: Array.isArray(n.backlinks) ? n.backlinks.map(String) : [],
      }));
    if (validNotes.length === 0) {
      return { bundle: null, error: 'Backup contains no valid notes.' };
    }
    return {
      bundle: {
        schemaVersion: 1,
        exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
        vaultName: typeof parsed.vaultName === 'string' && parsed.vaultName.trim() ? parsed.vaultName.trim() : 'Restored Vault',
        customFolders: Array.isArray(parsed.customFolders) ? parsed.customFolders.map(String) : [],
        notes: validNotes,
      },
    };
  } catch {
    return { bundle: null, error: 'Could not parse JSON backup file.' };
  }
}
