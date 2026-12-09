/**
 * 100% Offline Physics & Engineering Dimensional Analysis Checker.
 * Base SI vector: [M (mass), L (length), T (time), I (current), K (temp), N (moles)].
 */

export type DimVec = [number, number, number, number, number, number];

export interface DimSymbolDef {
  symbol: string;
  name: string;
  dim: DimVec;
}

export const DIM_SYMBOLS: Record<string, DimSymbolDef> = {
  // SI units & common physics variables
  m: { symbol: 'm', name: 'Mass (kg)', dim: [1, 0, 0, 0, 0, 0] },
  kg: { symbol: 'kg', name: 'Kilogram', dim: [1, 0, 0, 0, 0, 0] },
  L: { symbol: 'L', name: 'Length (m)', dim: [0, 1, 0, 0, 0, 0] },
  x: { symbol: 'x', name: 'Position (m)', dim: [0, 1, 0, 0, 0, 0] },
  h: { symbol: 'h', name: 'Height (m)', dim: [0, 1, 0, 0, 0, 0] },
  r: { symbol: 'r', name: 'Radius (m)', dim: [0, 1, 0, 0, 0, 0] },
  t: { symbol: 't', name: 'Time (s)', dim: [0, 0, 1, 0, 0, 0] },
  s: { symbol: 's', name: 'Second', dim: [0, 0, 1, 0, 0, 0] },
  v: { symbol: 'v', name: 'Velocity (m/s)', dim: [0, 1, -1, 0, 0, 0] },
  c: { symbol: 'c', name: 'Speed of light', dim: [0, 1, -1, 0, 0, 0] },
  a: { symbol: 'a', name: 'Acceleration (m/s²)', dim: [0, 1, -2, 0, 0, 0] },
  g: { symbol: 'g', name: 'Gravity (m/s²)', dim: [0, 1, -2, 0, 0, 0] },
  A: { symbol: 'A', name: 'Area (m²)', dim: [0, 2, 0, 0, 0, 0] },
  V: { symbol: 'V', name: 'Volume (m³)', dim: [0, 3, 0, 0, 0, 0] },
  rho: { symbol: 'ρ', name: 'Density (kg/m³)', dim: [1, -3, 0, 0, 0, 0] },
  p: { symbol: 'p', name: 'Momentum (kg·m/s)', dim: [1, 1, -1, 0, 0, 0] },
  F: { symbol: 'F', name: 'Force (N)', dim: [1, 1, -2, 0, 0, 0] },
  N: { symbol: 'N', name: 'Newton', dim: [1, 1, -2, 0, 0, 0] },
  E: { symbol: 'E', name: 'Energy (J)', dim: [1, 2, -2, 0, 0, 0] },
  K: { symbol: 'K', name: 'Kinetic Energy (J)', dim: [1, 2, -2, 0, 0, 0] },
  U: { symbol: 'U', name: 'Potential Energy (J)', dim: [1, 2, -2, 0, 0, 0] },
  W: { symbol: 'W', name: 'Work (J)', dim: [1, 2, -2, 0, 0, 0] },
  J: { symbol: 'J', name: 'Joule', dim: [1, 2, -2, 0, 0, 0] },
  P: { symbol: 'P', name: 'Pressure (Pa)', dim: [1, -1, -2, 0, 0, 0] },
  Pa: { symbol: 'Pa', name: 'Pascal', dim: [1, -1, -2, 0, 0, 0] },
  Power: { symbol: 'Power', name: 'Power (W)', dim: [1, 2, -3, 0, 0, 0] },
  f: { symbol: 'f', name: 'Frequency (Hz)', dim: [0, 0, -1, 0, 0, 0] },
  Hz: { symbol: 'Hz', name: 'Hertz', dim: [0, 0, -1, 0, 0, 0] },
  omega: { symbol: 'ω', name: 'Angular freq (rad/s)', dim: [0, 0, -1, 0, 0, 0] },
  I: { symbol: 'I', name: 'Current (A)', dim: [0, 0, 0, 1, 0, 0] },
  q: { symbol: 'q', name: 'Charge (C)', dim: [0, 0, 1, 1, 0, 0] },
  Volt: { symbol: 'Volt', name: 'Voltage (V)', dim: [1, 2, -3, -1, 0, 0] },
  R: { symbol: 'R', name: 'Resistance (Ω)', dim: [1, 2, -3, -2, 0, 0] },
  C: { symbol: 'C', name: 'Capacitance (F)', dim: [-1, -2, 4, 2, 0, 0] },
  T: { symbol: 'T', name: 'Temperature (K)', dim: [0, 0, 0, 0, 1, 0] },
  n: { symbol: 'n', name: 'Moles (mol)', dim: [0, 0, 0, 0, 0, 1] },
  Rgas: { symbol: 'Rgas', name: 'Gas constant', dim: [1, 2, -2, 0, -1, -1] },
  k: { symbol: 'k', name: 'Spring const (N/m)', dim: [1, 0, -2, 0, 0, 0] },
  hbar: { symbol: 'ℏ', name: 'Reduced Planck (J·s)', dim: [1, 2, -1, 0, 0, 0] },
};

const DIM_LABELS = ['M', 'L', 'T', 'I', 'Θ', 'N'];

export function formatDimVec(v: DimVec): string {
  const parts: string[] = [];
  for (let i = 0; i < 6; i++) {
    if (Math.abs(v[i]) > 1e-6) {
      const exp = Number.isInteger(v[i]) ? String(v[i]) : Number(v[i].toFixed(2)).toString();
      parts.push(v[i] === 1 ? DIM_LABELS[i] : `${DIM_LABELS[i]}^${exp}`);
    }
  }
  return parts.length > 0 ? `[${parts.join(' · ')}]` : '[1] (dimensionless)';
}

function addVec(a: DimVec, b: DimVec, sign = 1): DimVec {
  return [
    a[0] + sign * b[0],
    a[1] + sign * b[1],
    a[2] + sign * b[2],
    a[3] + sign * b[3],
    a[4] + sign * b[4],
    a[5] + sign * b[5],
  ];
}

function scaleVec(a: DimVec, s: number): DimVec {
  return [a[0] * s, a[1] * s, a[2] * s, a[3] * s, a[4] * s, a[5] * s];
}

export function evalDimensionExpr(raw: string): { dim: DimVec | null; error?: string } {
  const s = raw.trim();
  if (!s) return { dim: null, error: 'Empty expression' };

  // Tokenize: identifiers, numbers, *, /, ^, (, ), sqrt
  const tokens: string[] = [];
  const rx = /sqrt|[A-Za-z_][A-Za-z0-9_]*|\d+(?:\.\d+)?|[*/^()]/g;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(s)) !== null) tokens.push(m[0]);
  if (tokens.length === 0) return { dim: null, error: 'Unrecognized expression' };

  let pos = 0;
  const parseMul = (): DimVec => {
    let left = parsePow();
    while (pos < tokens.length && (tokens[pos] === '*' || tokens[pos] === '/')) {
      const op = tokens[pos++];
      const right = parsePow();
      left = addVec(left, right, op === '*' ? 1 : -1);
    }
    return left;
  };

  const parsePow = (): DimVec => {
    const base = parseAtom();
    if (pos < tokens.length && tokens[pos] === '^') {
      pos++;
      let sign = 1;
      if (tokens[pos] === '-') {
        sign = -1;
        pos++;
      }
      const numTok = tokens[pos++];
      const exp = parseFloat(numTok);
      if (!Number.isFinite(exp)) throw new Error(`Expected numeric exponent after ^`);
      return scaleVec(base, sign * exp);
    }
    return base;
  };

  const parseAtom = (): DimVec => {
    const tok = tokens[pos++];
    if (!tok) throw new Error('Unexpected end of expression');
    if (tok === 'sqrt') {
      if (tokens[pos] !== '(') throw new Error('Expected ( after sqrt');
      pos++;
      const inner = parseMul();
      if (tokens[pos] !== ')') throw new Error('Missing ) after sqrt');
      pos++;
      return scaleVec(inner, 0.5);
    }
    if (tok === '(') {
      const inner = parseMul();
      if (tokens[pos] !== ')') throw new Error('Missing closing )');
      pos++;
      return inner;
    }
    if (/^\d/.test(tok)) {
      return [0, 0, 0, 0, 0, 0]; // Pure dimensionless constant
    }
    const def = DIM_SYMBOLS[tok];
    if (!def) throw new Error(`Unknown physical quantity "${tok}"`);
    return [...def.dim];
  };

  try {
    const dim = parseMul();
    if (pos < tokens.length) return { dim: null, error: `Unexpected token "${tokens[pos]}"` };
    return { dim };
  } catch (err) {
    return { dim: null, error: err instanceof Error ? err.message : 'Parse error' };
  }
}

export interface DimCheckResult {
  lhs: string;
  rhs: string;
  lhsDim: string;
  rhsDim: string;
  consistent: boolean;
  error?: string;
}

export function checkDimensionalConsistency(equation: string): DimCheckResult {
  const parts = equation.split('=');
  if (parts.length !== 2) {
    return {
      lhs: equation,
      rhs: '',
      lhsDim: '—',
      rhsDim: '—',
      consistent: false,
      error: 'Enter an equation with "=" (e.g. E = m * c^2 or v = sqrt(2 * g * h))',
    };
  }
  const lhs = parts[0].trim();
  const rhs = parts[1].trim();
  const l = evalDimensionExpr(lhs);
  const r = evalDimensionExpr(rhs);
  if (l.error || !l.dim) {
    return { lhs, rhs, lhsDim: 'Error', rhsDim: r.dim ? formatDimVec(r.dim) : '—', consistent: false, error: l.error };
  }
  if (r.error || !r.dim) {
    return { lhs, rhs, lhsDim: formatDimVec(l.dim), rhsDim: 'Error', consistent: false, error: r.error };
  }
  const consistent = l.dim.every((v, i) => Math.abs(v - r.dim![i]) < 1e-6);
  return {
    lhs,
    rhs,
    lhsDim: formatDimVec(l.dim),
    rhsDim: formatDimVec(r.dim),
    consistent,
  };
}
