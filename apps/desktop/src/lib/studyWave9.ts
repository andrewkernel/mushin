/**
 * SDD Wave 9 — Pillar 6 Remaining Active Recall Engines (6 specs -> Pillar 6 20/20):
 * - SPEC-103 · Image Occlusion Flashcard Mask Geometry & Reveal Controller
 * - SPEC-106 · Feynman "Explain It Back" Completeness Grader
 * - SPEC-111 · Audio-Only Commute Flashcard Queue Builder
 * - SPEC-114 · Pomodoro Study Session Logger Linked to Notes
 * - SPEC-116 · Formula Rapid-Fire 60s Speed Drill Scorer
 * - SPEC-117 · Anki Deck Package Manifest & Media Mapper
 */

/* SPEC-103 · Image Occlusion Masks */
export interface OcclusionMask {
  id: string;
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  label: string;
  revealed: boolean;
}

export function toggleOcclusionMask(masks: OcclusionMask[], id: string): OcclusionMask[] {
  return masks.map((m) => (m.id === id ? { ...m, revealed: !m.revealed } : m));
}

/* SPEC-106 · Feynman "Explain It Back" Grader */
export function gradeFeynmanExplanation(
  explanation: string,
  requiredConcepts: string[]
): { coveragePct: number; hasCausalReasoning: boolean; missingConcepts: string[]; score: number } {
  const low = explanation.toLowerCase();
  const missingConcepts = requiredConcepts.filter((c) => !low.includes(c.toLowerCase()));
  const coveragePct =
    requiredConcepts.length > 0
      ? ((requiredConcepts.length - missingConcepts.length) / requiredConcepts.length) * 100
      : 100;
  const hasCausalReasoning = /\b(?:because|therefore|thus|implies|causes|results\s+in|leads\s+to)\b/i.test(explanation);
  const score = Math.round(Math.min(100, coveragePct * 0.8 + (hasCausalReasoning ? 20 : 0)));
  return { coveragePct, hasCausalReasoning, missingConcepts, score };
}

/* SPEC-111 · Audio-Only Commute Flashcard Queue */
export function buildCommuteAudioQueue(
  cards: Array<{ front: string; back: string }>,
  pauseSeconds = 4
): Array<{ text: string; pauseAfterSec: number; phase: 'question' | 'answer' }> {
  const queue: Array<{ text: string; pauseAfterSec: number; phase: 'question' | 'answer' }> = [];
  for (const c of cards) {
    queue.push({ text: c.front, pauseAfterSec: pauseSeconds, phase: 'question' });
    queue.push({ text: c.back, pauseAfterSec: 2, phase: 'answer' });
  }
  return queue;
}

/* SPEC-114 · Pomodoro Study Session Logger */
export interface StudySessionLog {
  noteId: string;
  course: string;
  durationMin: number;
  completedAt: number;
}

export function summarizeStudyMinutesByCourse(logs: StudySessionLog[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const l of logs) {
    out[l.course] = (out[l.course] || 0) + Math.max(0, l.durationMin);
  }
  return out;
}

/* SPEC-116 · Formula Rapid-Fire 60s Drill Scorer */
export function scoreRapidFireDrill(attempts: Array<{ correct: boolean; responseMs: number }>) {
  let correct = 0;
  let streak = 0;
  let maxStreak = 0;
  for (const a of attempts) {
    if (a.correct) {
      correct++;
      streak++;
      if (streak > maxStreak) maxStreak = streak;
    } else {
      streak = 0;
    }
  }
  const avgMs =
    attempts.length > 0 ? attempts.reduce((s, a) => s + a.responseMs, 0) / attempts.length : 0;
  return { total: attempts.length, correct, maxStreak, avgMs };
}

/* SPEC-117 · Anki .apkg Manifest & Media Packager */
export function buildAnkiDeckManifest(
  deckName: string,
  cards: Array<{ front: string; back: string; tags?: string[] }>
): { deckName: string; cardCount: number; tsv: string } {
  const clean = (s: string) => s.replace(/\t/g, ' ').replace(/\r?\n/g, '<br>');
  const tsv = cards
    .map((c) => `${clean(c.front)}\t${clean(c.back)}\t${(c.tags || []).join(' ')}`)
    .join('\n');
  return { deckName, cardCount: cards.length, tsv };
}
