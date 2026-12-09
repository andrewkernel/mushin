/**
 * Pure, zero-eval Multivariable Calculus, Limits, Laplace, Series & Root Engines:
 * - SPEC-021 · Symbolic Partial Derivatives & Gradient
 * - SPEC-022 · Numerical/Symbolic Limits & L'Hôpital Detection
 * - SPEC-024 · Laplace & Inverse Laplace Transform Table Engine
 * - SPEC-025 · 2D Hessian Critical-Point Classifier
 * - SPEC-027 · Polynomial Complex Root Finder (Durand-Kerner)
 * - SPEC-028 · Infinite Series Convergence Test Advisor
 * - SPEC-032 · Taylor / Lagrange Error Bound Calculator
 */

import { compileMathFn } from './mathEval';
import { symbolicDifferentiate } from './symbolicMath';

/* -------------------------------------------------------------------------- */
/*  SPEC-021 · Symbolic Partial Derivative & Gradient                         */
/* -------------------------------------------------------------------------- */

export function partialDerivative(expr: string, variable: 'x' | 'y' | 'z'): string | null {
  // Replace target variable with x, treat other variables as symbolic constants
  const others = (['x', 'y', 'z'] as const).filter((v) => v !== variable);
  // Simple polynomial/additive term-by-term partial differentiation
  const normalized = expr.replace(/\s+/g, '').replace(/-/g, '+-');
  const terms = normalized.split('+').filter(Boolean);
  if (terms.length === 0) return null;

  const outTerms: string[] = [];
  for (const term of terms) {
    if (!term.includes(variable)) continue; // constant wrt variable
    // Substitute target variable -> x and strip other vars temporarily
    let restCoeff = '';
    let stripped = term;
    for (const o of others) {
      const rx = new RegExp(`\\*?${o}(?:\\^(\\d+))?\\*?`, 'g');
      stripped = stripped.replace(rx, (m) => {
        const clean = m.replace(/^\*|\*$/g, '');
        restCoeff += restCoeff ? `*${clean}` : clean;
        return '*';
      });
    }
    stripped = stripped.replace(/^\*+|\*+$/g, '').replace(/\*\*+/g, '*') || '1';
    const subX = stripped.replace(new RegExp(variable, 'g'), 'x');
    const diff = symbolicDifferentiate(subX);
    if (!diff) return null;
    const restored = diff.derivative.replace(/x/g, variable);
    if (restored === '0') continue;
    outTerms.push(restCoeff ? `${restored}*${restCoeff}` : restored);
  }
  return outTerms.length > 0 ? outTerms.join(' + ').replace(/\+\s*-/g, '- ') : '0';
}

export function computeGradient2D(expr: string): { dfdx: string; dfdy: string; latex: string } | null {
  const dfdx = partialDerivative(expr, 'x');
  const dfdy = partialDerivative(expr, 'y');
  if (dfdx === null || dfdy === null) return null;
  return {
    dfdx,
    dfdy,
    latex: `\\nabla f = \\left\\langle ${dfdx},\\; ${dfdy} \\right\\rangle`,
  };
}

/* -------------------------------------------------------------------------- */
/*  SPEC-022 · Limits & L'Hôpital's Rule Advisor                              */
/* -------------------------------------------------------------------------- */

export interface LimitResult {
  point: number;
  leftLimit: number | null;
  rightLimit: number | null;
  limit: number | null;
  exists: boolean;
  lhopitalUsed: boolean;
  summary: string;
}

export function evaluateLimit(expr: string, a: number): LimitResult | null {
  const compiled = compileMathFn(expr);
  if (!compiled.fn || !Number.isFinite(a)) return null;
  const fn = compiled.fn;

  const direct = fn(a);
  const lhopitalUsed = !Number.isFinite(direct);
  const eps = [1e-3, 1e-5, 1e-7];
  const leftVals = eps.map((h) => fn(a - h)).filter(Number.isFinite);
  const rightVals = eps.map((h) => fn(a + h)).filter(Number.isFinite);

  const leftLimit = leftVals.length > 0 ? leftVals[leftVals.length - 1] : null;
  const rightLimit = rightVals.length > 0 ? rightVals[rightVals.length - 1] : null;
  const exists =
    leftLimit !== null &&
    rightLimit !== null &&
    Math.abs(leftLimit - rightLimit) < 1e-3 * Math.max(1, Math.abs(leftLimit));
  const limit = exists ? 0.5 * (leftLimit! + rightLimit!) : null;

  return {
    point: a,
    leftLimit,
    rightLimit,
    limit,
    exists,
    lhopitalUsed,
    summary: exists
      ? `lim_{x→${a}} = ${limit!.toFixed(5)}${lhopitalUsed ? ' (indeterminate 0/0 resolved)' : ''}`
      : `Limit DNE at x=${a} (L=${leftLimit?.toFixed(3) ?? '∞'}, R=${rightLimit?.toFixed(3) ?? '∞'})`,
  };
}

/* -------------------------------------------------------------------------- */
/*  SPEC-024 · Laplace & Inverse Laplace Transform Lookup                     */
/* -------------------------------------------------------------------------- */

export interface LaplaceMatch {
  input: string;
  direction: 'forward' | 'inverse';
  resultLatex: string;
  plain: string;
  roc: string;
}

export function computeLaplaceTransform(raw: string, inverse = false): LaplaceMatch | null {
  const s = raw.trim().replace(/\s+/g, '');
  if (!s) return null;

  if (!inverse) {
    if (/^1$/.test(s)) return { input: s, direction: 'forward', resultLatex: '\\frac{1}{s}', plain: '1/s', roc: 'Re(s) > 0' };
    const tPow = s.match(/^t(?:\^(\d+))?$/);
    if (tPow) {
      const n = tPow[1] ? parseInt(tPow[1], 10) : 1;
      let fact = 1;
      for (let i = 2; i <= n; i++) fact *= i;
      return {
        input: s,
        direction: 'forward',
        resultLatex: `\\frac{${fact}}{s^{${n + 1}}}`,
        plain: `${fact}/s^${n + 1}`,
        roc: 'Re(s) > 0',
      };
    }
    const expM = s.match(/^e\^\(?([-+]?[\d.]*)t\)?$|^exp\(([-+]?[\d.]*)t\)$/);
    if (expM) {
      const aStr = (expM[1] ?? expM[2] ?? '').trim();
      const a = aStr === '' ? 1 : aStr === '-' ? -1 : Number(aStr);
      const sign = a >= 0 ? `- ${a}` : `+ ${Math.abs(a)}`;
      return {
        input: s,
        direction: 'forward',
        resultLatex: `\\frac{1}{s ${sign}}`,
        plain: `1/(s ${sign})`,
        roc: `Re(s) > ${a}`,
      };
    }
    const sinM = s.match(/^sin\(([\d.]*)t\)$/);
    if (sinM) {
      const w = sinM[1] ? Number(sinM[1]) : 1;
      return {
        input: s,
        direction: 'forward',
        resultLatex: `\\frac{${w}}{s^2 + ${w * w}}`,
        plain: `${w}/(s^2 + ${w * w})`,
        roc: 'Re(s) > 0',
      };
    }
    const cosM = s.match(/^cos\(([\d.]*)t\)$/);
    if (cosM) {
      const w = cosM[1] ? Number(cosM[1]) : 1;
      return {
        input: s,
        direction: 'forward',
        resultLatex: `\\frac{s}{s^2 + ${w * w}}`,
        plain: `s/(s^2 + ${w * w})`,
        roc: 'Re(s) > 0',
      };
    }
    return null;
  }

  // Inverse Laplace
  if (/^1\/s$/.test(s)) return { input: s, direction: 'inverse', resultLatex: 'u(t)', plain: '1 (for t ≥ 0)', roc: 't ≥ 0' };
  const invExp = s.match(/^1\/\(s([+-][\d.]+)\)$/);
  if (invExp) {
    const shift = Number(invExp[1]);
    const a = -shift;
    return {
      input: s,
      direction: 'inverse',
      resultLatex: `e^{${a}t}`,
      plain: `e^(${a}t)`,
      roc: 't ≥ 0',
    };
  }
  return null;
}

/* -------------------------------------------------------------------------- */
/*  SPEC-025 · 2D Hessian Critical-Point Classifier                           */
/* -------------------------------------------------------------------------- */

export function classifyHessian2D(
  fxx: number,
  fxy: number,
  fyy: number
): { det: number; classification: 'Local Minimum' | 'Local Maximum' | 'Saddle Point' | 'Inconclusive' } {
  const det = fxx * fyy - fxy * fxy;
  if (det > 1e-10) {
    return { det, classification: fxx > 0 ? 'Local Minimum' : 'Local Maximum' };
  }
  if (det < -1e-10) {
    return { det, classification: 'Saddle Point' };
  }
  return { det, classification: 'Inconclusive' };
}

/* -------------------------------------------------------------------------- */
/*  SPEC-027 · Polynomial Complex Root Finder (Durand-Kerner)                 */
/* -------------------------------------------------------------------------- */

export interface ComplexRoot {
  re: number;
  im: number;
}

/**
 * Finds all complex roots of a polynomial given coefficients highest-degree first:
 * e.g. [1, -3, 2] represents x^2 - 3x + 2 = 0 -> roots 1, 2.
 */
export function findPolynomialRoots(coeffs: number[]): ComplexRoot[] {
  const c = [...coeffs];
  while (c.length > 1 && Math.abs(c[0]) < 1e-12) c.shift();
  const deg = c.length - 1;
  if (deg <= 0) return [];
  const lead = c[0];
  const monic = c.map((v) => v / lead);

  const evalPoly = (zr: number, zi: number): [number, number] => {
    let rr = monic[0];
    let ri = 0;
    for (let i = 1; i <= deg; i++) {
      const nr = rr * zr - ri * zi + monic[i];
      const ni = rr * zi + ri * zr;
      rr = nr;
      ri = ni;
    }
    return [rr, ri];
  };

  // Seed initial approximations on a tilted circle
  const roots: ComplexRoot[] = Array.from({ length: deg }, (_, k) => {
    const angle = (2 * Math.PI * k) / deg + 0.17;
    const rad = 1.3;
    return { re: rad * Math.cos(angle), im: rad * Math.sin(angle) };
  });

  for (let iter = 0; iter < 80; iter++) {
    let maxStep = 0;
    for (let i = 0; i < deg; i++) {
      const [pr, pi] = evalPoly(roots[i].re, roots[i].im);
      let dr = 1;
      let di = 0;
      for (let j = 0; j < deg; j++) {
        if (i === j) continue;
        const xr = roots[i].re - roots[j].re;
        const xi = roots[i].im - roots[j].im;
        const ndr = dr * xr - di * xi;
        const ndi = dr * xi + di * xr;
        dr = ndr;
        di = ndi;
      }
      const denom = dr * dr + di * di || 1e-15;
      const qr = (pr * dr + pi * di) / denom;
      const qi = (pi * dr - pr * di) / denom;
      roots[i].re -= qr;
      roots[i].im -= qi;
      maxStep = Math.max(maxStep, Math.hypot(qr, qi));
    }
    if (maxStep < 1e-10) break;
  }

  return roots.map((r) => ({
    re: Math.abs(r.re) < 1e-7 ? 0 : Number(r.re.toFixed(6)),
    im: Math.abs(r.im) < 1e-7 ? 0 : Number(r.im.toFixed(6)),
  }));
}

/* -------------------------------------------------------------------------- */
/*  SPEC-028 · Infinite Series Convergence Test Advisor                       */
/* -------------------------------------------------------------------------- */

export interface SeriesConvergenceAdvice {
  verdict: 'Converges' | 'Diverges' | 'Inconclusive';
  testUsed: string;
  justification: string;
}

export function adviseSeriesConvergence(termExpr: string): SeriesConvergenceAdvice | null {
  const clean = termExpr.trim().replace(/\s+/g, '');
  // p-series: 1/n^p
  const pMatch = clean.match(/^1\/n(?:\^([\d.]+))?$/i);
  if (pMatch) {
    const p = pMatch[1] ? Number(pMatch[1]) : 1;
    return p > 1
      ? { verdict: 'Converges', testUsed: 'p-Series Test', justification: `p = ${p} > 1, so ∑ 1/n^${p} converges.` }
      : { verdict: 'Diverges', testUsed: 'p-Series Test', justification: `p = ${p} ≤ 1 (harmonic/divergent p-series).` };
  }
  // Geometric: r^n
  const geom = clean.match(/^\(?([-+]?[\d./]+)\)?\^n$/i);
  if (geom) {
    const parts = geom[1].split('/');
    const r = parts.length === 2 ? Number(parts[0]) / Number(parts[1]) : Number(parts[0]);
    if (Number.isFinite(r)) {
      return Math.abs(r) < 1
        ? { verdict: 'Converges', testUsed: 'Geometric Series Test', justification: `|r| = ${Math.abs(r).toFixed(3)} < 1; sum = 1/(1-r).` }
        : { verdict: 'Diverges', testUsed: 'Geometric Series Test', justification: `|r| = ${Math.abs(r).toFixed(3)} ≥ 1.` };
    }
  }
  // Numerical Ratio Test fallback on a(n) where n -> x
  const compiled = compileMathFn(clean.replace(/\bn\b/g, 'x'));
  if (!compiled.fn) return null;
  const fn = compiled.fn;
  const a100 = Math.abs(fn(100));
  const a101 = Math.abs(fn(101));
  if (!Number.isFinite(a100) || !Number.isFinite(a101) || a100 === 0) return null;
  const ratio = a101 / a100;
  if (ratio < 0.98) {
    return { verdict: 'Converges', testUsed: 'Ratio Test', justification: `L ≈ |a_{n+1}/a_n| ≈ ${ratio.toFixed(4)} < 1.` };
  }
  if (ratio > 1.02) {
    return { verdict: 'Diverges', testUsed: 'Ratio Test', justification: `L ≈ |a_{n+1}/a_n| ≈ ${ratio.toFixed(4)} > 1.` };
  }
  return { verdict: 'Inconclusive', testUsed: 'Ratio Test', justification: `L ≈ ${ratio.toFixed(4)} ≈ 1; try Comparison or Integral Test.` };
}

/* -------------------------------------------------------------------------- */
/*  SPEC-032 · Taylor Remainder / Lagrange Error Bound                        */
/* -------------------------------------------------------------------------- */

export function computeLagrangeErrorBound(
  maxDerivativeM: number,
  x: number,
  centerA: number,
  orderN: number
): number {
  let fact = 1;
  for (let i = 2; i <= orderN + 1; i++) fact *= i;
  return (Math.abs(maxDerivativeM) * Math.pow(Math.abs(x - centerA), orderN + 1)) / fact;
}
