/**
 * Pure Exam Prep & Active Recall Engines:
 * - SPEC-105 · Mistake Journal & Root-Cause Analytics
 * - SPEC-109 · Pre-Exam Cram Filtered Deck Selector
 * - SPEC-113 · Course Exam Readiness Score (0–100%)
 * - SPEC-115 · Flashcard Leech Detector
 */

import type { FsrsCardState } from './fsrs';
import { computeRetrievability } from './fsrs';

export type MistakeCause = 'algebra' | 'sign-error' | 'concept-gap' | 'units' | 'misread';

export interface MistakeEntry {
  id: string;
  course: string;
  topic: string;
  cause: MistakeCause;
  noteId?: string;
  loggedAt: number;
}

/* SPEC-105 · Summarize Mistake Journal by Root Cause */
export function summarizeMistakeCauses(entries: MistakeEntry[]): Record<MistakeCause, number> {
  const counts: Record<MistakeCause, number> = {
    algebra: 0,
    'sign-error': 0,
    'concept-gap': 0,
    units: 0,
    misread: 0,
  };
  for (const e of entries) counts[e.cause] = (counts[e.cause] || 0) + 1;
  return counts;
}

/* SPEC-109 · Pre-Exam Cram Filtered Deck Selector */
export function selectCramDeck<T extends { tags?: string[]; deck?: string }>(
  cards: T[],
  tagOrDeck: string
): T[] {
  const needle = tagOrDeck.replace(/^#/, '').trim().toLowerCase();
  if (!needle) return cards;
  return cards.filter(
    (c) =>
      c.deck?.toLowerCase().includes(needle) ||
      c.tags?.some((t) => t.toLowerCase().includes(needle))
  );
}

/* SPEC-113 · Course Exam Readiness Score (0-100%) */
export function computeExamReadinessScore(params: {
  cards: FsrsCardState[];
  unresolvedReviewFlags: number;
  recentQuizAccuracy: number; // 0..1
  now?: number;
}): { score: number; avgRetrievability: number; grade: 'Ready' | 'On Track' | 'At Risk' } {
  const now = params.now ?? Date.now();
  const avgR =
    params.cards.length > 0
      ? params.cards.reduce((acc, c) => {
          const elapsed = c.lastReviewAt > 0 ? (now - c.lastReviewAt) / 86_400_000 : 0;
          return acc + (c.reps > 0 ? computeRetrievability(elapsed, c.stability) : 0.25);
        }, 0) / params.cards.length
      : 0.5;
  const flagPenalty = Math.min(25, params.unresolvedReviewFlags * 4);
  const raw = avgR * 60 + Math.max(0, Math.min(1, params.recentQuizAccuracy)) * 40 - flagPenalty;
  const score = Math.max(0, Math.min(100, Math.round(raw)));
  const grade = score >= 82 ? 'Ready' : score >= 62 ? 'On Track' : 'At Risk';
  return { score, avgRetrievability: avgR, grade };
}

/* SPEC-115 · Flashcard Leech Detector */
export function detectLeechCards<T extends { lapses: number }>(cards: T[], threshold = 4): T[] {
  return cards.filter((c) => c.lapses >= threshold);
}
