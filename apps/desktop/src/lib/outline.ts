export interface OutlineHeading {
  level: 1 | 2 | 3;
  text: string;
  line: number;
}

/**
 * Extracts Markdown headings (#, ##, ###) for the Document Outline,
 * skipping headings inside fenced code blocks.
 */
export function extractDocumentOutline(markdown: string): OutlineHeading[] {
  const headings: OutlineHeading[] = [];
  const lines = markdown.split('\n');
  let inFence = false;

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (/^```/.test(trimmed)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const match = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (match) {
      const level = match[1].length as 1 | 2 | 3;
      const text = match[2].replace(/[*_`~]/g, '').trim();
      if (text) {
        headings.push({ level, text, line: i + 1 });
      }
    }
  }

  return headings;
}
