/**
 * Pure, zero-eval STEM Solvers:
 * - SPEC-034 · Chemical Equation Balancer (Gaussian elimination over Q + integer scaling)
 * - SPEC-036 · Master Theorem Recurrence Solver T(n) = aT(n/b) + n^d
 * - SPEC-029 · Modular Arithmetic & Number Theory Toolkit (egcd, modInv, CRT, phi, isPrime)
 * - SPEC-033 · Lab Error Propagation Calculator
 */

import { compileMathFn } from './mathEval';

/* -------------------------------------------------------------------------- */
/*  SPEC-029 · Modular Arithmetic & Number Theory                             */
/* -------------------------------------------------------------------------- */

export function extendedGcd(a: number, b: number): { gcd: number; x: number; y: number } {
  let oldR = Math.trunc(a);
  let r = Math.trunc(b);
  let oldS = 1;
  let s = 0;
  let oldT = 0;
  let t = 1;
  while (r !== 0) {
    const q = Math.trunc(oldR / r);
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
    [oldT, t] = [t, oldT - q * t];
  }
  if (oldR < 0) {
    return { gcd: -oldR, x: -oldS, y: -oldT };
  }
  return { gcd: oldR, x: oldS, y: oldT };
}

export function modInverse(a: number, m: number): number | null {
  if (m <= 1) return null;
  const { gcd, x } = extendedGcd(a, m);
  if (gcd !== 1) return null;
  return ((x % m) + m) % m;
}

export function eulerTotient(n: number): number {
  let num = Math.floor(Math.abs(n));
  if (num <= 0) return 0;
  let result = num;
  for (let p = 2; p * p <= num; p++) {
    if (num % p === 0) {
      while (num % p === 0) num = Math.floor(num / p);
      result -= Math.floor(result / p);
    }
  }
  if (num > 1) result -= Math.floor(result / num);
  return result;
}

export function isPrimeNumber(n: number): boolean {
  const num = Math.floor(n);
  if (num < 2) return false;
  if (num === 2 || num === 3) return true;
  if (num % 2 === 0 || num % 3 === 0) return false;
  for (let i = 5; i * i <= num; i += 6) {
    if (num % i === 0 || num % (i + 2) === 0) return false;
  }
  return true;
}

export function solveChineseRemainder(
  congruences: Array<{ rem: number; mod: number }>
): { x: number; modulus: number } | null {
  if (congruences.length === 0) return null;
  let x = ((congruences[0].rem % congruences[0].mod) + congruences[0].mod) % congruences[0].mod;
  let m = congruences[0].mod;
  for (let i = 1; i < congruences.length; i++) {
    const { rem, mod } = congruences[i];
    const { gcd, x: s } = extendedGcd(m, mod);
    if ((rem - x) % gcd !== 0) return null;
    const lcm = (m / gcd) * mod;
    const step = (((rem - x) / gcd) * s) % (mod / gcd);
    x = ((x + m * step) % lcm + lcm) % lcm;
    m = lcm;
  }
  return { x, modulus: m };
}

/* -------------------------------------------------------------------------- */
/*  SPEC-036 · Master Theorem Recurrence Solver                               */
/* -------------------------------------------------------------------------- */

export interface MasterTheoremResult {
  a: number;
  b: number;
  d: number;
  criticalExp: number;
  masterCase: 1 | 2 | 3;
  complexity: string;
  latex: string;
  explanation: string;
}

export function solveMasterTheorem(a: number, b: number, d: number): MasterTheoremResult | null {
  if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(d) || a < 1 || b <= 1 || d < 0) {
    return null;
  }
  const crit = Math.log(a) / Math.log(b);
  const eps = 1e-6;
  const critStr = Number.isInteger(Number(crit.toFixed(4)))
    ? String(Math.round(crit))
    : crit.toFixed(3);
  const dStr = Number.isInteger(d) ? String(d) : d.toFixed(2);

  if (d < crit - eps) {
    return {
      a,
      b,
      d,
      criticalExp: crit,
      masterCase: 1,
      complexity: `Θ(n^${critStr})`,
      latex: `T(n) = ${a}T(n/${b}) + \\Theta(n^{${dStr}}) \\implies \\Theta(n^{${critStr}})`,
      explanation: `Case 1 (leaf-heavy): log_${b}(${a}) ≈ ${critStr} > d = ${dStr}.`,
    };
  }
  if (Math.abs(d - crit) <= eps) {
    const nTerm = d === 0 ? '' : d === 1 ? 'n ' : `n^${dStr} `;
    const latexNTerm = d === 0 ? '' : d === 1 ? 'n' : `n^{${dStr}}`;
    return {
      a,
      b,
      d,
      criticalExp: crit,
      masterCase: 2,
      complexity: `Θ(${nTerm}log n)`,
      latex: `T(n) = ${a}T(n/${b}) + \\Theta(${latexNTerm || '1'}) \\implies \\Theta(${latexNTerm}\\log n)`,
      explanation: `Case 2 (balanced): log_${b}(${a}) = d = ${dStr}.`,
    };
  }
  const complexity = d === 0 ? 'Θ(1)' : d === 1 ? 'Θ(n)' : `Θ(n^${dStr})`;
  const latexOut = d === 0 ? '1' : d === 1 ? 'n' : `n^{${dStr}}`;
  return {
    a,
    b,
    d,
    criticalExp: crit,
    masterCase: 3,
    complexity,
    latex: `T(n) = ${a}T(n/${b}) + \\Theta(${latexOut}) \\implies \\Theta(${latexOut})`,
    explanation: `Case 3 (root-heavy): d = ${dStr} > log_${b}(${a}) ≈ ${critStr}.`,
  };
}

/* -------------------------------------------------------------------------- */
/*  SPEC-034 · Chemical Equation Balancer (Integer Nullspace)                 */
/* -------------------------------------------------------------------------- */

function parseChemFormulaCounts(formula: string): Record<string, number> | null {
  const s = formula.trim();
  if (!s) return null;
  const stack: Array<Record<string, number>> = [{}];
  let i = 0;

  while (i < s.length) {
    const ch = s[i];
    if (ch === '(' || ch === '[') {
      stack.push({});
      i++;
    } else if (ch === ')' || ch === ']') {
      if (stack.length <= 1) return null;
      i++;
      let numStr = '';
      while (i < s.length && s[i] >= '0' && s[i] <= '9') numStr += s[i++];
      const mult = numStr ? parseInt(numStr, 10) : 1;
      const top = stack.pop()!;
      const parent = stack[stack.length - 1];
      for (const [el, cnt] of Object.entries(top)) {
        parent[el] = (parent[el] || 0) + cnt * mult;
      }
    } else if (ch >= 'A' && ch <= 'Z') {
      let el = ch;
      i++;
      while (i < s.length && s[i] >= 'a' && s[i] <= 'z') el += s[i++];
      let numStr = '';
      while (i < s.length && s[i] >= '0' && s[i] <= '9') numStr += s[i++];
      const cnt = numStr ? parseInt(numStr, 10) : 1;
      const cur = stack[stack.length - 1];
      cur[el] = (cur[el] || 0) + cnt;
    } else {
      return null;
    }
  }
  return stack.length === 1 ? stack[0] : null;
}

function gcdInt(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export interface BalancedChemResult {
  balanced: string;
  latex: string;
  coefficients: number[];
}

export function balanceChemicalEquation(raw: string): BalancedChemResult | null {
  const sides = raw.split(/\s*(?:->|→|=>|=)\s*/);
  if (sides.length !== 2) return null;

  const reactants = sides[0].split(/\s*\+\s*/).map((s) => s.replace(/^\d+\s*/, '').trim()).filter(Boolean);
  const products = sides[1].split(/\s*\+\s*/).map((s) => s.replace(/^\d+\s*/, '').trim()).filter(Boolean);
  if (reactants.length === 0 || products.length === 0) return null;

  const species = [...reactants, ...products];
  const parsed = species.map(parseChemFormulaCounts);
  if (parsed.some((p) => !p)) return null;

  const elements = Array.from(
    new Set(parsed.flatMap((p) => Object.keys(p!)))
  );
  const rows = elements.length;
  const cols = species.length;

  // Build stoichiometric matrix M (rows x cols): reactants +, products -
  const mat: number[][] = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => {
      const cnt = parsed[c]![elements[r]] || 0;
      return c < reactants.length ? cnt : -cnt;
    })
  );

  // RREF over floating point with exact rational recovery
  let pivotRow = 0;
  const pivotCols: number[] = [];
  for (let c = 0; c < cols && pivotRow < rows; c++) {
    let maxRow = pivotRow;
    for (let r = pivotRow + 1; r < rows; r++) {
      if (Math.abs(mat[r][c]) > Math.abs(mat[maxRow][c])) maxRow = r;
    }
    if (Math.abs(mat[maxRow][c]) < 1e-10) continue;
    [mat[pivotRow], mat[maxRow]] = [mat[maxRow], mat[pivotRow]];
    const piv = mat[pivotRow][c];
    for (let j = c; j < cols; j++) mat[pivotRow][j] /= piv;
    for (let r = 0; r < rows; r++) {
      if (r === pivotRow) continue;
      const f = mat[r][c];
      if (Math.abs(f) < 1e-12) continue;
      for (let j = c; j < cols; j++) mat[r][j] -= f * mat[pivotRow][j];
    }
    pivotCols.push(c);
    pivotRow++;
  }

  const freeCols = Array.from({ length: cols }, (_, c) => c).filter((c) => !pivotCols.includes(c));
  if (freeCols.length !== 1) return null;

  const freeCol = freeCols[0];
  const vec = new Array<number>(cols).fill(0);
  vec[freeCol] = 1;
  for (let r = 0; r < pivotCols.length; r++) {
    vec[pivotCols[r]] = -mat[r][freeCol];
  }

  // Scale to smallest positive integers
  let bestScale = 1;
  for (let scale = 1; scale <= 120; scale++) {
    if (vec.every((v) => Math.abs(v * scale - Math.round(v * scale)) < 1e-5)) {
      bestScale = scale;
      break;
    }
  }

  let ints = vec.map((v) => Math.round(v * bestScale));
  if (ints.every((v) => v < 0)) ints = ints.map((v) => -v);
  if (ints.some((v) => v <= 0)) return null;

  const g = ints.reduce((acc, v) => gcdInt(acc, v), ints[0]);
  ints = ints.map((v) => v / g);

  const fmtTerm = (coef: number, formula: string) => (coef === 1 ? formula : `${coef}${formula}`);
  const fmtLatexFormula = (f: string) => f.replace(/(\d+)/g, '_$1');
  const fmtLatexTerm = (coef: number, formula: string) =>
    coef === 1 ? `\\mathrm{${fmtLatexFormula(formula)}}` : `${coef}\\,\\mathrm{${fmtLatexFormula(formula)}}`;

  const lhs = reactants.map((f, i) => fmtTerm(ints[i], f)).join(' + ');
  const rhs = products.map((f, i) => fmtTerm(ints[reactants.length + i], f)).join(' + ');
  const lhsLatex = reactants.map((f, i) => fmtLatexTerm(ints[i], f)).join(' + ');
  const rhsLatex = products.map((f, i) => fmtLatexTerm(ints[reactants.length + i], f)).join(' + ');

  return {
    balanced: `${lhs} -> ${rhs}`,
    latex: `${lhsLatex} \\rightarrow ${rhsLatex}`,
    coefficients: ints,
  };
}

/* -------------------------------------------------------------------------- */
/*  SPEC-033 · Lab Error Propagation Calculator                               */
/* -------------------------------------------------------------------------- */

export interface ErrorPropResult {
  value: number;
  uncertainty: number;
  relativePct: number;
  formatted: string;
}

/**
 * Propagates Gaussian uncertainty for a single-variable function f(x) at x ± dx
 * using central-difference derivative df/dx.
 */
export function propagateSingleVarError(
  expr: string,
  x: number,
  dx: number
): ErrorPropResult | null {
  const compiled = compileMathFn(expr);
  if (!compiled.fn || !Number.isFinite(x) || !Number.isFinite(dx) || dx < 0) return null;
  const fn = compiled.fn;
  const val = fn(x);
  if (!Number.isFinite(val)) return null;
  const h = Math.max(1e-6, Math.abs(x) * 1e-5);
  const deriv = (fn(x + h) - fn(x - h)) / (2 * h);
  if (!Number.isFinite(deriv)) return null;
  const uncertainty = Math.abs(deriv * dx);
  const relativePct = val !== 0 ? (uncertainty / Math.abs(val)) * 100 : 0;
  return {
    value: val,
    uncertainty,
    relativePct,
    formatted: `${val.toPrecision(5)} ± ${uncertainty.toPrecision(3)} (${relativePct.toFixed(2)}%)`,
  };
}
