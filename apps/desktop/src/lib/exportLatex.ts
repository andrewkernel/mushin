import type { NoteItem } from '../data/sampleVault';
import type { Flashcard } from './spacedRepetition';

function escapeLatexProse(text: string): string {
  // Preserve inline $...$ segments untouched while escaping prose special chars
  const parts = text.split(/(\$[^$\n]+\$)/g);
  return parts
    .map((part) => {
      if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
        return part;
      }
      return part
        .replace(/\\/g, '\\textbackslash{}')
        .replace(/([&%#_{}])/g, '\\$1')
        .replace(/\*\*([^*]+)\*\*/g, '\\textbf{$1}')
        .replace(/\*([^*]+)\*/g, '\\textit{$1}')
        .replace(/`([^`]+)`/g, '\\texttt{$1}');
    })
    .join('');
}

export function buildLatexDocument(note: Pick<NoteItem, 'title' | 'folder' | 'content'>): string {
  const lines = note.content.split('\n');
  const body: string[] = [];
  let inMath = false;
  let inCode = false;
  let inList = false;

  const closeList = () => {
    if (inList) {
      body.push('\\end{itemize}');
      inList = false;
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (trimmed.startsWith('```')) {
      closeList();
      if (!inCode) {
        body.push('\\begin{verbatim}');
        inCode = true;
      } else {
        body.push('\\end{verbatim}');
        inCode = false;
      }
      continue;
    }

    if (inCode) {
      body.push(rawLine);
      continue;
    }

    if (trimmed === '$$') {
      closeList();
      body.push(inMath ? '\\]' : '\\[');
      inMath = !inMath;
      continue;
    }

    if (inMath) {
      body.push(rawLine);
      continue;
    }

    if (trimmed.startsWith('$$') && trimmed.endsWith('$$') && trimmed.length > 4) {
      closeList();
      body.push(`\\[\n${trimmed.slice(2, -2).trim()}\n\\]`);
      continue;
    }

    if (trimmed.startsWith(':::artifact') || trimmed.startsWith(':::compute')) {
      closeList();
      body.push(`% Interactive Mushin block omitted in static LaTeX: ${trimmed}`);
      continue;
    }

    const h1 = trimmed.match(/^#\s+(.+)/);
    if (h1) {
      closeList();
      body.push(`\\section*{${escapeLatexProse(h1[1])}}`);
      continue;
    }

    const h2 = trimmed.match(/^##\s+(.+)/);
    if (h2) {
      closeList();
      body.push(`\\subsection*{${escapeLatexProse(h2[1])}}`);
      continue;
    }

    const h3 = trimmed.match(/^###\s+(.+)/);
    if (h3) {
      closeList();
      body.push(`\\subsubsection*{${escapeLatexProse(h3[1])}}`);
      continue;
    }

    const bullet = trimmed.match(/^[-*]\s+(?:\[[ xX]\]\s+)?(.+)/);
    if (bullet) {
      if (!inList) {
        body.push('\\begin{itemize}');
        inList = true;
      }
      body.push(`  \\item ${escapeLatexProse(bullet[1])}`);
      continue;
    }

    if (!trimmed) {
      closeList();
      body.push('');
      continue;
    }

    closeList();
    if (trimmed.startsWith('>')) {
      body.push(`\\begin{quote}\n${escapeLatexProse(trimmed.replace(/^>\s*/, ''))}\n\\end{quote}`);
    } else {
      body.push(escapeLatexProse(trimmed));
    }
  }

  closeList();
  if (inCode) body.push('\\end{verbatim}');
  if (inMath) body.push('\\]');

  return [
    '\\documentclass[11pt]{article}',
    '\\usepackage[margin=1in]{geometry}',
    '\\usepackage{amsmath, amssymb, amsthm}',
    '\\usepackage{hyperref}',
    `\\title{${escapeLatexProse(note.title)}}`,
    `\\author{${escapeLatexProse(note.folder)} — Exported from Mushin}`,
    '\\date{\\today}',
    '',
    '\\begin{document}',
    '\\maketitle',
    '',
    ...body,
    '',
    '\\end{document}',
    '',
  ].join('\n');
}

export function buildAnkiTsv(cards: Flashcard[]): string {
  const clean = (s: string) => s.replace(/\t/g, ' ').replace(/\r?\n/g, '<br>').trim();
  const rows = cards.map((c) => {
    const front = clean(c.front);
    const back = clean(c.latex ? `${c.back}<br>$$${c.latex}$$` : c.back);
    const tag = `mushin::${c.sourceNote.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
    return `${front}\t${back}\t${tag}`;
  });
  return ['#separator:tab', '#html:true', '#tags column:3', ...rows].join('\n');
}
