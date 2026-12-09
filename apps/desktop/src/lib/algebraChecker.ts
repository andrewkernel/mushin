/**
 * SPEC-040 · Inline Derivation Sanity Verifier ("Check Algebra").
 * Probes a chain of algebraic equalities (e.g. "(x+1)^2 = x^2 + 2x + 1 = x^2 + 3x + 1")
 * at safe deterministic test points to pinpoint the exact step where an error occurred.
 */

import { compileMathFn } from './mathEval';

export interface DerivationStepCheck {
  fromExpr: string;
  toExpr: string;
  valid: boolean;
  maxError: number;
  counterexampleX?: number;
}

export interface DerivationCheckResult {
  allValid: boolean;
  steps: DerivationStepCheck[];
  summary: string;
}

const PROBE_POINTS = [-2.37, -1.13, -0.41, 0.37, 0.89, 1.53, 2.71, 3.43];

export function verifyAlgebraicDerivation(chain: string): DerivationCheckResult | null {
  const parts = chain
    .split(/\s*=\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length < 2) return null;

  const compiled = parts.map((expr) => compileMathFn(expr));
  if (compiled.some((c) => !c.fn)) return null;
  const fns = compiled.map((c) => c.fn!);

  const steps: DerivationStepCheck[] = [];
  let allValid = true;

  for (let i = 0; i < parts.length - 1; i++) {
    const f1 = fns[i]!;
    const f2 = fns[i + 1]!;
    let maxError = 0;
    let validSamples = 0;
    let badX: number | undefined;

    for (const x of PROBE_POINTS) {
      const v1 = f1(x);
      const v2 = f2(x);
      if (!Number.isFinite(v1) || !Number.isFinite(v2)) continue;
      validSamples++;
      const scale = Math.max(1, Math.abs(v1), Math.abs(v2));
      const relErr = Math.abs(v1 - v2) / scale;
      if (relErr > maxError) {
        maxError = relErr;
        if (relErr > 1e-5 && badX === undefined) badX = x;
      }
    }

    const valid = validSamples > 0 && maxError <= 1e-5;
    if (!valid) allValid = false;
    steps.push({
      fromExpr: parts[i],
      toExpr: parts[i + 1],
      valid,
      maxError,
      counterexampleX: valid ? undefined : badX,
    });
  }

  const firstFailIdx = steps.findIndex((s) => !s.valid);
  const summary = allValid
    ? `✓ All ${steps.length} derivation step(s) numerically verified`
    : `✗ Step ${firstFailIdx + 1} fails (${steps[firstFailIdx].fromExpr} ≠ ${steps[firstFailIdx].toExpr} at x=${steps[firstFailIdx].counterexampleX})`;

  return { allValid, steps, summary };
}
