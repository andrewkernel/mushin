/**
 * Safe, zero-eval 1st-order ODE Slope Field & RK4 Trajectory Engine.
 * Evaluates dy/dx = f(x, y) via recursive descent and integrates solution curves
 * forward and backward from any initial condition (x0, y0).
 */

export interface OdePreset {
  id: string;
  label: string;
  expr: string;
  x0: number;
  y0: number;
  note: string;
}

export const ODE_PRESETS: OdePreset[] = [
  {
    id: 'logistic',
    label: 'Logistic Growth',
    expr: 'y * (1 - y / 3)',
    x0: -2,
    y0: 0.4,
    note: 'Carrying capacity K = 3; equilibria at y = 0 (unstable) and y = 3 (stable).',
  },
  {
    id: 'linear',
    label: 'Linear First-Order',
    expr: 'x - y',
    x0: -2,
    y0: 2,
    note: 'General solution y(x) = x - 1 + C·e^(-x) asymptotically approaches y = x - 1.',
  },
  {
    id: 'damped',
    label: 'Driven Damped',
    expr: 'cos(x) - 0.5 * y',
    x0: -3,
    y0: -1,
    note: 'Periodic forcing balanced by linear damping converges to a steady-state oscillation.',
  },
  {
    id: 'autonomous',
    label: 'Bistable Equilibrium',
    expr: '0.4 * (y^2 - 1)',
    x0: -2,
    y0: 0.2,
    note: 'Stable attractor at y = -1, unstable repellor at y = +1.',
  },
];

export interface OdeBounds {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export interface SlopeSegment {
  x: number;
  y: number;
  slope: number;
  dx: number;
  dy: number;
}

export interface OdePoint {
  x: number;
  y: number;
}

type Token =
  | { type: 'num'; val: number }
  | { type: 'id'; val: string }
  | { type: 'op'; val: string }
  | { type: 'lparen' }
  | { type: 'rparen' };

function tokenizeOde(raw: string): Token[] | null {
  const s = raw.replace(/\s+/g, '');
  if (!s) return null;
  const tokens: Token[] = [];
  let i = 0;

  while (i < s.length) {
    const ch = s[i];
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let j = i;
      while (j < s.length && ((s[j] >= '0' && s[j] <= '9') || s[j] === '.')) j++;
      const num = Number(s.slice(i, j));
      if (!Number.isFinite(num)) return null;
      tokens.push({ type: 'num', val: num });
      i = j;
      continue;
    }
    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z')) {
      let j = i;
      while (j < s.length && ((s[j] >= 'a' && s[j] <= 'z') || (s[j] >= 'A' && s[j] <= 'Z'))) j++;
      tokens.push({ type: 'id', val: s.slice(i, j).toLowerCase() });
      i = j;
      continue;
    }
    if ('+-*/^'.includes(ch)) {
      tokens.push({ type: 'op', val: ch });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }
    return null;
  }

  // Insert implicit multiplication (e.g. 2x, 3y, x(y+1), (x+1)(y-1))
  const out: Token[] = [];
  const fnNames = new Set(['sin', 'cos', 'tan', 'exp', 'ln', 'log', 'sqrt', 'abs']);
  for (let k = 0; k < tokens.length; k++) {
    const cur = tokens[k];
    const prev = out[out.length - 1];
    if (prev) {
      const prevIsVal =
        prev.type === 'num' ||
        prev.type === 'rparen' ||
        (prev.type === 'id' && !fnNames.has(prev.val));
      const curStartsVal = cur.type === 'id' || cur.type === 'lparen' || cur.type === 'num';
      if (prevIsVal && curStartsVal) {
        out.push({ type: 'op', val: '*' });
      }
    }
    out.push(cur);
  }
  return out;
}

type AstNode = (x: number, y: number) => number;

export function compileOdeFn(expr: string): AstNode | null {
  const tokens = tokenizeOde(expr);
  if (!tokens || tokens.length === 0) return null;
  let pos = 0;

  const peek = () => tokens[pos];
  const next = () => tokens[pos++];

  function parseExpr(): AstNode | null {
    let left = parseTerm();
    if (!left) return null;
    while (peek()?.type === 'op' && ((peek() as { val: string }).val === '+' || (peek() as { val: string }).val === '-')) {
      const op = (next() as { val: string }).val;
      const right = parseTerm();
      if (!right) return null;
      const l: AstNode = left;
      const r: AstNode = right;
      left = op === '+' ? (x, y) => l(x, y) + r(x, y) : (x, y) => l(x, y) - r(x, y);
    }
    return left;
  }

  function parseTerm(): AstNode | null {
    let left = parsePower();
    if (!left) return null;
    while (peek()?.type === 'op' && ((peek() as { val: string }).val === '*' || (peek() as { val: string }).val === '/')) {
      const op = (next() as { val: string }).val;
      const right = parsePower();
      if (!right) return null;
      const l: AstNode = left;
      const r: AstNode = right;
      left = op === '*' ? (x, y) => l(x, y) * r(x, y) : (x, y) => l(x, y) / r(x, y);
    }
    return left;
  }

  function parsePower(): AstNode | null {
    const base = parseUnary();
    if (!base) return null;
    if (peek()?.type === 'op' && (peek() as { val: string }).val === '^') {
      next();
      const exp = parsePower();
      if (!exp) return null;
      return (x, y) => Math.pow(base(x, y), exp(x, y));
    }
    return base;
  }

  function parseUnary(): AstNode | null {
    if (peek()?.type === 'op' && (peek() as { val: string }).val === '-') {
      next();
      const inner = parseUnary();
      if (!inner) return null;
      return (x, y) => -inner(x, y);
    }
    if (peek()?.type === 'op' && (peek() as { val: string }).val === '+') {
      next();
      return parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): AstNode | null {
    const t = peek();
    if (!t) return null;
    if (t.type === 'num') {
      next();
      const v = t.val;
      return () => v;
    }
    if (t.type === 'id') {
      next();
      if (t.val === 'x') return (x) => x;
      if (t.val === 'y') return (_x, y) => y;
      if (t.val === 'pi') return () => Math.PI;
      if (t.val === 'e') return () => Math.E;
      if (peek()?.type === 'lparen') {
        next();
        const arg = parseExpr();
        if (!arg || peek()?.type !== 'rparen') return null;
        next();
        switch (t.val) {
          case 'sin':
            return (x, y) => Math.sin(arg(x, y));
          case 'cos':
            return (x, y) => Math.cos(arg(x, y));
          case 'tan':
            return (x, y) => Math.tan(arg(x, y));
          case 'exp':
            return (x, y) => Math.exp(arg(x, y));
          case 'ln':
          case 'log':
            return (x, y) => Math.log(arg(x, y));
          case 'sqrt':
            return (x, y) => Math.sqrt(arg(x, y));
          case 'abs':
            return (x, y) => Math.abs(arg(x, y));
          default:
            return null;
        }
      }
      return null;
    }
    if (t.type === 'lparen') {
      next();
      const inner = parseExpr();
      if (!inner || peek()?.type !== 'rparen') return null;
      next();
      return inner;
    }
    return null;
  }

  const root = parseExpr();
  if (!root || pos !== tokens.length) return null;
  return root;
}

export function computeSlopeField(
  fn: AstNode,
  bounds: OdeBounds,
  cols = 15,
  rows = 11
): SlopeSegment[] {
  const segments: SlopeSegment[] = [];
  const stepX = (bounds.xMax - bounds.xMin) / Math.max(1, cols - 1);
  const stepY = (bounds.yMax - bounds.yMin) / Math.max(1, rows - 1);

  for (let r = 0; r < rows; r++) {
    const y = bounds.yMin + r * stepY;
    for (let c = 0; c < cols; c++) {
      const x = bounds.xMin + c * stepX;
      const slope = fn(x, y);
      if (!Number.isFinite(slope)) continue;
      const norm = Math.hypot(1, slope);
      segments.push({
        x,
        y,
        slope,
        dx: 1 / norm,
        dy: slope / norm,
      });
    }
  }
  return segments;
}

export function integrateRk4Bidirectional(
  fn: AstNode,
  x0: number,
  y0: number,
  bounds: OdeBounds,
  step = 0.05,
  maxSteps = 220
): OdePoint[] {
  const yLimit = Math.max(Math.abs(bounds.yMin), Math.abs(bounds.yMax)) * 2.5;

  const march = (h: number): OdePoint[] => {
    const pts: OdePoint[] = [];
    let x = x0;
    let y = y0;
    for (let i = 0; i < maxSteps; i++) {
      const k1 = fn(x, y);
      const k2 = fn(x + h / 2, y + (h * k1) / 2);
      const k3 = fn(x + h / 2, y + (h * k2) / 2);
      const k4 = fn(x + h, y + h * k3);
      if (!Number.isFinite(k1) || !Number.isFinite(k2) || !Number.isFinite(k3) || !Number.isFinite(k4)) {
        break;
      }
      x += h;
      y += (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
      if (!Number.isFinite(y) || Math.abs(y) > yLimit || x < bounds.xMin - 0.1 || x > bounds.xMax + 0.1) {
        break;
      }
      pts.push({ x, y });
    }
    return pts;
  };

  const backward = march(-Math.abs(step)).reverse();
  const forward = march(Math.abs(step));
  return [...backward, { x: x0, y: y0 }, ...forward];
}
