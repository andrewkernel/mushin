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
