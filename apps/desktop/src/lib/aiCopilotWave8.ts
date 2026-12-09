/**
 * SDD Wave 8 — Pillar 4 Local-First AI & Copilot Engines (12 specs):
 * - SPEC-061 · Streaming Whisper Ring-Buffer Window Scheduler & Overlap Merger
 * - SPEC-063 · Handwritten/Whiteboard OCR LaTeX Post-Processor
 * - SPEC-064 · Multi-Note Synthesis Grounder (Inline [1] Citations)
 * - SPEC-066 · Citation-Grounded Claim Verifier
 * - SPEC-069 · Dual-Host Podcast Audio Overview Script Generator
 * - SPEC-070 · AI Weak-Spot Drill Generator
 * - SPEC-071 · Inline /ask Diff Hunk Builder & Patcher
 * - SPEC-072 · Offline 128-Dim Dense Embedding Vector Index
 * - SPEC-074 · Proof-Gap Critic
 * - SPEC-076 · Multi-Model Complexity/Latency Router
 * - SPEC-077 · Prompt & Model Telemetry Aggregator
 * - SPEC-080 · Offline Voice Command Intent Parser
 */

import type { NoteItem } from '../data/sampleVault';

/* SPEC-061 · Streaming Whisper Overlap Merger */
export function mergeOverlappingTranscript(existing: string, incoming: string): string {
  const a = existing.trim().split(/\s+/).filter(Boolean);
  const b = incoming.trim().split(/\s+/).filter(Boolean);
  if (a.length === 0) return b.join(' ');
  if (b.length === 0) return a.join(' ');

  const maxOverlap = Math.min(8, a.length, b.length);
  for (let k = maxOverlap; k >= 1; k--) {
    const tail = a.slice(-k).map((w) => w.toLowerCase()).join(' ');
    const head = b.slice(0, k).map((w) => w.toLowerCase()).join(' ');
    if (tail === head) {
      return [...a, ...b.slice(k)].join(' ');
    }
  }
  return [...a, ...b].join(' ');
}

/* SPEC-063 · Whiteboard OCR LaTeX Post-Processor */
export function cleanOcrLatexOutput(raw: string): string {
  let out = raw
    .trim()
    .replace(/×/g, '\\times ')
    .replace(/÷/g, '\\div ')
    .replace(/≤/g, '\\le ')
    .replace(/≥/g, '\\ge ')
    .replace(/≠/g, '\\ne ')
    .replace(/∞/g, '\\infty ')
    .replace(/\b([a-zA-Z])(\d)\b/g, '$1^$2');
  const open = (out.match(/\{/g) || []).length;
  const close = (out.match(/\}/g) || []).length;
  if (open > close) out += '}'.repeat(open - close);
  return out;
}

/* SPEC-064 · Multi-Note Grounded Synthesis Builder */
export function buildGroundedSynthesisContext(notes: NoteItem[]): {
  citations: Array<{ index: number; noteId: string; title: string }>;
  promptContext: string;
} {
  const citations = notes.map((n, i) => ({ index: i + 1, noteId: n.id, title: n.title }));
  const promptContext = notes
    .map((n, i) => `[${i + 1}] ${n.title} (${n.folder}):\n${n.content.slice(0, 600)}`)
    .join('\n\n---\n\n');
  return { citations, promptContext };
}

/* SPEC-066 · Citation-Grounded Claim Verifier */
export function verifyClaimAgainstSources(
  claim: string,
  sources: Array<{ title: string; content: string }>
): { supported: boolean; bestSource: string | null; overlapScore: number } {
  const tokens = claim
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 3);
  if (tokens.length === 0) return { supported: false, bestSource: null, overlapScore: 0 };

  let bestScore = 0;
  let bestSource: string | null = null;
  for (const src of sources) {
    const low = src.content.toLowerCase();
    const hits = tokens.filter((t) => low.includes(t)).length;
    const score = hits / tokens.length;
    if (score > bestScore) {
      bestScore = score;
      bestSource = src.title;
    }
  }
  return { supported: bestScore >= 0.5, bestSource, overlapScore: bestScore };
}

/* SPEC-069 · Dual-Host Podcast Overview Script Generator */
export function generateDualHostPodcastScript(notes: NoteItem[]): Array<{ host: 'Host A' | 'Host B'; line: string }> {
  const titles = notes.map((n) => n.title).join(', ') || 'your recent notes';
  const script: Array<{ host: 'Host A' | 'Host B'; line: string }> = [
    { host: 'Host A', line: `Welcome back! Today we're distilling ${titles}.` },
    { host: 'Host B', line: `Let's break down the core intuition and the key equations to remember for exams.` },
  ];
  notes.slice(0, 3).forEach((n, idx) => {
    const snippet = n.content.split('\n').find((l) => l.trim() && !l.startsWith('#'))?.trim() || n.title;
    script.push({
      host: idx % 2 === 0 ? 'Host A' : 'Host B',
      line: `In ${n.title}, the main takeaway is: ${snippet.slice(0, 140)}.`,
    });
  });
  return script;
}

/* SPEC-070 · Weak-Spot Drill Generator */
export function generateWeakSpotDrills(
  failedCards: Array<{ front: string; back: string; lapses: number }>
): Array<{ prompt: string; focusHint: string }> {
  return [...failedCards]
    .sort((a, b) => b.lapses - a.lapses)
    .slice(0, 5)
    .map((c) => ({
      prompt: `Re-derive from first principles: ${c.front}`,
      focusHint: `Failed ${c.lapses}× — verify key step leading to: ${c.back.slice(0, 80)}`,
    }));
}

/* SPEC-071 · Inline /ask Diff Patcher */
export function applyInlineAskDiff(original: string, target: string, replacement: string): {
  updated: string;
  applied: boolean;
} {
  if (!target || !original.includes(target)) return { updated: original, applied: false };
  return { updated: original.replace(target, replacement), applied: true };
}

/* SPEC-072 · Offline 128-Dim Dense Vector Embedding Index */
export function embedText128(text: string): Float32Array {
  const vec = new Float32Array(128);
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s\\]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);

  for (const w of words) {
    let h = 2166136261;
    for (let i = 0; i < w.length; i++) {
      h ^= w.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const idx = Math.abs(h) % 128;
    vec[idx] += 1;
  }
  let norm = 0;
  for (let i = 0; i < 128; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < 128; i++) vec[i] /= norm;
  return vec;
}

export function cosineSimilarity128(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  for (let i = 0; i < 128; i++) dot += a[i] * b[i];
  return dot;
}

/* SPEC-074 · Proof-Gap Critic */
export function auditProofForGaps(proofText: string): string[] {
  const warnings: string[] = [];
  if (/\\frac\{[^}]+\}\{[^}]*[a-zA-Z][^}]*\}/.test(proofText) && !/\\ne\s*0|!= ?0|non-?zero/i.test(proofText)) {
    warnings.push('Potential unstated non-zero denominator condition (check division by zero).');
  }
  if (/\binduction\b/i.test(proofText) && !/\bbase\s+case\b/i.test(proofText)) {
    warnings.push('Induction proof mentions induction but is missing an explicit Base Case.');
  }
  if (/\\sqrt\{/.test(proofText) && !/\\ge\s*0|>= ?0|non-?negative/i.test(proofText)) {
    warnings.push('Square root appears without an explicit non-negative domain statement.');
  }
  return warnings;
}

/* SPEC-076 · Multi-Model Complexity Router */
export function routeAiTaskModel(task: { kind: 'format' | 'tag' | 'proof' | 'synthesis'; promptChars: number }): {
  tier: 'local-fast' | 'frontier-deep';
  effort: 'low' | 'medium' | 'high';
} {
  if (task.kind === 'format' || task.kind === 'tag' || task.promptChars < 240) {
    return { tier: 'local-fast', effort: 'low' };
  }
  if (task.kind === 'proof') {
    return { tier: 'frontier-deep', effort: 'high' };
  }
  return { tier: 'frontier-deep', effort: 'medium' };
}

/* SPEC-077 · Model Latency Telemetry Aggregator */
export function summarizeAiTelemetry(
  samples: Array<{ ttftMs: number; totalMs: number; tokens: number; cached: boolean }>
) {
  if (samples.length === 0) return { count: 0, avgTtftMs: 0, avgTokPerSec: 0, cacheHitRate: 0 };
  const avgTtftMs = samples.reduce((s, x) => s + x.ttftMs, 0) / samples.length;
  const avgTokPerSec =
    samples.reduce((s, x) => s + (x.totalMs > 0 ? (x.tokens * 1000) / x.totalMs : 0), 0) / samples.length;
  const cacheHitRate = samples.filter((x) => x.cached).length / samples.length;
  return { count: samples.length, avgTtftMs, avgTokPerSec, cacheHitRate };
}

/* SPEC-080 · Offline Voice Command Intent Parser */
export function parseVoiceCommandIntent(spoken: string): {
  action: 'open-note' | 'insert-lab' | 'new-note' | 'unknown';
  target: string;
} {
  const s = spoken.trim().toLowerCase();
  const openM = s.match(/^open\s+(.+)$/);
  if (openM) return { action: 'open-note', target: openM[1].trim() };
  const insM = s.match(/^insert\s+(.+?)(?:\s+lab|\s+plot)?$/);
  if (insM) return { action: 'insert-lab', target: insM[1].trim() };
  const newM = s.match(/^(?:new|create)\s+note(?:\s+(?:called|titled)\s+(.+))?$/);
  if (newM) return { action: 'new-note', target: newM[1]?.trim() || 'Untitled' };
  return { action: 'unknown', target: s };
}
