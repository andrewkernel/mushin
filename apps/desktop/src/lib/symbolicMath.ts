/**
 * 100% Offline Symbolic Differentiation & Algebraic Equation Solver (zero eval).
 * Supports polynomial power rule, trig/exp/log chain-rule forms, linear & quadratic
 * equations with real or complex conjugate roots and step-by-step LaTeX derivations.
 */

export interface SymbolicDiffResult {
  input: string;
  derivative: string;
  latex: string;
  steps: string[];
}

export interface EquationSolveResult {
  input: string;
  kind: 'linear' | 'quadratic';
  summary: string;
  roots: string[];
  discriminant?: number;
  vertex?: { x: number; y: number };
  latex: string;
  steps: string[];
}

function fmtNum(n: number): string {
  if (Math.abs(n) < 1e-10) return '0';
  if (Number.isInteger(n)) return String(n);
  return Number(n.toFixed(4)).toString();
}

function formatPolyTerm(coeff: number, power: number, isFirst: boolean): string {
  if (Math.abs(coeff) < 1e-10) return '';
  const sign = coeff < 0 ? (isFirst ? '-' : ' - ') : isFirst ? '' : ' + ';
  const absC = Math.abs(coeff);
  const cStr = power === 0 || Math.abs(absC - 1) > 1e-10 ? fmtNum(absC) : '';
  if (power === 0) return `${sign}${fmtNum(absC)}`;
  if (power === 1) return `${sign}${cStr}x`;
  return `${sign}${cStr}x^${power}`;
}

function parsePolynomialTerms(raw: string): Map<number, number> | null {
  const cleaned = raw.replace(/\s+/g, '').replace(/-/g, '+-');
  const rawTerms = cleaned.split('+').filter(Boolean);
  if (rawTerms.length === 0) return null;

  const map = new Map<number, number>();
  for (const t of rawTerms) {
    // Match optional coeff, optional x, optional ^power
    const m = t.match(/^([-+]?\d*\.?\d+)?(?:(\*?x)(?:\^([-+]?\d+))?)?$/i);
    if (!m || (!m[1] && !m[2])) return null;
    const hasX = Boolean(m[2]);
    let coeff: number;
    if (m[1] === '-') coeff = -1;
    else if (m[1] === '+' || m[1] === undefined) coeff = 1;
    else coeff = parseFloat(m[1]);
    if (!Number.isFinite(coeff)) return null;
    const power = hasX ? (m[3] ? parseInt(m[3], 10) : 1) : 0;
    map.set(power, (map.get(power) ?? 0) + coeff);
  }
  return map;
}

/**
 * Symbolically differentiates polynomials and common elementary functions of x.
 */
export function symbolicDifferentiate(rawInput: string): SymbolicDiffResult | null {
  const expr = rawInput.trim().replace(/^(?:y|f\s*\(\s*x\s*\))\s*=\s*/i, '');
  if (!expr) return null;

  // 1. Elementary chain-rule patterns: sin(kx), cos(kx), e^(kx), exp(kx), ln(kx), sqrt(x)
  const sinM = expr.match(/^([-+]?\d*\.?\d*)?\s*\*?\s*sin\(([-+]?\d*\.?\d*)?x\)$/i);
  if (sinM) {
    const a = sinM[1] === '-' ? -1 : sinM[1] ? parseFloat(sinM[1]) : 1;
    const k = sinM[2] === '-' ? -1 : sinM[2] ? parseFloat(sinM[2]) : 1;
    const ak = a * k;
    const kStr = k === 1 ? '' : fmtNum(k);
    const deriv = `${ak === 1 ? '' : ak === -1 ? '-' : fmtNum(ak)}\\cos(${kStr}x)`;
    return {
      input: expr,
      derivative: deriv.replace(/\\cos/, 'cos'),
      latex: `\\frac{d}{dx}\\left(${expr.replace(/sin/i, '\\sin')}\\right) = ${deriv}`,
      steps: [`Apply chain rule: $\\frac{d}{dx}[\\sin(u)] = \\cos(u)\\cdot u'$ with $u = ${kStr}x$`],
    };
  }

  const cosM = expr.match(/^([-+]?\d*\.?\d*)?\s*\*?\s*cos\(([-+]?\d*\.?\d*)?x\)$/i);
  if (cosM) {
    const a = cosM[1] === '-' ? -1 : cosM[1] ? parseFloat(cosM[1]) : 1;
    const k = cosM[2] === '-' ? -1 : cosM[2] ? parseFloat(cosM[2]) : 1;
    const ak = -a * k;
    const kStr = k === 1 ? '' : fmtNum(k);
    const deriv = `${ak === 1 ? '' : ak === -1 ? '-' : fmtNum(ak)}\\sin(${kStr}x)`;
    return {
      input: expr,
      derivative: deriv.replace(/\\sin/, 'sin'),
      latex: `\\frac{d}{dx}\\left(${expr.replace(/cos/i, '\\cos')}\\right) = ${deriv}`,
      steps: [`Apply chain rule: $\\frac{d}{dx}[\\cos(u)] = -\\sin(u)\\cdot u'$ with $u = ${kStr}x$`],
    };
  }

  const expM = expr.match(/^([-+]?\d*\.?\d*)?\s*\*?\s*(?:e\^|exp)\(?([-+]?\d*\.?\d*)?x\)?$/i);
  if (expM) {
    const a = expM[1] === '-' ? -1 : expM[1] ? parseFloat(expM[1]) : 1;
    const k = expM[2] === '-' ? -1 : expM[2] ? parseFloat(expM[2]) : 1;
    const ak = a * k;
    const kStr = k === 1 ? '' : fmtNum(k);
    const deriv = `${ak === 1 ? '' : ak === -1 ? '-' : fmtNum(ak)}e^{${kStr}x}`;
    return {
      input: expr,
      derivative: deriv,
      latex: `\\frac{d}{dx}\\left(${a === 1 ? '' : fmtNum(a)}e^{${kStr}x}\\right) = ${deriv}`,
      steps: [`Apply exponential chain rule: $\\frac{d}{dx}[e^{kx}] = k e^{kx}$`],
    };
  }

  if (/^ln\(x\)$/i.test(expr.replace(/\s+/g, ''))) {
    return {
      input: expr,
      derivative: '1/x',
      latex: `\\frac{d}{dx}(\\ln x) = \\frac{1}{x}`,
      steps: ['Standard logarithm derivative rule'],
    };
  }

  if (/^sqrt\(x\)$/i.test(expr.replace(/\s+/g, ''))) {
    return {
      input: expr,
      derivative: '1/(2*sqrt(x))',
      latex: `\\frac{d}{dx}(\\sqrt{x}) = \\frac{1}{2\\sqrt{x}}`,
      steps: ['Rewrite $\\sqrt{x} = x^{1/2}$ and apply power rule'],
    };
  }

  // 2. General polynomial differentiation
  const terms = parsePolynomialTerms(expr);
  if (!terms) return null;

  const sortedPowers = Array.from(terms.keys()).sort((a, b) => b - a);
  const diffMap = new Map<number, number>();
  const steps: string[] = [];

  for (const p of sortedPowers) {
    const c = terms.get(p) ?? 0;
    if (Math.abs(c) < 1e-10) continue;
    if (p === 0) {
      steps.push(`Constant term $${fmtNum(c)} \\to 0$`);
    } else {
      const nextC = c * p;
      const nextP = p - 1;
      diffMap.set(nextP, (diffMap.get(nextP) ?? 0) + nextC);
      steps.push(`Power rule on $${formatPolyTerm(c, p, true)} \\to ${formatPolyTerm(nextC, nextP, true)}$`);
    }
  }

  const outPowers = Array.from(diffMap.keys()).sort((a, b) => b - a);
  let derivStr = '';
  for (const p of outPowers) {
    const c = diffMap.get(p) ?? 0;
    const part = formatPolyTerm(c, p, derivStr.length === 0);
    if (part) derivStr += part;
  }
  if (!derivStr) derivStr = '0';

  return {
    input: expr,
    derivative: derivStr,
    latex: `\\frac{d}{dx}\\left(${expr}\\right) = ${derivStr}`,
    steps,
  };
}

/**
 * Solves linear (ax + b = 0) and quadratic (ax^2 + bx + c = 0) equations
 * with exact discriminant, real or complex conjugate roots, and vertex.
 */
export function solveAlgebraicEquation(rawInput: string): EquationSolveResult | null {
  const cleaned = rawInput.trim();
  if (!cleaned) return null;

  const parts = cleaned.split('=');
  if (parts.length > 2) return null;
  const lhsTerms = parsePolynomialTerms(parts[0]);
  if (!lhsTerms) return null;

  const rhsTerms = parts.length === 2 && parts[1].trim() ? parsePolynomialTerms(parts[1]) : new Map<number, number>();
  if (!rhsTerms) return null;

  // Move all terms to LHS: lhs - rhs = 0
  const poly = new Map<number, number>(lhsTerms);
  for (const [p, c] of rhsTerms.entries()) {
    poly.set(p, (poly.get(p) ?? 0) - c);
  }

  // Only handle degree 1 or 2
  for (const [p, c] of poly.entries()) {
    if (Math.abs(c) > 1e-10 && (p < 0 || p > 2)) return null;
  }

  const a = poly.get(2) ?? 0;
  const b = poly.get(1) ?? 0;
  const c = poly.get(0) ?? 0;

  if (Math.abs(a) < 1e-10) {
    if (Math.abs(b) < 1e-10) return null;
    const root = -c / b;
    const rStr = fmtNum(root);
    return {
      input: cleaned,
      kind: 'linear',
      summary: `x = ${rStr}`,
      roots: [rStr],
      latex: `${cleaned} \\implies x = ${rStr}`,
      steps: [
        `Standard form: $${fmtNum(b)}x + (${fmtNum(c)}) = 0$`,
        `Isolate $x$: $x = \\frac{${fmtNum(-c)}}{${fmtNum(b)}} = ${rStr}$`,
      ],
    };
  }

  const disc = b * b - 4 * a * c;
  const vx = -b / (2 * a);
  const vy = a * vx * vx + b * vx + c;

  if (disc > 1e-10) {
    const sq = Math.sqrt(disc);
    const r1 = (-b + sq) / (2 * a);
    const r2 = (-b - sq) / (2 * a);
    const s1 = fmtNum(r1);
    const s2 = fmtNum(r2);
    return {
      input: cleaned,
      kind: 'quadratic',
      summary: `x = ${s1}, ${s2} (Δ = ${fmtNum(disc)})`,
      roots: [s1, s2],
      discriminant: disc,
      vertex: { x: Number(vx.toFixed(4)), y: Number(vy.toFixed(4)) },
      latex: `\\Delta = ${fmtNum(disc)} > 0 \\implies x_1 = ${s1},\\; x_2 = ${s2}`,
      steps: [
        `Identify coefficients: $a = ${fmtNum(a)},\\; b = ${fmtNum(b)},\\; c = ${fmtNum(c)}$`,
        `Discriminant: $\\Delta = b^2 - 4ac = ${fmtNum(disc)} > 0$ (two distinct real roots)`,
        `Quadratic formula: $x = \\frac{${fmtNum(-b)} \\pm \\sqrt{${fmtNum(disc)}}}{${fmtNum(2 * a)}} \\implies x_1 = ${s1},\\; x_2 = ${s2}$`,
        `Parabola vertex: $(${fmtNum(vx)},\\; ${fmtNum(vy)})$`,
      ],
    };
  }

  if (Math.abs(disc) <= 1e-10) {
    const r = fmtNum(vx);
    return {
      input: cleaned,
      kind: 'quadratic',
      summary: `x = ${r} (double root, Δ = 0)`,
      roots: [r],
      discriminant: 0,
      vertex: { x: Number(vx.toFixed(4)), y: 0 },
      latex: `\\Delta = 0 \\implies x = ${r} \\text{ (double root)}`,
      steps: [
        `Discriminant $\\Delta = b^2 - 4ac = 0$ (repeated real root)`,
        `$x = -\\frac{b}{2a} = ${r}$`,
      ],
    };
  }

  // Complex conjugate roots
  const imag = Math.sqrt(-disc) / (2 * Math.abs(a));
  const reStr = fmtNum(vx);
  const imStr = fmtNum(imag);
  return {
    input: cleaned,
    kind: 'quadratic',
    summary: `x = ${reStr} ± ${imStr}i (Δ = ${fmtNum(disc)})`,
    roots: [`${reStr} + ${imStr}i`, `${reStr} - ${imStr}i`],
    discriminant: disc,
    vertex: { x: Number(vx.toFixed(4)), y: Number(vy.toFixed(4)) },
    latex: `\\Delta = ${fmtNum(disc)} < 0 \\implies x = ${reStr} \\pm ${imStr}i`,
    steps: [
      `Discriminant $\\Delta = b^2 - 4ac = ${fmtNum(disc)} < 0$ (complex conjugate roots)`,
      `$x = \\frac{${fmtNum(-b)} \\pm i\\sqrt{${fmtNum(-disc)}}}{${fmtNum(2 * a)}} = ${reStr} \\pm ${imStr}i$`,
    ],
  };
}
