import type { NoteItem } from '../data/sampleVault';

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  latex?: string;
  sourceNote: string;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  dueAt: number;
}

export type ReviewGrade = 1 | 3 | 4 | 5; // Again | Hard | Good | Easy

const SRS_STORAGE_KEY = 'mushin.srs.v1';

/**
 * Standard SuperMemo SM-2 spaced repetition scheduler (zero gamification, pure retention math).
 */
export function scheduleSm2(card: Flashcard, grade: ReviewGrade, nowMs = Date.now()): Flashcard {
  let { easeFactor, intervalDays, repetitions } = card;

  if (grade < 3) {
    repetitions = 0;
    intervalDays = 1;
  } else {
    if (repetitions === 0) {
      intervalDays = 1;
    } else if (repetitions === 1) {
      intervalDays = 6;
    } else {
      intervalDays = Math.round(intervalDays * easeFactor);
    }
    repetitions += 1;
  }

  easeFactor = Math.max(1.3, Number((easeFactor + (0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02))).toFixed(2)));
  if (grade === 3) {
    intervalDays = Math.max(1, Math.round(intervalDays * 0.8));
  } else if (grade === 5) {
    intervalDays = Math.round(intervalDays * 1.3);
  }

  return {
    ...card,
    easeFactor,
    intervalDays,
    repetitions,
    dueAt: nowMs + intervalDays * 24 * 60 * 60 * 1000,
  };
}

/**
 * Extracts active-recall flashcards from vault notes (formulas + heading definitions).
 */
export function extractFlashcardsFromNotes(notes: NoteItem[], nowMs = Date.now()): Flashcard[] {
  const cards: Flashcard[] = [];
  const seen = new Set<string>();

  for (const note of notes) {
    const blockEqs = [...note.content.matchAll(/\$\$([\s\S]+?)\$\$/g)];
    blockEqs.forEach((m, idx) => {
      const latex = m[1].trim();
      const id = `fc-eq-${note.id}-${idx}`;
      if (seen.has(id) || !latex) return;
      seen.add(id);
      cards.push({
        id,
        front: `Recall the key equation from "${note.title}" (${note.folder}):`,
        back: `Canonical expression from ${note.title}`,
        latex,
        sourceNote: note.title,
        easeFactor: 2.5,
        intervalDays: 0,
        repetitions: 0,
        dueAt: nowMs,
      });
    });

    // Extract ## Heading -> following paragraph summary
    const sections = note.content.split(/\n(?=##\s+)/);
    sections.forEach((sec, idx) => {
      const hMatch = sec.match(/^##\s+(.+)\n+([\s\S]+)/);
      if (!hMatch) return;
      const heading = hMatch[1].trim();
      const body = hMatch[2]
        .split('\n\n')[0]
        .replace(/\$\$[\s\S]+?\$\$/g, '')
        .replace(/[*_`]/g, '')
        .trim();
      if (body.length < 24) return;
      const id = `fc-sec-${note.id}-${idx}`;
      if (seen.has(id)) return;
      seen.add(id);
      cards.push({
        id,
        front: `Explain: ${heading}`,
        back: body.slice(0, 260),
        sourceNote: note.title,
        easeFactor: 2.5,
        intervalDays: 0,
        repetitions: 0,
        dueAt: nowMs,
      });
    });
  }

  return cards;
}

export function loadSavedSrsState(): Record<string, Pick<Flashcard, 'easeFactor' | 'intervalDays' | 'repetitions' | 'dueAt'>> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(SRS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function persistSrsCard(card: Flashcard) {
  if (typeof window === 'undefined') return;
  try {
    const all = loadSavedSrsState();
    all[card.id] = {
      easeFactor: card.easeFactor,
      intervalDays: card.intervalDays,
      repetitions: card.repetitions,
      dueAt: card.dueAt,
    };
    window.localStorage.setItem(SRS_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
}
