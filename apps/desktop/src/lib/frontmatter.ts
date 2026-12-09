/**
 * SPEC-017 · Structured YAML Frontmatter Parser & Serializer.
 */

export interface NoteFrontmatter {
  course?: string;
  exam_date?: string;
  status?: 'draft' | 'review' | 'mastered';
  difficulty?: 'easy' | 'medium' | 'hard';
  tags?: string[];
  extra: Record<string, string>;
}

export function parseFrontmatter(markdown: string): {
  frontmatter: NoteFrontmatter | null;
  body: string;
} {
  const norm = markdown.replace(/\r\n/g, '\n');
  if (!norm.startsWith('---\n')) return { frontmatter: null, body: markdown };
  const end = norm.indexOf('\n---\n', 4);
  if (end === -1) return { frontmatter: null, body: markdown };

  const rawBlock = norm.slice(4, end);
  const body = norm.slice(end + 5);
  const fm: NoteFrontmatter = { extra: {} };

  for (const line of rawBlock.split('\n')) {
    const m = line.match(/^([a-zA-Z0-9_-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1].trim();
    const val = m[2].trim();
    if (key === 'course') fm.course = val;
    else if (key === 'exam_date') fm.exam_date = val;
    else if (key === 'status' && (val === 'draft' || val === 'review' || val === 'mastered')) {
      fm.status = val;
    } else if (key === 'difficulty' && (val === 'easy' || val === 'medium' || val === 'hard')) {
      fm.difficulty = val;
    } else if (key === 'tags') {
      fm.tags = val
        .replace(/^\[|\]$/g, '')
        .split(',')
        .map((t) => t.trim().replace(/^#/, ''))
        .filter(Boolean);
    } else {
      fm.extra[key] = val;
    }
  }
  return { frontmatter: fm, body };
}

export function serializeFrontmatter(fm: NoteFrontmatter, body: string): string {
  const lines: string[] = ['---'];
  if (fm.course) lines.push(`course: ${fm.course}`);
  if (fm.exam_date) lines.push(`exam_date: ${fm.exam_date}`);
  if (fm.status) lines.push(`status: ${fm.status}`);
  if (fm.difficulty) lines.push(`difficulty: ${fm.difficulty}`);
  if (fm.tags && fm.tags.length > 0) lines.push(`tags: [${fm.tags.join(', ')}]`);
  for (const [k, v] of Object.entries(fm.extra)) {
    lines.push(`${k}: ${v}`);
  }
  lines.push('---', '');
  return lines.join('\n') + body.replace(/^\n+/, '');
}
