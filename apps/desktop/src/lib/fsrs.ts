/**
 * SPEC-101 · FSRS v5 (Free Spaced Repetition Scheduler) Engine.
 * Zero-dependency, pure TypeScript implementation tracking Stability (S),
 * Difficulty (D), and Retrievability R(t) = (1 + FACTOR * t / S)^DECAY.
 */

export type FsrsRating = 1 | 2 | 3 | 4; // 1=Again, 2=Hard, 3=Good, 4=Easy

export interface FsrsCardState {
  stability: number; // days until R drops to 90%
  difficulty: number; // 1..10
  reps: number;
  lapses: number;
  lastReviewAt: number; // epoch ms
  dueAt: number; // epoch ms
}

// Default FSRS v5 weights (19 parameters)
const W = [
  0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046,
  1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315,
  2.9898, 0.51655, 0.6621,
];

const DECAY = -0.5;
const FACTOR = 19 / 81; // ensures R(S, S) = 0.9
const DAY_MS = 86_400_000;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function createNewFsrsCard(now = Date.now()): FsrsCardState {
  return {
    stability: 0,
    difficulty: 5,
    reps: 0,
    lapses: 0,
    lastReviewAt: 0,
    dueAt: now,
  };
}

export function computeRetrievability(elapsedDays: number, stability: number): number {
  if (stability <= 0) return 0;
  if (elapsedDays <= 0) return 1;
  return Math.pow(1 + (FACTOR * elapsedDays) / stability, DECAY);
}

export function computeIntervalDays(stability: number, desiredRetention = 0.9): number {
  const r = clamp(desiredRetention, 0.7, 0.99);
  const raw = (stability / FACTOR) * (Math.pow(r, 1 / DECAY) - 1);
  return Math.max(1, Math.round(raw));
}

export function scheduleFsrsReview(
  card: FsrsCardState,
  rating: FsrsRating,
  now = Date.now(),
  desiredRetention = 0.9
): { next: FsrsCardState; intervalDays: number; retrievability: number } {
  const elapsedDays =
    card.lastReviewAt > 0 ? Math.max(0, (now - card.lastReviewAt) / DAY_MS) : 0;

  let nextStability: number;
  let nextDifficulty: number;
  let retrievability = 1;

  if (card.reps === 0 || card.stability <= 0) {
    // Initial review
    nextStability = Math.max(0.1, W[rating - 1]);
    nextDifficulty = clamp(W[4] - Math.exp(W[5] * (rating - 1)) + 1, 1, 10);
  } else {
    retrievability = computeRetrievability(elapsedDays, card.stability);
    const deltaD = -W[6] * (rating - 3);
    const d0Easy = clamp(W[4] - Math.exp(W[5] * 3) + 1, 1, 10);
    // Mean reversion toward D0(4)
    nextDifficulty = clamp(
      W[7] * d0Easy + (1 - W[7]) * (card.difficulty + deltaD * ((10 - card.difficulty) / 9)),
      1,
      10
    );

    if (rating === 1) {
      // Lapse (Again)
      nextStability = Math.max(
        0.1,
        W[11] *
          Math.pow(nextDifficulty, -W[12]) *
          (Math.pow(card.stability + 1, W[13]) - 1) *
          Math.exp(W[14] * (1 - retrievability))
      );
    } else {
      const hardPenalty = rating === 2 ? W[15] : 1;
      const easyBonus = rating === 4 ? W[16] : 1;
      const recallGain =
        Math.exp(W[8]) *
        (11 - nextDifficulty) *
        Math.pow(card.stability, -W[9]) *
        (Math.exp(W[10] * (1 - retrievability)) - 1) *
        hardPenalty *
        easyBonus;
      nextStability = Math.max(card.stability, card.stability * (1 + recallGain));
    }
  }

  const intervalDays = rating === 1 ? 1 : computeIntervalDays(nextStability, desiredRetention);
  const next: FsrsCardState = {
    stability: Number(nextStability.toFixed(4)),
    difficulty: Number(nextDifficulty.toFixed(4)),
    reps: card.reps + 1,
    lapses: rating === 1 ? card.lapses + 1 : card.lapses,
    lastReviewAt: now,
    dueAt: now + intervalDays * DAY_MS,
  };

  return { next, intervalDays, retrievability };
}

/**
 * SPEC-108 · Predicts daily review workload over the next `days` days.
 */
export function forecastReviewWorkload(
  cards: FsrsCardState[],
  days = 14,
  now = Date.now()
): Array<{ dayOffset: number; dueCount: number }> {
  const buckets = Array.from({ length: days }, (_, dayOffset) => ({ dayOffset, dueCount: 0 }));
  for (const c of cards) {
    const offset = Math.max(0, Math.floor((c.dueAt - now) / DAY_MS));
    if (offset < days) {
      buckets[offset].dueCount += 1;
    }
  }
  return buckets;
}
