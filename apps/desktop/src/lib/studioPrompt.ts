export type StudioReportKind = 'report' | 'study-guide' | 'briefing' | 'podcast';

export interface StudioReportConfig {
  label: string;
  instruction: string;
}

export const REPORT_PROMPTS: Record<StudioReportKind, StudioReportConfig> = {
  report: {
    label: 'Deep-Dive Report',
    instruction:
      'Write a comprehensive, structured technical study report based strictly on this note. Include: Executive Summary, Core Mathematical Foundations (with clean KaTeX $$...$$ equations), Key Intuition & Geometric Meaning, Common Pitfalls, and Synthesis Questions. Return clean Markdown.',
  },
  'study-guide': {
    label: 'Exam Study Guide',
    instruction:
      'Create a concise, high-density Exam Study Guide from this note. Include: Key Definitions, Must-Know Formula Sheet ($$...$$), Step-by-Step Worked Example, and 3 Self-Check Conceptual Prompts. Return clean Markdown.',
  },
  briefing: {
    label: 'Executive Briefing',
    instruction:
      'Create a crisp 1-page Executive Briefing synthesizing this note: Core Thesis, 5 Key Takeaways (bulleted), Critical Formula(s), and Practical Applications. Return clean Markdown.',
  },
  podcast: {
    label: 'Audio Overview Script',
    instruction:
      'Write an engaging 3-minute 2-host conversational STEM Audio Overview podcast script (**Alex** and **Sam**) reviewing these notes for a student walking to class. Break down the intuition, verbalize the key formulas clearly, highlight one tricky exam pitfall, and end with a 1-sentence memorable takeaway. Return clean Markdown.',
  },
};

export const STUDIO_FOCUS_PRESETS: Array<{ label: string; prompt: string }> = [
  {
    label: 'Intuition & visuals',
    prompt: 'Emphasize geometric intuition, mental models, and plain-English explanations over dense formalism.',
  },
  {
    label: 'Exam edge cases',
    prompt: 'Focus on tricky exam edge cases, common mistakes, and boundary conditions where assumptions fail.',
  },
  {
    label: 'Worked proofs',
    prompt: 'Include step-by-step worked derivations and explicit algebraic justifications for every key equation.',
  },
];

export function normalizeCustomPrompt(customPrompt?: string): string | undefined {
  if (!customPrompt) return undefined;
  const cleaned = customPrompt.trim().replace(/\s+/g, ' ');
  return cleaned ? cleaned.slice(0, 600) : undefined;
}

export function combineNotesForStudio(
  notes: Array<{ title: string; folder: string; content: string }>,
  scopeLabel?: string
): { title: string; folder: string; content: string; sourceCount: number } {
  if (notes.length <= 1) {
    const single = notes[0] || { title: 'Untitled', folder: 'Inbox', content: '' };
    return {
      title: single.title,
      folder: single.folder,
      content: single.content,
      sourceCount: notes.length,
    };
  }
  const title = scopeLabel || `${notes[0].folder} (${notes.length} notes)`;
  const folder = notes[0].folder;
  const perNoteBudget = Math.max(1200, Math.floor(11000 / notes.length));
  const combined = notes
    .map((n, idx) => `### Source ${idx + 1}: ${n.title} (${n.folder})\n\n${n.content.slice(0, perNoteBudget)}`)
    .join('\n\n---\n\n');
  return { title, folder, content: combined, sourceCount: notes.length };
}

export function buildStudioReportPrompt(kind: StudioReportKind, customPrompt?: string): string {
  const base = REPORT_PROMPTS[kind].instruction;
  const focus = normalizeCustomPrompt(customPrompt);
  if (!focus) return base;
  return `${base}\n\nUser Custom Focus & Specific Instructions (prioritize these):\n${focus}`;
}

export function buildFallbackReportMarkdown(
  note: { title: string; folder: string; content: string },
  kind: StudioReportKind,
  customPrompt?: string
): string {
  const cfg = REPORT_PROMPTS[kind];
  const focus = normalizeCustomPrompt(customPrompt);
  const headings = note.content
    .split('\n')
    .filter((l) => /^#{1,3}\s+/.test(l.trim()))
    .map((l) => `- ${l.replace(/^#{1,3}\s+/, '').trim()}`)
    .join('\n');
  const eqs = (note.content.match(/\$\$[\s\S]+?\$\$/g) || []).join('\n\n');

  return [
    `# ${cfg.label} — ${note.title}`,
    '',
    `*Generated locally in background from ${note.folder} / ${note.title}*`,
    ...(focus ? ['', `> **Custom Focus:** ${focus}`] : []),
    '',
    '## Key Structure',
    '',
    headings || '- Core concepts from note',
    ...(eqs ? ['', '## Formula Sheet', '', eqs] : []),
    '',
    '## Synthesis Prompts',
    '',
    ...(focus ? [`- Address your custom focus directly: *${focus}*`] : []),
    '- Derive the primary result from first principles without looking at the note.',
    '- Identify one boundary condition where the underlying assumptions break down.',
  ].join('\n');
}
