export interface CitationInput {
  author: string;
  title: string;
  year: string;
  venue?: string;
  identifier?: string; // DOI or arXiv ID
}

export function buildCitationKey(input: CitationInput): string {
  const lastAuthor = input.author
    .split(',')[0]
    .trim()
    .split(/\s+/)
    .pop()
    ?.toLowerCase()
    .replace(/[^a-z]/g, '') || 'ref';
  const year = input.year.replace(/[^0-9]/g, '').slice(0, 4) || '2026';
  const word =
    input.title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .split(/\s+/)
      .find((w) => w.length > 3) || 'paper';
  return `${lastAuthor}${year}${word}`;
}

export function formatBibtex(input: CitationInput): string {
  const key = buildCitationKey(input);
  const id = input.identifier?.trim() || '';
  const isArxiv = /^(\d{4}\.\d{4,5}|arxiv:)/i.test(id);
  const lines = [
    `@article{${key},`,
    `  author  = {${input.author.trim()}},`,
    `  title   = {${input.title.trim()}},`,
    `  year    = {${input.year.trim()}},`,
    ...(input.venue?.trim() ? [`  journal = {${input.venue.trim()}},`] : []),
    ...(id
      ? [
          isArxiv
            ? `  eprint  = {${id.replace(/^arxiv:/i, '')}},`
            : `  doi     = {${id}},`,
        ]
      : []),
    `}`,
  ];
  return lines.join('\n');
}

export function formatInlineCitation(input: CitationInput): string {
  const venue = input.venue?.trim() ? ` *${input.venue.trim()}*.` : '';
  const id = input.identifier?.trim() ? ` \`${input.identifier.trim()}\`` : '';
  return `${input.author.trim()} (${input.year.trim()}). **${input.title.trim()}**.${venue}${id}`;
}

export interface ExtractedVaultCitation {
  key: string;
  kind: 'arxiv' | 'doi' | 'citekey';
  identifier: string;
  citedInNotes: string[];
}

/**
 * Scans all notes in a vault for arXiv IDs (arXiv:2301.07041), DOIs (10.1038/...),
 * and Pandoc-style citation keys ([@einstein1905]) and deduplicates them.
 */
export function extractVaultCitations(
  notes: Array<{ title: string; content: string }>
): ExtractedVaultCitation[] {
  const map = new Map<string, ExtractedVaultCitation>();

  const register = (kind: ExtractedVaultCitation['kind'], identifier: string, noteTitle: string) => {
    const cleanId = identifier.replace(/[.,;)\]]+$/, '').trim();
    if (!cleanId) return;
    const normKey = `${kind}:${cleanId.toLowerCase()}`;
    const existing = map.get(normKey);
    if (existing) {
      if (!existing.citedInNotes.includes(noteTitle)) {
        existing.citedInNotes.push(noteTitle);
      }
      return;
    }
    const bibKey =
      kind === 'citekey'
        ? cleanId
        : kind === 'arxiv'
          ? `arxiv${cleanId.replace(/[^0-9a-z]/gi, '')}`
          : `doi_${cleanId.replace(/[^0-9a-z]/gi, '_').slice(0, 24)}`;
    map.set(normKey, {
      key: bibKey,
      kind,
      identifier: cleanId,
      citedInNotes: [noteTitle],
    });
  };

  for (const note of notes) {
    const text = note.content || '';
    for (const m of text.matchAll(/\barXiv:\s*(\d{4}\.\d{4,5}(?:v\d+)?)/gi)) {
      register('arxiv', m[1], note.title);
    }
    for (const m of text.matchAll(/\b(10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+)/g)) {
      register('doi', m[1], note.title);
    }
    for (const m of text.matchAll(/\[@([A-Za-z0-9_:-]{2,48})\]/g)) {
      register('citekey', m[1], note.title);
    }
  }

  return Array.from(map.values());
}

export function exportVaultBibtex(citations: ExtractedVaultCitation[]): string {
  if (citations.length === 0) {
    return '% No arXiv IDs, DOIs, or [@citekey] references found in vault.\n';
  }
  return (
    citations
      .map((c) => {
        const noteList = c.citedInNotes.join(', ');
        if (c.kind === 'arxiv') {
          return `@misc{${c.key},\n  eprint        = {${c.identifier}},\n  archivePrefix = {arXiv},\n  note          = {Cited in: ${noteList}}\n}`;
        }
        if (c.kind === 'doi') {
          return `@article{${c.key},\n  doi  = {${c.identifier}},\n  note = {Cited in: ${noteList}}\n}`;
        }
        return `@misc{${c.key},\n  note = {Cited in: ${noteList}}\n}`;
      })
      .join('\n\n') + '\n'
  );
}
