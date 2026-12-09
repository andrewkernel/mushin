import type { NoteItem } from '../data/sampleVault';

export interface BacklinkOccurrence {
  noteId: string;
  noteTitle: string;
  folder: string;
  snippet: string;
  linked: boolean;
}

export interface ContextualBacklinksResult {
  linked: BacklinkOccurrence[];
  unlinked: BacklinkOccurrence[];
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function clipSnippet(line: string, maxLen = 140): string {
  const clean = line.replace(/^#+\s*/, '').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
}

/**
 * Finds both Linked Mentions (`[[Title]]`) and Unlinked Mentions (plain prose
 * occurrences of `Title`) across the vault with surrounding line context.
 */
export function findContextualBacklinks(
  targetNote: NoteItem,
  allNotes: NoteItem[]
): ContextualBacklinksResult {
  const title = targetNote.title.trim();
  if (title.length < 3) return { linked: [], unlinked: [] };

  const escaped = escapeRegExp(title);
  const linkedRx = new RegExp(`\\[\\[${escaped}(?:\\|[^\\]]+)?\\]\\]`, 'i');
  const unlinkedRx = new RegExp(`(?<!\\[\\[)\\b${escaped}\\b(?!\\]\\])`, 'i');

  const linked: BacklinkOccurrence[] = [];
  const unlinked: BacklinkOccurrence[] = [];

  for (const n of allNotes) {
    if (n.id === targetNote.id) continue;
    const lines = n.content.split('\n');
    let foundLinked = false;
    let foundUnlinked = false;

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (!foundLinked && linkedRx.test(trimmed)) {
        linked.push({
          noteId: n.id,
          noteTitle: n.title,
          folder: n.folder,
          snippet: clipSnippet(trimmed),
          linked: true,
        });
        foundLinked = true;
      } else if (!foundUnlinked && !linkedRx.test(trimmed) && unlinkedRx.test(trimmed)) {
        unlinked.push({
          noteId: n.id,
          noteTitle: n.title,
          folder: n.folder,
          snippet: clipSnippet(trimmed),
          linked: false,
        });
        foundUnlinked = true;
      }
      if (foundLinked && foundUnlinked) break;
    }
  }

  return { linked, unlinked };
}

/**
 * Converts the first unlinked plain-text occurrence of `targetTitle` in `content`
 * into a formal `[[targetTitle]]` wikilink.
 */
export function linkFirstUnlinkedMention(content: string, targetTitle: string): string {
  const escaped = escapeRegExp(targetTitle.trim());
  if (!escaped) return content;
  const rx = new RegExp(`(?<!\\[\\[)\\b(${escaped})\\b(?!\\]\\])`, 'i');
  return content.replace(rx, `[[${targetTitle.trim()}]]`);
}
