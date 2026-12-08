/**
 * Safe, zero-eval recursive-descent numerical evaluator for plotting f(x).
 * Supports +, -, *, /, ^, unary minus, implicit multiplication (2x, 3sin(x)),
 * constants (pi, e), and standard math functions (sin, cos, tan, exp, ln, log, sqrt, abs, etc.).
 */

type Tok =
  | { type: 'num'; val: number }
  | { type: 'ident'; name: string }
  | { type: 'op'; op: string }
  | { type: 'lparen' }
  | { type: 'rparen' };

const FUNCS: Record<string, (v: number) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  exp: Math.exp,
  ln: Math.log,
  log: Math.log10,
  log2: Math.log2,
  sqrt: Math.sqrt,
  cbrt: Math.cbrt,
  abs: Math.abs,
  floor: Math.floor,
  ceil: Math.ceil,
  sign: Math.sign,
};

function tokenize(expr: string): Tok[] {
  const tokens: Tok[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      while (i < expr.length && /[0-9.]/.test(expr[i])) numStr += expr[i++];
      const val = Number(numStr);
      if (Number.isNaN(val)) throw new Error(`Invalid number: ${numStr}`);
      tokens.push({ type: 'num', val });
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let name = '';
      while (i < expr.length && /[a-zA-Z0-9]/.test(expr[i])) name += expr[i++];
      tokens.push({ type: 'ident', name: name.toLowerCase() });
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
    if ('+-*/^'.includes(ch)) {
      tokens.push({ type: 'op', op: ch });
      i++;
      continue;
    }
    throw new Error(`Unexpected character: ${ch}`);
  }

  // Insert implicit multiplication tokens (e.g. 2x -> 2 * x, x(x+1) -> x * (x+1), 2sin(x) -> 2 * sin(x))
  const out: Tok[] = [];
  for (let idx = 0; idx < tokens.length; idx++) {
    const cur = tokens[idx];
    const prev = out[out.length - 1];
    if (prev) {
      const prevIsVal =
        prev.type === 'num' ||
        prev.type === 'rparen' ||
        (prev.type === 'ident' && !(prev.name in FUNCS));
      const curStartsVal = cur.type === 'ident' || cur.type === 'lparen' || cur.type === 'num';
      if (prevIsVal && curStartsVal) {
        out.push({ type: 'op', op: '*' });
      }
    }
    out.push(cur);
  }
  return out;
}

export function compileMathFn(expr: string): { fn: ((x: number) => number) | null; error?: string } {
  const trimmed = expr.trim();
  if (!trimmed) return { fn: null, error: 'Empty expression' };

  let tokens: Tok[];
  try {
    tokens = tokenize(trimmed);
  } catch (err) {
    return { fn: null, error: err instanceof Error ? err.message : 'Parse error' };
  }

  const evaluate = (xVal: number): number => {
    let pos = 0;

    const parseAdd = (): number => {
      let left = parseMul();
      while (pos < tokens.length) {
        const t = tokens[pos];
        if (t.type === 'op' && (t.op === '+' || t.op === '-')) {
          pos++;
          const right = parseMul();
          left = t.op === '+' ? left + right : left - right;
        } else {
          break;
        }
      }
      return left;
    };

    const parseMul = (): number => {
      let left = parseUnary();
      while (pos < tokens.length) {
        const t = tokens[pos];
        if (t.type === 'op' && (t.op === '*' || t.op === '/')) {
          pos++;
          const right = parseUnary();
          left = t.op === '*' ? left * right : left / right;
        } else {
          break;
        }
      }
      return left;
    };

    const parseUnary = (): number => {
      const t = tokens[pos];
      if (t && t.type === 'op' && (t.op === '+' || t.op === '-')) {
        pos++;
        const v = parseUnary();
        return t.op === '-' ? -v : v;
      }
      return parsePow();
    };

    const parsePow = (): number => {
      const base = parsePrimary();
      const t = tokens[pos];
      if (t && t.type === 'op' && t.op === '^') {
        pos++;
        const exp = parseUnary();
        return Math.pow(base, exp);
      }
      return base;
    };

    const parsePrimary = (): number => {
      const t = tokens[pos];
      if (!t) throw new Error('Unexpected end of expression');

      if (t.type === 'num') {
        pos++;
        return t.val;
      }

      if (t.type === 'ident') {
        pos++;
        if (t.name === 'x') return xVal;
        if (t.name === 'pi') return Math.PI;
        if (t.name === 'e') return Math.E;
        if (t.name in FUNCS) {
          const next = tokens[pos];
          if (next && next.type === 'lparen') {
            pos++;
            const arg = parseAdd();
            const close = tokens[pos];
            if (!close || close.type !== 'rparen') throw new Error(`Missing ) after ${t.name}`);
            pos++;
            return FUNCS[t.name](arg);
          }
          return FUNCS[t.name](parseUnary());
        }
        throw new Error(`Unknown symbol: ${t.name}`);
      }

      if (t.type === 'lparen') {
        pos++;
        const val = parseAdd();
        const close = tokens[pos];
        if (!close || close.type !== 'rparen') throw new Error('Missing closing )');
        pos++;
        return val;
      }

      throw new Error('Invalid syntax');
    };

    const result = parseAdd();
    if (pos < tokens.length) throw new Error('Unexpected trailing token');
    return result;
  };

  // Validate syntax once on x = 1
  try {
    evaluate(1);
    return { fn: evaluate };
  } catch (err) {
    return { fn: null, error: err instanceof Error ? err.message : 'Syntax error' };
  }
}
