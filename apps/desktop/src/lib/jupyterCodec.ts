/**
 * SPEC-142 · Bidirectional Jupyter Notebook (.ipynb nbformat v4) Codec.
 * Converts Mushin Markdown + fenced Python/code blocks <-> valid .ipynb JSON.
 */

export interface JupyterCell {
  cell_type: 'markdown' | 'code';
  metadata: Record<string, unknown>;
  source: string[];
  execution_count?: null;
  outputs?: unknown[];
}

export interface JupyterNotebook {
  nbformat: 4;
  nbformat_minor: 5;
  metadata: {
    kernelspec: { display_name: string; language: string; name: string };
    language_info: { name: string };
  };
  cells: JupyterCell[];
}

function toSourceLines(text: string): string[] {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  return lines.map((line, i) => (i < lines.length - 1 ? `${line}\n` : line));
}

export function markdownToIpynb(title: string, markdown: string): JupyterNotebook {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const cells: JupyterCell[] = [];
  let mdBuf: string[] = [];

  const flushMd = () => {
    const joined = mdBuf.join('\n').trim();
    if (joined) {
      cells.push({
        cell_type: 'markdown',
        metadata: {},
        source: toSourceLines(joined),
      });
    }
    mdBuf = [];
  };

  let i = 0;
  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim().toLowerCase();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing fence
      if (!lang || lang === 'python' || lang === 'py') {
        flushMd();
        cells.push({
          cell_type: 'code',
          execution_count: null,
          metadata: {},
          outputs: [],
          source: toSourceLines(codeLines.join('\n')),
        });
      } else {
        mdBuf.push(`\`\`\`${lang}`, ...codeLines, '```');
      }
      continue;
    }
    mdBuf.push(lines[i]);
    i++;
  }
  flushMd();

  if (cells.length === 0) {
    cells.push({ cell_type: 'markdown', metadata: {}, source: [`# ${title}`] });
  }

  return {
    nbformat: 4,
    nbformat_minor: 5,
    metadata: {
      kernelspec: { display_name: 'Python 3', language: 'python', name: 'python3' },
      language_info: { name: 'python' },
    },
    cells,
  };
}

export function ipynbToMarkdown(rawJson: string): { markdown: string; cellCount: number } | null {
  try {
    const parsed = JSON.parse(rawJson) as { cells?: Array<{ cell_type?: string; source?: string | string[] }> };
    if (!parsed || !Array.isArray(parsed.cells)) return null;
    const chunks: string[] = [];
    for (const cell of parsed.cells) {
      const src = Array.isArray(cell.source) ? cell.source.join('') : String(cell.source || '');
      const trimmed = src.trim();
      if (!trimmed) continue;
      if (cell.cell_type === 'code') {
        chunks.push(`\`\`\`python\n${trimmed}\n\`\`\``);
      } else {
        chunks.push(trimmed);
      }
    }
    return { markdown: chunks.join('\n\n') + '\n', cellCount: parsed.cells.length };
  } catch {
    return null;
  }
}
