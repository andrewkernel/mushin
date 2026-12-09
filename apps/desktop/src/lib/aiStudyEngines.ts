/**
 * Local-First AI Study & Research Workflow Engines:
 * - SPEC-065 · Socratic 4-Level Hint Ladder Builder
 * - SPEC-067 · Auto-Prerequisite Knowledge Detector
 * - SPEC-068 · Lecture Audio Equation Auto-Detector
 * - SPEC-073 · Automatic Tag & Folder Classifier
 * - SPEC-078 · AI Context-Budget Token Estimator
 * - SPEC-079 · Daily Lecture Digest Compiler
 * - SPEC-087 · Literature Review Comparison Matrix Generator
 */

import type { NoteItem } from '../data/sampleVault';
import { spokenMathToLatex } from './voiceToLatex';

/* SPEC-065 · Socratic 4-Level Hint Ladder */
export function buildSocraticHintLadder(problemStatement: string, topic: string): string[] {
  return [
    `Level 1 (Concept): Identify the core conservation law, theorem, or definition in ${topic} governing "${problemStatement.slice(0, 60)}".`,
    `Level 2 (Setup): List all known variables with SI units, write the governing equation symbolically before plugging in numbers.`,
    `Level 3 (Next Step): Isolate the target unknown algebraically and check dimensional consistency on both sides.`,
    `Level 4 (Verify): Substitute limiting cases (e.g., t→0 or m→∞) to confirm physical/mathematical sanity.`,
  ];
}

/* SPEC-067 · Auto-Prerequisite Knowledge Detector */
const STEM_PREREQ_DAG: Record<string, string[]> = {
  'singular value decomposition': ['Eigenvalues', 'Orthogonal Matrices', 'Matrix Rank'],
  'schrodinger': ['Partial Derivatives', 'Complex Numbers', 'Eigenvalues'],
  'fourier transform': ['Complex Numbers', 'Integration by Parts', 'Euler Formula'],
  'bode plot': ['Complex Numbers', 'Laplace Transform', 'Logarithms'],
  'backpropagation': ['Chain Rule', 'Partial Derivatives', 'Matrix Multiplication'],
};

export function detectMissingPrerequisites(noteContent: string, existingTitles: string[]): string[] {
  const lowerContent = noteContent.toLowerCase();
  const existingSet = new Set(existingTitles.map((t) => t.toLowerCase()));
  const missing = new Set<string>();

  for (const [topic, prereqs] of Object.entries(STEM_PREREQ_DAG)) {
    if (lowerContent.includes(topic)) {
      for (const req of prereqs) {
        if (!existingSet.has(req.toLowerCase())) missing.add(req);
      }
    }
  }
  return Array.from(missing);
}

/* SPEC-068 · Lecture Audio Equation Auto-Detector */
export function enrichTranscriptWithEquations(
  segments: Array<{ time: string; text: string }>
): Array<{ time: string; text: string; detectedLatex?: string }> {
  const mathCue = /\b(?:integral\s+from|sum\s+from|square\s+root\s+of|[a-z]\s+squared|[a-z]\s+over\s+[a-z])\b/i;
  return segments.map((seg) => {
    if (!mathCue.test(seg.text)) return seg;
    return { ...seg, detectedLatex: spokenMathToLatex(seg.text) };
  });
}

/* SPEC-073 · Automatic Tag & Folder Classifier */
export function suggestFolderAndTags(text: string): { folder: string; tags: string[] } {
  const lower = text.toLowerCase();
  const tags: string[] = [];
  let folder = 'Inbox';

  if (/\b(?:quantum|hamiltonian|lorentz|kinematics|maxwell|thermo)\b/.test(lower)) {
    folder = 'Physics';
    tags.push('physics');
  } else if (/\b(?:eigenvalue|svd|integral|gradient|laplace|theorem|proof)\b/.test(lower)) {
    folder = 'Mathematics';
    tags.push('math');
  } else if (/\b(?:algorithm|dijkstra|cache|pipeline|dfa|neural|backprop)\b/.test(lower)) {
    folder = 'Computer Science';
    tags.push('cs');
  } else if (/\b(?:molar|titration|enthalpy|acid|smiles|reaction)\b/.test(lower)) {
    folder = 'Chemistry';
    tags.push('chemistry');
  } else if (/\b(?:dna|mrna|codon|enzyme|protein|genetics)\b/.test(lower)) {
    folder = 'Biology';
    tags.push('biology');
  }
  if (/\$\$/.test(text)) tags.push('equations');
  if (/\bexam|midterm|final\b/.test(lower)) tags.push('exam');

  return { folder, tags };
}

/* SPEC-078 · AI Context-Budget Token Estimator */
export function estimateContextBudget(parts: {
  activeNote: string;
  ragChunks: string;
  selection: string;
  history: string;
  maxTokens?: number;
}) {
  const est = (s: string) => Math.ceil(s.length / 4);
  const activeTokens = est(parts.activeNote);
  const ragTokens = est(parts.ragChunks);
  const selectionTokens = est(parts.selection);
  const historyTokens = est(parts.history);
  const totalTokens = activeTokens + ragTokens + selectionTokens + historyTokens;
  const maxTokens = parts.maxTokens ?? 16000;
  return {
    activeTokens,
    ragTokens,
    selectionTokens,
    historyTokens,
    totalTokens,
    utilizationPct: Math.min(100, (totalTokens / maxTokens) * 100),
  };
}

/* SPEC-079 · Daily Lecture Digest Compiler */
export function compileDailyLectureDigest(notes: NoteItem[], dateLabel: string): string {
  const bullets = notes.slice(0, 8).map((n) => {
    const firstLine = (n.content || '').split('\n').find((l) => l.trim() && !l.startsWith('#'))?.trim() || 'Reviewed note.';
    return `- **[[${n.title}]]** (${n.folder}): ${firstLine.slice(0, 110)}`;
  });
  return [`# Daily Lecture Digest — ${dateLabel}`, '', ...bullets].join('\n') + '\n';
}

/* SPEC-087 · Literature Review Comparison Matrix Generator */
export function buildLiteratureMatrixMarkdown(
  papers: Array<{ title: string; method: string; dataset: string; metric: string; keyEquation?: string }>
): string {
  const rows = papers.map(
    (p) => `| ${p.title} | ${p.method} | ${p.dataset} | ${p.metric} | ${p.keyEquation || '—'} |`
  );
  return [
    '| Paper | Method | Dataset | Metric | Key Equation |',
    '| --- | --- | --- | --- | --- |',
    ...rows,
  ].join('\n');
}
