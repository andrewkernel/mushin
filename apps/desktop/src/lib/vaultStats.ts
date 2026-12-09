import type { NoteItem } from '../data/sampleVault';

export interface VaultStatsSummary {
  noteCount: number;
  folderCount: number;
  wordCount: number;
  equationCount: number;
  artifactCount: number;
  readingMinutes: number;
}

export function computeVaultStats(notes: Array<Pick<NoteItem, 'folder' | 'content'>>): VaultStatsSummary {
  const folders = new Set<string>();
  let wordCount = 0;
  let equationCount = 0;
  let artifactCount = 0;

  for (const n of notes) {
    folders.add(n.folder);
    const words = n.content.trim().split(/\s+/).filter(Boolean);
    wordCount += words.length;
    equationCount += (n.content.match(/\$\$[\s\S]+?\$\$/g) || []).length;
    equationCount += (n.content.match(/(?<!\$)\$(?!\$)[^$\n]+\$(?!\$)/g) || []).length;
    artifactCount += (n.content.match(/^:::artifact\s+/gm) || []).length;
  }

  return {
    noteCount: notes.length,
    folderCount: folders.size,
    wordCount,
    equationCount,
    artifactCount,
    readingMinutes: Math.max(1, Math.round(wordCount / 220)),
  };
}
