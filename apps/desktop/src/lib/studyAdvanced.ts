/**
 * Advanced Active Recall & Exam Simulation Engines:
 * - SPEC-104 · Timed Mock-Exam Assembler & Rubric Scorer
 * - SPEC-107 · Parametric STEM Problem-Set Generator
 * - SPEC-110 · Bidirectional Q::A Note-to-Flashcard Sync Diff
 * - SPEC-118 · Plausible STEM Distractor Generator
 * - SPEC-119 · Mastery Decay Alert Detector
 * - SPEC-120 · Single-HTML Self-Grading Quiz Exporter
 */

import type { FsrsCardState } from './fsrs';
import { computeRetrievability } from './fsrs';

/* SPEC-104 · Timed Mock-Exam Scorer */
export function scoreMockExam(
  rubric: Array<{ maxPoints: number; earnedPoints: number }>
): { earned: number; total: number; pct: number; letter: string } {
  const total = rubric.reduce((s, r) => s + Math.max(0, r.maxPoints), 0);
  const earned = rubric.reduce((s, r) => s + Math.max(0, Math.min(r.maxPoints, r.earnedPoints)), 0);
  const pct = total > 0 ? (earned / total) * 100 : 0;
  const letter = pct >= 90 ? 'A' : pct >= 80 ? 'B' : pct >= 70 ? 'C' : pct >= 60 ? 'D' : 'F';
  return { earned, total, pct, letter };
}

/* SPEC-107 · Parametric STEM Problem Generator */
export interface ParametricProblem {
  prompt: string;
  answer: number;
  unit: string;
  formulaLatex: string;
}

export function generateParametricProblem(
  kind: 'kinematics' | 'ohms' | 'molarity',
  seed: number
): ParametricProblem {
  const r = (min: number, max: number, offset: number) => {
    const h = Math.abs((seed * 1103515245 + 12345 + offset * 7919) % 1000) / 1000;
    return Math.round((min + h * (max - min)) * 10) / 10;
  };
  if (kind === 'kinematics') {
    const v0 = r(5, 25, 1);
    const a = r(1, 6, 2);
    const t = r(2, 8, 3);
    const d = v0 * t + 0.5 * a * t * t;
    return {
      prompt: `An object starts at v₀ = ${v0} m/s with constant acceleration a = ${a} m/s² for t = ${t} s. Find displacement Δx.`,
      answer: Number(d.toFixed(3)),
      unit: 'm',
      formulaLatex: '\\Delta x = v_0 t + \\frac{1}{2} a t^2',
    };
  }
  if (kind === 'ohms') {
    const v = r(3, 24, 1);
    const res = r(10, 500, 2);
    return {
      prompt: `A ${v} V source drives a ${res} Ω resistor. Compute current I in amperes.`,
      answer: Number((v / res).toFixed(4)),
      unit: 'A',
      formulaLatex: 'I = \\frac{V}{R}',
    };
  }
  const mol = r(0.2, 2.5, 1);
  const volL = r(0.25, 2.0, 2);
  return {
    prompt: `${mol} mol of solute is dissolved in ${volL} L of solution. Compute molarity M.`,
    answer: Number((mol / volL).toFixed(4)),
    unit: 'M',
    formulaLatex: 'M = \\frac{n}{V}',
  };
}

/* SPEC-110 · Bidirectional Q::A Note-to-Flashcard Sync Diff */
export function syncQaBlocksWithCards(
  markdown: string,
  existingCards: Array<{ id: string; front: string; back: string }>
): { added: Array<{ front: string; back: string }>; updated: Array<{ id: string; back: string }> } {
  const added: Array<{ front: string; back: string }> = [];
  const updated: Array<{ id: string; back: string }> = [];
  const byFront = new Map(existingCards.map((c) => [c.front.trim().toLowerCase(), c]));

  for (const line of markdown.replace(/\r\n/g, '\n').split('\n')) {
    const idx = line.indexOf('::');
    if (idx <= 0) continue;
    const front = line.slice(0, idx).replace(/^[-*]\s+/, '').trim();
    const back = line.slice(idx + 2).trim();
    if (!front || !back) continue;
    const hit = byFront.get(front.toLowerCase());
    if (!hit) added.push({ front, back });
    else if (hit.back.trim() !== back) updated.push({ id: hit.id, back });
  }
  return { added, updated };
}

/* SPEC-118 · Plausible STEM Distractor Generator */
export function generateStemDistractors(correctValue: number, unit = ''): string[] {
  const fmt = (v: number) => `${Number(v.toPrecision(4))}${unit ? ` ${unit}` : ''}`;
  const candidates = [
    correctValue * 2,
    correctValue * 0.5,
    -correctValue,
    correctValue * 10,
  ].filter((v) => Math.abs(v - correctValue) > 1e-9);
  return Array.from(new Set(candidates.map(fmt))).slice(0, 3);
}

/* SPEC-119 · Mastery Decay Alerts (R < threshold) */
export function findDecayingCards<T extends FsrsCardState>(
  cards: T[],
  threshold = 0.85,
  now = Date.now()
): Array<{ card: T; retrievability: number }> {
  const out: Array<{ card: T; retrievability: number }> = [];
  for (const card of cards) {
    if (card.reps === 0 || card.lastReviewAt <= 0) continue;
    const elapsed = Math.max(0, (now - card.lastReviewAt) / 86_400_000);
    const r = computeRetrievability(elapsed, card.stability);
    if (r < threshold) out.push({ card, retrievability: r });
  }
  return out.sort((a, b) => a.retrievability - b.retrievability);
}

/* SPEC-120 · Single-HTML Self-Grading Quiz Exporter */
export function buildSelfGradingQuizHtml(
  title: string,
  questions: Array<{ prompt: string; options: string[]; correctIndex: number }>
): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const qHtml = questions
    .map(
      (q, qi) =>
        `<div class="q" data-ans="${q.correctIndex}"><p><strong>${qi + 1}.</strong> ${esc(q.prompt)}</p>${q.options
          .map((opt, oi) => `<label><input type="radio" name="q${qi}" value="${oi}"> ${esc(opt)}</label>`)
          .join('<br/>')}</div>`
    )
    .join('\n');

  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>body{font-family:-apple-system,sans-serif;max-width:720px;margin:32px auto;padding:0 16px;background:#0b0c0e;color:#f5f5f7} .q{margin:18px 0;padding:14px;border:1px solid #27272a;border-radius:10px} button{padding:9px 16px;border-radius:8px;border:0;background:#fff;color:#000;font-weight:600;cursor:pointer}</style>
</head><body><h1>${esc(title)}</h1>${qHtml}<button onclick="grade()">Grade Quiz</button><p id="score"></p>
<script>function grade(){const qs=document.querySelectorAll('.q');let ok=0;qs.forEach((q,i)=>{const sel=document.querySelector('input[name=q'+i+']:checked');if(sel&&Number(sel.value)===Number(q.dataset.ans))ok++;});document.getElementById('score').textContent='Score: '+ok+' / '+qs.length;}</script></body></html>`;
}
