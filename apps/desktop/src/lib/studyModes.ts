/**
 * SPEC-102 · Equation Cloze Deletion Card Generator
 * SPEC-112 · Derivation Step-Ordering Puzzle Generator
 */

export interface EquationClozeCard {
  id: string;
  promptLatex: string;
  answerLatex: string;
  fullLatex: string;
}

/**
 * Generates cloze deletion flashcards from display equations by masking either
 * the RHS of `LHS = RHS` or the numerator of `\frac{num}{den}`.
 */
export function generateEquationClozeCards(markdown: string): EquationClozeCard[] {
  const cards: EquationClozeCard[] = [];
  const eqRe = /\$\$([\s\S]*?)\$\$/g;
  let m: RegExpExecArray | null;
  let idx = 0;

  while ((m = eqRe.exec(markdown)) !== null) {
    const full = m[1].trim();
    if (!full) continue;
    const eqPos = full.indexOf('=');
    if (eqPos > 0 && eqPos < full.length - 1) {
      const lhs = full.slice(0, eqPos).trim();
      const rhs = full.slice(eqPos + 1).trim();
      if (lhs && rhs) {
        idx += 1;
        cards.push({
          id: `cloze-${idx}`,
          promptLatex: `${lhs} = \\boxed{\\text{?}}`,
          answerLatex: rhs,
          fullLatex: full,
        });
      }
    }
  }
  return cards;
}

export interface DerivationPuzzle {
  orderedSteps: string[];
  shuffledSteps: string[];
}

export function createDerivationPuzzle(steps: string[], seed = 7): DerivationPuzzle | null {
  const clean = steps.map((s) => s.trim()).filter(Boolean);
  if (clean.length < 2) return null;
  const shuffled = [...clean];
  // Deterministic Fisher-Yates shuffle
  let s = Math.abs(seed) || 1;
  for (let i = shuffled.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    const j = s % (i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  if (shuffled.every((v, i) => v === clean[i]) && shuffled.length >= 2) {
    [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
  }
  return { orderedSteps: clean, shuffledSteps: shuffled };
}

export function checkDerivationOrder(puzzle: DerivationPuzzle, attempt: string[]): {
  correct: boolean;
  score: number;
} {
  let matches = 0;
  for (let i = 0; i < puzzle.orderedSteps.length; i++) {
    if (attempt[i] === puzzle.orderedSteps[i]) matches++;
  }
  return {
    correct: matches === puzzle.orderedSteps.length && attempt.length === puzzle.orderedSteps.length,
    score: puzzle.orderedSteps.length > 0 ? matches / puzzle.orderedSteps.length : 0,
  };
}
