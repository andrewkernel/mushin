import type { NoteItem } from '../data/sampleVault';

export interface ExtractedEquationGroup {
  noteTitle: string;
  folder: string;
  equations: string[];
}

export function extractEquationsFromNotes(
  notes: Array<Pick<NoteItem, 'title' | 'folder' | 'content'>>
): ExtractedEquationGroup[] {
  const groups: ExtractedEquationGroup[] = [];
  for (const note of notes) {
    const seen = new Set<string>();
    const eqs: string[] = [];
    const blockMatches = note.content.matchAll(/\$\$([\s\S]+?)\$\$/g);
    for (const m of blockMatches) {
      const cleaned = m[1].trim();
      if (cleaned && !seen.has(cleaned)) {
        seen.add(cleaned);
        eqs.push(cleaned);
      }
    }
    if (eqs.length > 0) {
      groups.push({ noteTitle: note.title, folder: note.folder, equations: eqs });
    }
  }
  return groups;
}

export function buildFormulaSheetMarkdown(
  title: string,
  notes: Array<Pick<NoteItem, 'title' | 'folder' | 'content'>>
): string {
  const groups = extractEquationsFromNotes(notes);
  const totalEqs = groups.reduce((acc, g) => acc + g.equations.length, 0);

  if (groups.length === 0) {
    return `# ${title}\n\n*No display equations (\`$$...$$\`) found in the selected notes yet.*`;
  }

  const sections = groups.map((g) => {
    const eqBlocks = g.equations.map((eq) => `$$\n${eq}\n$$`).join('\n\n');
    return `## ${g.noteTitle} (${g.folder})\n\n${eqBlocks}`;
  });

  return [
    `# ${title}`,
    '',
    `*Compiled ${totalEqs} display equation${totalEqs === 1 ? '' : 's'} across ${groups.length} note${groups.length === 1 ? '' : 's'} — press \`⌘P\` to export as a print-ready PDF cheat sheet.*`,
    '',
    ...sections,
  ].join('\n\n');
}
