import { detectStemLectureExpression } from './stemLectureParser';

export interface MathSuggestion {
  label: string;
  latex: string;
  rawReplacement: string;
}

export interface MathMatch {
  start: number;
  end: number;
  raw: string;
  suggestions: MathSuggestion[];
}

/* -------------------------------------------------------------------------- */
/*  Symbol & Function Tables                                                  */
/* -------------------------------------------------------------------------- */

const GREEK_MAP: Record<string, string> = {
  alpha: '\\alpha',
  beta: '\\beta',
  gamma: '\\gamma',
  delta: '\\delta',
  epsilon: '\\epsilon',
  varepsilon: '\\varepsilon',
  zeta: '\\zeta',
  eta: '\\eta',
  theta: '\\theta',
  iota: '\\iota',
  kappa: '\\kappa',
  lambda: '\\lambda',
  mu: '\\mu',
  nu: '\\nu',
  xi: '\\xi',
  pi: '\\pi',
  rho: '\\rho',
  sigma: '\\sigma',
  tau: '\\tau',
  phi: '\\phi',
  varphi: '\\varphi',
  chi: '\\chi',
  psi: '\\psi',
  omega: '\\omega',
  Gamma: '\\Gamma',
  Delta: '\\Delta',
  Theta: '\\Theta',
  Lambda: '\\Lambda',
  Pi: '\\Pi',
  Sigma: '\\Sigma',
  Phi: '\\Phi',
  Psi: '\\Psi',
  Omega: '\\Omega',
  infty: '\\infty',
  inf: '\\infty',
  infinity: '\\infty',
  nabla: '\\nabla',
  partial: '\\partial',
  pm: '\\pm',
  times: '\\times',
  cdot: '\\cdot',
  approx: '\\approx',
  neq: '\\neq',
  leq: '\\leq',
  geq: '\\geq',
  to: '\\to',
  iff: '\\iff',
  forall: '\\forall',
  exists: '\\exists',
  in: '\\in',
};

const TRIG_AND_STD_FUNCS: Record<string, string> = {
  sin: '\\sin',
  cos: '\\cos',
  tan: '\\tan',
  cot: '\\cot',
  sec: '\\sec',
  csc: '\\csc',
  arcsin: '\\arcsin',
  arccos: '\\arccos',
  arctan: '\\arctan',
  sinh: '\\sinh',
  cosh: '\\cosh',
  tanh: '\\tanh',
  ln: '\\ln',
  log: '\\log',
  exp: '\\exp',
  det: '\\det',
  max: '\\max',
  min: '\\min',
  sup: '\\sup',
  arg: '\\arg',
  deg: '\\deg',
  dim: '\\dim',
  ker: '\\ker',
  gcd: '\\gcd',
};

const SPECIAL_FUNCS = new Set(['sqrt', 'root', 'abs', 'int', 'sum', 'prod', 'lim', 'vec', 'hat', 'bar']);

const ALL_KNOWN_MATH_WORDS = new Set([
  ...Object.keys(GREEK_MAP),
  ...Object.keys(TRIG_AND_STD_FUNCS),
  ...Array.from(SPECIAL_FUNCS),
  'dx',
  'dy',
  'dz',
  'dt',
  'du',
  'dv',
  'dr',
  'ds',
  'dtheta',
]);

/* -------------------------------------------------------------------------- */
/*  Tokenizer & Recursive-Descent AST Parser                                  */
/* -------------------------------------------------------------------------- */

type TokenType =
  | 'number'
  | 'ident'
  | 'command'
  | 'op'
  | 'lparen'
  | 'rparen'
  | 'lbracket'
  | 'rbracket'
  | 'lbrace'
  | 'rbrace'
  | 'comma'
  | 'pipe'
  | 'eof';

interface Token {
  type: TokenType;
  value: string;
  start: number;
  end: number;
}

function tokenizeMath(input: string): Token[] | null {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Multi-character operators
    const three = input.slice(i, i + 3);
    if (three === '<=>' || three === '+/-') {
      tokens.push({ type: 'op', value: three, start: i, end: i + 3 });
      i += 3;
      continue;
    }
    const two = input.slice(i, i + 2);
    if (['<=', '>=', '!=', '->', '=>', '..', '+-'].includes(two)) {
      tokens.push({ type: 'op', value: two, start: i, end: i + 2 });
      i += 2;
      continue;
    }

    // Backslash LaTeX command
    if (ch === '\\') {
      const m = input.slice(i).match(/^\\([a-zA-Z]+)/);
      if (m) {
        tokens.push({ type: 'command', value: m[1], start: i, end: i + m[0].length });
        i += m[0].length;
        continue;
      }
      return null;
    }

    // Number (integer or decimal)
    if (/\d/.test(ch) || (ch === '.' && /\d/.test(input[i + 1] || ''))) {
      const m = input.slice(i).match(/^\d+(?:\.\d+)?|\.\d+/);
      if (m) {
        tokens.push({ type: 'number', value: m[0], start: i, end: i + m[0].length });
        i += m[0].length;
        continue;
      }
    }

    // Identifier
    if (/[a-zA-Z]/.test(ch)) {
      const m = input.slice(i).match(/^[a-zA-Z]+/);
      if (m) {
        tokens.push({ type: 'ident', value: m[0], start: i, end: i + m[0].length });
        i += m[0].length;
        continue;
      }
    }

    // Grouping & delimiters
    if (ch === '(') {
      tokens.push({ type: 'lparen', value: '(', start: i, end: i + 1 });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ')', start: i, end: i + 1 });
      i++;
      continue;
    }
    if (ch === '[') {
      tokens.push({ type: 'lbracket', value: '[', start: i, end: i + 1 });
      i++;
      continue;
    }
    if (ch === ']') {
      tokens.push({ type: 'rbracket', value: ']', start: i, end: i + 1 });
      i++;
      continue;
    }
    if (ch === '{') {
      tokens.push({ type: 'lbrace', value: '{', start: i, end: i + 1 });
      i++;
      continue;
    }
    if (ch === '}') {
      tokens.push({ type: 'rbrace', value: '}', start: i, end: i + 1 });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma', value: ',', start: i, end: i + 1 });
      i++;
      continue;
    }
    if (ch === '|') {
      tokens.push({ type: 'pipe', value: '|', start: i, end: i + 1 });
      i++;
      continue;
    }

    // Single-character operators
    if ('+-*/^_=<>!\''.includes(ch)) {
      tokens.push({ type: 'op', value: ch, start: i, end: i + 1 });
      i++;
      continue;
    }

    // Unrecognized character
    return null;
  }

  tokens.push({ type: 'eof', value: '', start: input.length, end: input.length });
  return tokens;
}

type AstNode =
  | { type: 'number'; value: string }
  | { type: 'ident'; name: string }
  | { type: 'command'; name: string }
  | { type: 'group'; inner: AstNode; bracket: '(' | '[' | '|' }
  | { type: 'unary'; op: string; arg: AstNode }
  | { type: 'postfix'; op: string; arg: AstNode }
  | { type: 'binary'; op: string; left: AstNode; right: AstNode; implicit?: boolean }
  | { type: 'power'; base: AstNode; exp: AstNode }
  | { type: 'subscript'; base: AstNode; sub: AstNode }
  | { type: 'call'; name: string; args: AstNode[] }
  | { type: 'range'; lo: AstNode; hi: AstNode }
  | { type: 'calculus'; kind: 'lim' | 'int' | 'sum' | 'prod'; spec: AstNode[]; body?: AstNode };

class MathRecursiveParser {
  private pos = 0;

  constructor(private readonly tokens: Token[]) {}

  private peek(offset = 0): Token {
    return this.tokens[Math.min(this.pos + offset, this.tokens.length - 1)];
  }

  private next(): Token {
    const tok = this.peek();
    if (this.pos < this.tokens.length - 1) this.pos++;
    return tok;
  }

  private matchOp(...ops: string[]): Token | null {
    const tok = this.peek();
    if (tok.type === 'op' && ops.includes(tok.value)) {
      return this.next();
    }
    return null;
  }

  parse(): AstNode | null {
    if (this.peek().type === 'eof') return null;
    const node = this.parseRelation();
    if (!node || this.peek().type !== 'eof') return null;
    return node;
  }

  private parseRelation(): AstNode | null {
    let left = this.parseRange();
    if (!left) return null;

    while (true) {
      const op = this.matchOp('=', '<', '>', '<=', '>=', '!=', '->', '=>', '<=>');
      if (!op) break;
      const right = this.parseRange();
      if (!right) return null;
      left = { type: 'binary', op: op.value, left, right };
    }
    return left;
  }

  private parseRange(): AstNode | null {
    const left = this.parseAdditive();
    if (!left) return null;

    if (this.matchOp('..')) {
      const right = this.parseAdditive();
      if (!right) return null;
      return { type: 'range', lo: left, hi: right };
    }
    return left;
  }

  private parseAdditive(): AstNode | null {
    let left = this.parseMultiplicative();
    if (!left) return null;

    while (true) {
      const op = this.matchOp('+', '-', '+-', '+/-');
      if (!op) break;
      const right = this.parseMultiplicative();
      if (!right) return null;
      left = { type: 'binary', op: op.value, left, right };
    }
    return left;
  }

  private canStartImplicitMul(tok: Token): boolean {
    return (
      tok.type === 'ident' ||
      tok.type === 'command' ||
      tok.type === 'lparen' ||
      tok.type === 'lbracket'
    );
  }

  private parseMultiplicative(): AstNode | null {
    let left = this.parseUnary();
    if (!left) return null;

    while (true) {
      const op = this.matchOp('*', '/');
      if (op) {
        const right = this.parseUnary();
        if (!right) return null;
        left = { type: 'binary', op: op.value, left, right };
        continue;
      }

      // Implicit multiplication: e.g. 2x, 2(x+1), (a+b)(c+d), x sin(x)
      if (this.canStartImplicitMul(this.peek())) {
        const right = this.parseUnary();
        if (!right) return null;
        left = { type: 'binary', op: '*', left, right, implicit: true };
        continue;
      }

      break;
    }
    return left;
  }

  private parseUnary(): AstNode | null {
    const op = this.matchOp('+', '-', '+-', '+/-');
    if (op) {
      const arg = this.parseUnary();
      if (!arg) return null;
      return { type: 'unary', op: op.value, arg };
    }
    return this.parsePower();
  }

  private parsePower(): AstNode | null {
    let base = this.parsePostfix();
    if (!base) return null;

    while (true) {
      const op = this.matchOp('^', '_');
      if (!op) break;
      const right = this.parseUnary();
      if (!right) return null;
      base = op.value === '^' ? { type: 'power', base, exp: right } : { type: 'subscript', base, sub: right };
    }
    return base;
  }

  private parsePostfix(): AstNode | null {
    let node = this.parsePrimary();
    if (!node) return null;

    while (true) {
      const op = this.matchOp('!', '\'');
      if (!op) break;
      node = { type: 'postfix', op: op.value, arg: node };
    }
    return node;
  }

  private parseArgList(closeType: 'rparen' | 'rbrace'): AstNode[] | null {
    const args: AstNode[] = [];
    if (this.peek().type === closeType) {
      this.next();
      return args;
    }
    while (true) {
      const arg = this.parseRelation();
      if (!arg) return null;
      args.push(arg);
      if (this.peek().type === 'comma') {
        this.next();
        continue;
      }
      if (this.peek().type === closeType) {
        this.next();
        return args;
      }
      return null;
    }
  }

  private parsePrimary(): AstNode | null {
    const tok = this.peek();

    if (tok.type === 'number') {
      this.next();
      return { type: 'number', value: tok.value };
    }

    if (tok.type === 'command') {
      this.next();
      return { type: 'command', name: tok.value };
    }

    if (tok.type === 'lparen') {
      this.next();
      const inner = this.parseRelation();
      if (!inner || this.peek().type !== 'rparen') return null;
      this.next();
      return { type: 'group', inner, bracket: '(' };
    }

    if (tok.type === 'lbracket') {
      this.next();
      const inner = this.parseRelation();
      if (!inner || this.peek().type !== 'rbracket') return null;
      this.next();
      return { type: 'group', inner, bracket: '[' };
    }

    if (tok.type === 'lbrace') {
      this.next();
      const inner = this.parseRelation();
      if (!inner || this.peek().type !== 'rbrace') return null;
      this.next();
      return { type: 'group', inner, bracket: '(' };
    }

    if (tok.type === 'pipe') {
      this.next();
      const inner = this.parseAdditive();
      if (!inner || this.peek().type !== 'pipe') return null;
      this.next();
      return { type: 'group', inner, bracket: '|' };
    }

    if (tok.type === 'ident') {
      this.next();
      const name = tok.value;
      const lower = name.toLowerCase();

      // Calculus prefix operators with parenthesized spec + optional trailing body:
      // e.g. lim(x->0) sin(x)/x, sum(i=1..n) i^2, int(0..1, x^2), int(x^2)
      if ((lower === 'lim' || lower === 'int' || lower === 'sum' || lower === 'prod') && this.peek().type === 'lparen') {
        this.next(); // consume '('
        const spec = this.parseArgList('rparen');
        if (!spec || spec.length === 0) return null;

        let body: AstNode | undefined;
        // For lim/sum/prod (with 1 spec arg), parse an optional following body expression if present
        const nextTok = this.peek();
        if (
          (lower === 'lim' || lower === 'sum' || lower === 'prod') &&
          spec.length === 1 &&
          nextTok.type !== 'eof' &&
          nextTok.type !== 'rparen' &&
          nextTok.type !== 'rbracket' &&
          nextTok.type !== 'comma' &&
          !(nextTok.type === 'op' && ['=', '<', '>', '<=', '>=', '!=', '->', '=>', '<=>'].includes(nextTok.value))
        ) {
          const parsedBody = this.parseMultiplicative();
          if (parsedBody) body = parsedBody;
        }

        return {
          type: 'calculus',
          kind: lower as 'lim' | 'int' | 'sum' | 'prod',
          spec,
          body,
        };
      }

      // Function call: sqrt(x+1), sin(2*theta), f(x), root(3, x)
      if (this.peek().type === 'lparen') {
        const isKnownFunc = Boolean(TRIG_AND_STD_FUNCS[lower]) || SPECIAL_FUNCS.has(lower);
        const isSingleLetterFn = name.length === 1 && /^[fghpquvxyFGH]$/.test(name);
        if (isKnownFunc || isSingleLetterFn) {
          this.next(); // consume '('
          const args = this.parseArgList('rparen');
          if (!args || args.length === 0) return null;
          return { type: 'call', name, args };
        }
      }

      return { type: 'ident', name };
    }

    return null;
  }
}

/* -------------------------------------------------------------------------- */
/*  AST -> LaTeX Code Generator                                               */
/* -------------------------------------------------------------------------- */

function unwrapParens(node: AstNode): AstNode {
  if (node.type === 'group' && node.bracket === '(') {
    return unwrapParens(node.inner);
  }
  return node;
}

function isSimpleAtom(node: AstNode): boolean {
  return (
    node.type === 'number' ||
    node.type === 'ident' ||
    node.type === 'command' ||
    node.type === 'group' ||
    node.type === 'call'
  );
}

interface EmitOptions {
  trigPowerStyle?: 'infix' | 'postfix'; // \sin^{2}(x) vs \left(\sin(x)\right)^{2}
}

function emitLatex(node: AstNode, opts: EmitOptions = {}): string {
  const trigPowerStyle = opts.trigPowerStyle ?? 'infix';

  switch (node.type) {
    case 'number':
      return node.value;

    case 'command': {
      const mapped = GREEK_MAP[node.name] || GREEK_MAP[node.name.toLowerCase()];
      return mapped ?? `\\${node.name}`;
    }

    case 'ident': {
      const exact = GREEK_MAP[node.name];
      if (exact) return exact;
      const lower = node.name.toLowerCase();
      if (GREEK_MAP[lower]) return GREEK_MAP[lower];
      if (TRIG_AND_STD_FUNCS[lower]) return TRIG_AND_STD_FUNCS[lower];
      if (/^d[xyztruvs]$/.test(node.name)) {
        return `\\, d${node.name.slice(1)}`;
      }
      return node.name;
    }

    case 'group': {
      const inner = emitLatex(node.inner, opts);
      const hasTall = /\\frac|\\sum|\\int|\\prod|\\lim|\\sqrt/.test(inner);
      if (node.bracket === '|') {
        return hasTall ? `\\left| ${inner} \\right|` : `|${inner}|`;
      }
      if (node.bracket === '[') {
        return hasTall ? `\\left[ ${inner} \\right]` : `[${inner}]`;
      }
      return hasTall ? `\\left( ${inner} \\right)` : `(${inner})`;
    }

    case 'unary': {
      const arg = emitLatex(node.arg, opts);
      if (node.op === '+-' || node.op === '+/-') return `\\pm ${arg}`;
      return `${node.op}${arg}`;
    }

    case 'postfix': {
      const arg = emitLatex(node.arg, opts);
      return `${arg}${node.op}`;
    }

    case 'power': {
      // Idiomatic trig/log power: sin(2*theta)^2 -> \sin^{2}(2\theta)
      if (
        trigPowerStyle === 'infix' &&
        node.base.type === 'call' &&
        TRIG_AND_STD_FUNCS[node.base.name.toLowerCase()] &&
        node.base.name.toLowerCase() !== 'exp'
      ) {
        const fnTex = TRIG_AND_STD_FUNCS[node.base.name.toLowerCase()];
        const expTex = emitLatex(unwrapParens(node.exp), opts);
        const argsTex = node.base.args.map((a) => emitLatex(unwrapParens(a), opts)).join(', ');
        return `${fnTex}^{${expTex}}(${argsTex})`;
      }

      const expTex = emitLatex(unwrapParens(node.exp), opts);
      const baseTex =
        node.base.type === 'call' && trigPowerStyle === 'postfix'
          ? `\\left(${emitLatex(node.base, opts)}\\right)`
          : isSimpleAtom(node.base) || node.base.type === 'subscript'
            ? emitLatex(node.base, opts)
            : `\\left(${emitLatex(node.base, opts)}\\right)`;

      return `${baseTex}^{${expTex}}`;
    }

    case 'subscript': {
      const baseTex = emitLatex(node.base, opts);
      const subTex = emitLatex(unwrapParens(node.sub), opts);
      return `${baseTex}_{${subTex}}`;
    }

    case 'binary': {
      if (node.op === '/') {
        // Pull leading unary minus outside the fraction: (-x^2)/2 -> -\frac{x^{2}}{2}
        const rawLeft = unwrapParens(node.left);
        if (rawLeft.type === 'unary' && rawLeft.op === '-') {
          const num = emitLatex(unwrapParens(rawLeft.arg), opts);
          const den = emitLatex(unwrapParens(node.right), opts);
          return `-\\frac{${num}}{${den}}`;
        }
        const num = emitLatex(rawLeft, opts);
        const den = emitLatex(unwrapParens(node.right), opts);
        return `\\frac{${num}}{${den}}`;
      }

      if (node.op === '*') {
        const leftTex = emitLatex(node.left, opts);
        const rightTex = emitLatex(node.right, opts);
        const leftIsNum = node.left.type === 'number';
        const rightIsNum = node.right.type === 'number';

        // 2*theta -> 2\theta, 2*x -> 2x, 2*(x+1) -> 2(x+1), but 2*3 -> 2 \cdot 3
        if (leftIsNum && !rightIsNum) {
          return `${leftTex}${rightTex}`;
        }
        if (node.implicit) {
          return `${leftTex} ${rightTex}`.replace(/(\d)\s+([a-zA-Z\\(])/, '$1$2');
        }
        // Single-letter variables multiplied (e.g. 2*a*b -> 2ab)
        if (
          (node.left.type === 'ident' || (node.left.type === 'binary' && node.left.op === '*')) &&
          node.right.type === 'ident' &&
          node.right.name.length === 1 &&
          !GREEK_MAP[node.right.name]
        ) {
          return `${leftTex}${rightTex}`;
        }
        return `${leftTex} \\cdot ${rightTex}`;
      }

      const opMap: Record<string, string> = {
        '+': '+',
        '-': '-',
        '+-': '\\pm',
        '+/-': '\\pm',
        '=': '=',
        '<': '<',
        '>': '>',
        '<=': '\\leq',
        '>=': '\\geq',
        '!=': '\\neq',
        '->': '\\to',
        '=>': '\\Rightarrow',
        '<=>': '\\iff',
      };
      const opTex = opMap[node.op] ?? node.op;
      return `${emitLatex(node.left, opts)} ${opTex} ${emitLatex(node.right, opts)}`;
    }

    case 'call': {
      const lower = node.name.toLowerCase();
      if (lower === 'sqrt') {
        const inner = emitLatex(unwrapParens(node.args[0]), opts);
        return `\\sqrt{${inner}}`;
      }
      if (lower === 'root' && node.args.length >= 2) {
        const deg = emitLatex(unwrapParens(node.args[0]), opts);
        const inner = emitLatex(unwrapParens(node.args[1]), opts);
        return `\\sqrt[${deg}]{${inner}}`;
      }
      if (lower === 'abs') {
        const inner = emitLatex(unwrapParens(node.args[0]), opts);
        return `\\left| ${inner} \\right|`;
      }
      if (lower === 'vec' || lower === 'hat' || lower === 'bar') {
        const inner = emitLatex(unwrapParens(node.args[0]), opts);
        return `\\${lower}{${inner}}`;
      }
      const fnTex = TRIG_AND_STD_FUNCS[lower] ?? node.name;
      const argsTex = node.args.map((a) => emitLatex(unwrapParens(a), opts)).join(', ');
      return `${fnTex}(${argsTex})`;
    }

    case 'range': {
      return `${emitLatex(node.lo, opts)} \\dots ${emitLatex(node.hi, opts)}`;
    }

    case 'calculus': {
      if (node.kind === 'lim') {
        const sub = emitLatex(node.spec[0], opts);
        const bodyTex = node.body ? ` ${emitLatex(node.body, opts)}` : '';
        return `\\lim_{${sub}}${bodyTex}`;
      }

      if (node.kind === 'sum' || node.kind === 'prod') {
        const macro = node.kind === 'sum' ? '\\sum' : '\\prod';
        const first = node.spec[0];
        let boundsTex: string;
        // Expect i=1..n -> binary(=, i, range(1, n))
        if (first.type === 'binary' && first.op === '=' && first.right.type === 'range') {
          const v = emitLatex(first.left, opts);
          const lo = emitLatex(first.right.lo, opts);
          const hi = emitLatex(first.right.hi, opts);
          boundsTex = `_{${v}=${lo}}^{${hi}}`;
        } else if (first.type === 'range') {
          boundsTex = `_{${emitLatex(first.lo, opts)}}^{${emitLatex(first.hi, opts)}}`;
        } else {
          boundsTex = `_{${emitLatex(first, opts)}}`;
        }

        const inlineBody = node.spec.length >= 2 ? node.spec[1] : node.body;
        const bodyTex = inlineBody ? ` ${emitLatex(inlineBody, opts)}` : '';
        return `${macro}${boundsTex}${bodyTex}`;
      }

      // Integral: int(x^2) or int(0..1, x^2) or int(0..inf, e^(-x^2))
      if (node.spec.length >= 2 && node.spec[0].type === 'range') {
        const lo = emitLatex(node.spec[0].lo, opts);
        const hi = emitLatex(node.spec[0].hi, opts);
        const body = emitLatex(node.spec[1], opts);
        return `\\int_{${lo}}^{${hi}} ${body} \\, dx`;
      }
      const body = emitLatex(node.spec[0], opts);
      return `\\int ${body} \\, dx`;
    }
  }
}

/* -------------------------------------------------------------------------- */
/*  General Expression Converter (with Smart Alternates)                      */
/* -------------------------------------------------------------------------- */

function parseAst(raw: string): AstNode | null {
  const tokens = tokenizeMath(raw);
  if (!tokens) return null;
  const parser = new MathRecursiveParser(tokens);
  return parser.parse();
}

function hasTrigPower(node: AstNode): boolean {
  if (
    node.type === 'power' &&
    node.base.type === 'call' &&
    Boolean(TRIG_AND_STD_FUNCS[node.base.name.toLowerCase()]) &&
    node.base.name.toLowerCase() !== 'exp'
  ) {
    return true;
  }
  switch (node.type) {
    case 'group':
      return hasTrigPower(node.inner);
    case 'unary':
    case 'postfix':
      return hasTrigPower(node.arg);
    case 'binary':
      return hasTrigPower(node.left) || hasTrigPower(node.right);
    case 'power':
      return hasTrigPower(node.base) || hasTrigPower(node.exp);
    case 'subscript':
      return hasTrigPower(node.base) || hasTrigPower(node.sub);
    case 'call':
      return node.args.some(hasTrigPower);
    case 'calculus':
      return node.spec.some(hasTrigPower) || (node.body ? hasTrigPower(node.body) : false);
    default:
      return false;
  }
}

function astLabel(node: AstNode): string {
  switch (node.type) {
    case 'calculus':
      if (node.kind === 'lim') return 'Limit';
      if (node.kind === 'int') return node.spec.length >= 2 ? 'Definite integral' : 'Indefinite integral';
      if (node.kind === 'sum') return 'Summation';
      return 'Product';
    case 'call':
      if (node.name.toLowerCase() === 'sqrt' || node.name.toLowerCase() === 'root') return 'Radical';
      return 'Expression';
    case 'binary':
      if (node.op === '/') return 'Fraction';
      return 'Expression';
    case 'power':
      return 'Power';
    case 'subscript':
      return 'Subscript';
    case 'command':
      return 'Symbol';
    default:
      return 'Math';
  }
}

/**
 * Converts any arbitrary nested natural-math expression into 1–3 LaTeX
 * interpretations using the recursive-descent parser.
 */
export function convertExpressionToLatex(rawInput: string): MathSuggestion[] {
  const raw = rawInput.trim();
  if (!raw) return [];

  const ast = parseAst(raw);
  if (!ast) return [];

  const suggestions: MathSuggestion[] = [];
  const seen = new Set<string>();

  const pushUnique = (label: string, latex: string) => {
    const clean = latex.trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    suggestions.push({ label, latex: clean, rawReplacement: `$${clean}$` });
  };

  const primaryLatex = emitLatex(ast, { trigPowerStyle: 'infix' });

  // 1. Check classic structural ambiguity cases for primary + alternate labels

  // Case A: Compact Power + trailing +/- (e.g. x^2+4 -> x^{2} + 4 vs x^{2 + 4})
  // Only offer grouped exponent when there are no spaces around the +/- and base is not a trig call
  if (
    ast.type === 'binary' &&
    (ast.op === '+' || ast.op === '-') &&
    ast.left.type === 'power' &&
    ast.left.base.type !== 'call' &&
    !/\s/.test(raw) &&
    isSimpleAtom(ast.right)
  ) {
    const baseTex = emitLatex(ast.left.base);
    const exp1Tex = emitLatex(unwrapParens(ast.left.exp));
    const rightTex = emitLatex(ast.right);
    pushUnique('Standard', primaryLatex);
    pushUnique('Grouped exponent', `${baseTex}^{${exp1Tex} ${ast.op} ${rightTex}}`);
    return suggestions;
  }

  // Case B: Term + fraction (e.g. a+b/c -> a + \frac{b}{c} vs \frac{a + b}{c})
  if (
    ast.type === 'binary' &&
    (ast.op === '+' || ast.op === '-') &&
    ast.right.type === 'binary' &&
    ast.right.op === '/'
  ) {
    const aTex = emitLatex(ast.left);
    const bTex = emitLatex(unwrapParens(ast.right.left));
    const cTex = emitLatex(unwrapParens(ast.right.right));
    pushUnique('Term + fraction', primaryLatex);
    pushUnique('Combined numerator', `\\frac{${aTex} ${ast.op} ${bTex}}{${cTex}}`);
    return suggestions;
  }

  // Case C: Fraction of power (e.g. x^2/3 -> \frac{x^{2}}{3} vs x^{\frac{2}{3}})
  if (ast.type === 'binary' && ast.op === '/' && ast.left.type === 'power') {
    const baseTex = emitLatex(ast.left.base);
    const expTex = emitLatex(unwrapParens(ast.left.exp));
    const denTex = emitLatex(unwrapParens(ast.right));
    pushUnique('Fraction', primaryLatex);
    pushUnique('Fractional exponent', `${baseTex}^{\\frac{${expTex}}{${denTex}}}`);
    return suggestions;
  }

  // Case D: Subscript + trailing +/- (e.g. x_1+2 -> x_{1} + 2 vs x_{1 + 2})
  if (ast.type === 'binary' && (ast.op === '+' || ast.op === '-') && ast.left.type === 'subscript') {
    const baseTex = emitLatex(ast.left.base);
    const subTex = emitLatex(unwrapParens(ast.left.sub));
    const rightTex = emitLatex(ast.right);
    pushUnique('Standard', primaryLatex);
    pushUnique('Grouped subscript', `${baseTex}_{${subTex} ${ast.op} ${rightTex}}`);
    return suggestions;
  }

  // Case E: Explicit grouped exponent with +/-: x^(2+4) -> x^{2 + 4} vs x^{2} + 4
  if (
    ast.type === 'power' &&
    ast.exp.type === 'group' &&
    ast.exp.bracket === '(' &&
    ast.exp.inner.type === 'binary' &&
    (ast.exp.inner.op === '+' || ast.exp.inner.op === '-')
  ) {
    const baseTex = emitLatex(ast.base);
    const leftExp = emitLatex(ast.exp.inner.left);
    const rightExp = emitLatex(ast.exp.inner.right);
    pushUnique('Grouped exponent', primaryLatex);
    pushUnique('Split exponent', `${baseTex}^{${leftExp}} ${ast.exp.inner.op} ${rightExp}`);
    return suggestions;
  }

  // Case F: Exponential e^(...) -> e^{...} vs \exp(...)
  if (ast.type === 'power' && ast.base.type === 'ident' && ast.base.name === 'e') {
    const expInner = emitLatex(unwrapParens(ast.exp));
    pushUnique('Exponential', primaryLatex);
    if (expInner.length > 2) {
      const hasTall = /\\frac|\\sum|\\int/.test(expInner);
      pushUnique(
        'Exp notation',
        hasTall ? `\\exp\\left(${expInner}\\right)` : `\\exp(${expInner})`
      );
    }
    return suggestions;
  }

  // Case G: Integrals -> Indefinite <-> Definite
  if (ast.type === 'calculus' && ast.kind === 'int') {
    if (ast.spec.length >= 2 && ast.spec[0].type === 'range') {
      const body = emitLatex(ast.spec[1]);
      pushUnique('Definite integral', primaryLatex);
      pushUnique('Indefinite integral', `\\int ${body} \\, dx`);
    } else {
      const body = emitLatex(ast.spec[0]);
      pushUnique('Indefinite integral', primaryLatex);
      pushUnique('Definite integral', `\\int_{a}^{b} ${body} \\, dx`);
    }
    return suggestions;
  }

  // Case H: Summation without body -> add optional term alternate
  if (ast.type === 'calculus' && ast.kind === 'sum' && ast.spec.length === 1 && !ast.body) {
    pushUnique('Summation', primaryLatex);
    let idxVar = 'i';
    const first = ast.spec[0];
    if (first.type === 'binary' && first.op === '=' && first.left.type === 'ident') {
      idxVar = first.left.name;
    }
    pushUnique('With term', `${primaryLatex} a_{${idxVar}}`);
    return suggestions;
  }

  // Default: Primary recursive-descent output
  pushUnique(astLabel(ast), primaryLatex);

  // If expression has trig powers (e.g. sin(2*theta)^2 + cos(2*theta)^2), also offer explicit parenthesized form
  if (hasTrigPower(ast)) {
    const postfixLatex = emitLatex(ast, { trigPowerStyle: 'postfix' });
    pushUnique('Explicit parens', postfixLatex);
  }

  return suggestions;
}

/* -------------------------------------------------------------------------- */
/*  Context-Aware Caret Math Candidate Extraction                             */
/* -------------------------------------------------------------------------- */

const ENGLISH_SLASH_STOPWORDS = new Set([
  'and',
  'or',
  'yes',
  'no',
  'am',
  'pm',
  'w',
  'c',
  'http',
  'https',
  'usr',
  'bin',
  'src',
  'apps',
  'true',
  'false',
  'input',
  'output',
  'read',
  'write',
  'rich',
  'markdown',
]);

function isPureMathSegment(segment: string): boolean {
  const s = segment.trim();
  if (!s) return false;
  if (/^https?:\/\//i.test(s) || s.startsWith('/')) return false;

  // Reject plain multi-letter non-math words (like "Consider", "theorem", "matrix")
  if (/^[a-zA-Z]{2,}$/.test(s) && !ALL_KNOWN_MATH_WORDS.has(s) && !ALL_KNOWN_MATH_WORDS.has(s.toLowerCase())) {
    return false;
  }

  // Reject hyphenated English words (e.g. "low-rank", "real-time", "in-place")
  if (/^[a-zA-Z]{2,}(?:-[a-zA-Z]{2,})+$/.test(s)) {
    return false;
  }

  // Reject common English slash pairs like "and/or", "yes/no"
  const simpleSlash = s.match(/^([a-zA-Z]+)\/([a-zA-Z]+)$/);
  if (
    simpleSlash &&
    (ENGLISH_SLASH_STOPWORDS.has(simpleSlash[1].toLowerCase()) ||
      ENGLISH_SLASH_STOPWORDS.has(simpleSlash[2].toLowerCase()))
  ) {
    return false;
  }

  // Reject calendar dates like 12/08/2026 or 01/15
  if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(s)) return false;

  // Tokenize and verify every identifier is either single-letter, a Greek/diff symbol,
  // or a lowercase math function IMMEDIATELY followed by '('
  const tokens = tokenizeMath(s);
  if (!tokens) return false;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.type !== 'ident') continue;
    if (tok.value.length === 1 && /[a-zA-Z]/.test(tok.value)) continue;
    if (GREEK_MAP[tok.value] || /^d[xyztruvs]$/.test(tok.value)) continue;
    const nextTok = tokens[i + 1];
    const isFuncCall =
      nextTok?.type === 'lparen' &&
      (Boolean(TRIG_AND_STD_FUNCS[tok.value]) || SPECIAL_FUNCS.has(tok.value));
    if (isFuncCall) continue;
    return false;
  }
  return true;
}

function hasStrongMathSignal(candidate: string, ast: AstNode): boolean {
  // Single number or single identifier without backslash/operators shouldn't auto-pop
  if (ast.type === 'number' || ast.type === 'ident') return false;

  // Explicit backslash symbol (\theta, \pi)
  if (ast.type === 'command') {
    return Boolean(GREEK_MAP[ast.name] || GREEK_MAP[ast.name.toLowerCase()]);
  }

  // Any power, subscript, calculus operator, or known function call (sqrt, sin, lim, int, sum...)
  if (/[\\^_]/.test(candidate)) return true;
  if (/\b(?:sqrt|root|abs|int|sum|prod|lim|sin|cos|tan|cot|sec|csc|arcsin|arccos|arctan|sinh|cosh|tanh|ln|log|exp|det)\s*\(/i.test(candidate)) {
    return true;
  }
  if (/(?:->|=>|<=>|<=|>=|!=|\+-|\+\/-)/.test(candidate)) return true;
  if (candidate.includes('/') || candidate.includes('*')) return true;

  // Equations or multi-term expressions like a + b = c or (x + 1)
  if (candidate.includes('=') && /[a-zA-Z0-9]/.test(candidate)) return true;

  return false;
}

/**
 * Extracts the maximal valid math expression ending right at `cursorPos`,
 * supporting both contiguous expressions (`(x^2+4)/(sqrt(y-1))`, `e^(-x^2/2)`)
 * and multi-token expressions with spaces (`sin(2*theta)^2 + cos(2*theta)^2`,
 * `lim(x->0) sin(x)/x`).
 */
const CHEM_ELEMENTS = new Set([
  'H', 'He', 'Li', 'Be', 'B', 'C', 'N', 'O', 'F', 'Ne',
  'Na', 'Mg', 'Al', 'Si', 'P', 'S', 'Cl', 'Ar', 'K', 'Ca',
  'Fe', 'Cu', 'Zn', 'Ag', 'Au', 'Hg', 'Pb', 'Br', 'I', 'Mn',
  'Cr', 'Ni', 'Co', 'Ti', 'Ba', 'Sr', 'Sn', 'Pt', 'U',
]);

/**
 * Converts common chemical formulas (e.g. H2O, CO2, H2SO4, C6H12O6, Fe2O3)
 * into clean upright KaTeX LaTeX without requiring external mhchem plugins.
 */
export function convertChemistryToLatex(raw: string): string | null {
  const s = raw.trim();
  // Must contain at least one digit (to avoid matching plain words like "No" or "In")
  if (!/\d/.test(s) || !/^[A-Z][A-Za-z0-9()]+$/.test(s)) return null;
  let i = 0;
  let out = '';
  let elementCount = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === '(' || ch === ')') {
      out += ch;
      i++;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let digits = '';
      while (i < s.length && /[0-9]/.test(s[i])) digits += s[i++];
      out += `_{${digits}}`;
      continue;
    }
    if (/[A-Z]/.test(ch)) {
      const two = s.slice(i, i + 2);
      if (two.length === 2 && /[a-z]/.test(two[1]) && CHEM_ELEMENTS.has(two)) {
        out += `\\mathrm{${two}}`;
        elementCount++;
        i += 2;
        continue;
      }
      if (CHEM_ELEMENTS.has(ch)) {
        out += `\\mathrm{${ch}}`;
        elementCount++;
        i += 1;
        continue;
      }
      return null;
    }
    return null;
  }
  return elementCount >= 1 ? out : null;
}

export function detectMathAtCursor(text: string, cursorPos: number): MathMatch | null {
  const before = text.slice(0, cursorPos);
  if (!before || /\s$/.test(before)) return null;

  // Don't trigger if we are already inside an unclosed $...$ math span
  const dollarCount = (before.match(/\$/g) || []).length;
  if (dollarCount % 2 === 1) return null;

  // Restrict scan to current line after the last '$' or sentence delimiter
  const lastLineBreak = Math.max(before.lastIndexOf('\n'), before.lastIndexOf('$'));
  const lineSlice = before.slice(lastLineBreak + 1);
  const lineOffset = lastLineBreak + 1;

  // Split lineSlice into chunks with exact indices
  const chunks: Array<{ text: string; start: number; end: number }> = [];
  const chunkRe = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = chunkRe.exec(lineSlice)) !== null) {
    chunks.push({ text: m[0], start: m.index, end: m.index + m[0].length });
  }
  if (chunks.length === 0) return null;

  // Check full STEM lecture equations / chemical reactions first (e.g. 2H2 + O2 -> 2H2O, int_0^inf ..., E = 1/2 m v^2 + mgh)
  const stemMatch = detectStemLectureExpression(lineSlice, lineOffset, cursorPos);

  // Check if the final token is a clean standalone chemical formula (e.g. H2O, H2SO4, C6H12O6)
  // Only return standalone formula if no longer chemical reaction / STEM equation was matched
  const lastChunk = chunks[chunks.length - 1];
  const chemLatex = convertChemistryToLatex(lastChunk.text);
  if (chemLatex && (!stemMatch || stemMatch.raw.length <= lastChunk.text.length)) {
    return {
      start: lineOffset + lastChunk.start,
      end: cursorPos,
      raw: lastChunk.text,
      suggestions: [
        {
          label: 'Chemical formula',
          latex: chemLatex,
          rawReplacement: `$${chemLatex}$`,
        },
      ],
    };
  }

  // Try expanding backwards up to 12 whitespace-separated chunks to capture phrases like:
  // `sin(2*theta)^2 + cos(2*theta)^2` or `lim(x->0) sin(x)/x`
  const maxWindow = Math.min(chunks.length, 12);
  let best: MathMatch | null = null;

  for (let count = maxWindow; count >= 1; count--) {
    const startChunk = chunks[chunks.length - count];
    const candidate = lineSlice.slice(startChunk.start);
    const absStart = lineOffset + startChunk.start;
    const absEnd = cursorPos;

    if (candidate.length < 2) continue;
    // Skip if starts with sentence punctuation or trailing colon/comma from preceding prose
    if (/^[,;:.!?]/.test(candidate)) continue;
    // If multi-chunk, ensure first chunk isn't a lone binary operator like `+` or `=`
    if (count > 1 && /^[+*=<>]$/.test(startChunk.text)) continue;

    if (!isPureMathSegment(candidate)) continue;

    const ast = parseAst(candidate);
    if (!ast) continue;
    if (!hasStrongMathSignal(candidate, ast)) continue;

    const suggestions = convertExpressionToLatex(candidate);
    if (suggestions.length > 0) {
      best = {
        start: absStart,
        end: absEnd,
        raw: candidate,
        suggestions,
      };
      break; // Maximal valid math expression wins
    }
  }

  // Prefer the STEM lecture parser when it captures a strictly longer full equation/reaction
  // or when the strict AST parser returned null (e.g., Dirac bra-ket, norms, asymptotics, physics)
  if (stemMatch && (!best || stemMatch.raw.length > best.raw.length)) {
    return {
      start: stemMatch.start,
      end: stemMatch.end,
      raw: stemMatch.raw,
      suggestions: [
        {
          label: stemMatch.label,
          latex: stemMatch.latex,
          rawReplacement: `$${stemMatch.latex}$`,
        },
      ],
    };
  }

  return best;
}

/**
 * Extracts a natural-language math phrase right before `cursorPos` for `⌘M`
 * AI Math Interpretation when no text is explicitly selected (e.g.
 * "3x3 identity matrix" or "integral from 0 to infinity of e^-x^2").
 */
export function extractMathPhraseAtCursor(
  text: string,
  cursorPos: number
): { start: number; end: number; raw: string } | null {
  const before = text.slice(0, cursorPos);
  const trimmedEnd = before.replace(/\s+$/, '');
  if (!trimmedEnd) return null;

  const end = trimmedEnd.length;
  // Find the nearest natural phrase boundary before the caret
  const boundaryRe = /(?:^|[\n$;]|\.\s+|:\s+|\?\s+|!\s+)/g;
  let lastBoundaryEnd = 0;
  let bm: RegExpExecArray | null;
  while ((bm = boundaryRe.exec(trimmedEnd)) !== null) {
    lastBoundaryEnd = bm.index + bm[0].length;
  }

  let start = lastBoundaryEnd;
  // Skip leading whitespace after boundary
  while (start < end && /\s/.test(trimmedEnd[start])) {
    start++;
  }

  // Cap overly long paragraphs to the trailing ~100 chars at a word boundary
  if (end - start > 100) {
    const sliceStart = end - 100;
    const nextSpace = trimmedEnd.indexOf(' ', sliceStart);
    start = nextSpace !== -1 && nextSpace < end ? nextSpace + 1 : sliceStart;
  }

  const raw = trimmedEnd.slice(start, end).trim();
  if (raw.length < 2) return null;

  return { start, end, raw };
}

/**
 * Given an existing rendered LaTeX expression, returns alternate structural
 * groupings so clicking an equation lets the user flip groupings in-place
 * (e.g. x^{2} + 4 <-> x^{2 + 4}, a + \frac{b}{c} <-> \frac{a + b}{c}).
 */
export function getAlternateGroupings(latex: string): MathSuggestion[] {
  const trimmed = latex.trim();
  const alternates: MathSuggestion[] = [];
  const seen = new Set<string>([trimmed]);

  const pushUnique = (label: string, candidate: string) => {
    const clean = candidate.trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    alternates.push({ label, latex: clean, rawReplacement: `$${clean}$` });
  };

  // Case A: Split power -> Grouped exponent: x^{2} + 4 or x^2 + 4  -->  x^{2 + 4}
  const splitPow = trimmed.match(/^([a-zA-Z0-9()]+)\^(?:\{([^{}]+)\}|([a-zA-Z0-9]+))\s*([+-])\s*([a-zA-Z0-9()]+)$/);
  if (splitPow) {
    const [, base, expBraced, expBare, op, rest] = splitPow;
    const exp = expBraced ?? expBare;
    pushUnique('Group exponent', `${base}^{${exp} ${op} ${rest}}`);
  }

  // Case B: Grouped exponent -> Split power: x^{2 + 4} or x^{2+4}  -->  x^{2} + 4
  const groupedPow = trimmed.match(/^([a-zA-Z0-9()]+)\^\{\s*([a-zA-Z0-9]+)\s*([+-])\s*([a-zA-Z0-9]+)\s*\}$/);
  if (groupedPow) {
    const [, base, exp1, op, rest] = groupedPow;
    pushUnique('Split exponent', `${base}^{${exp1}} ${op} ${rest}`);
  }

  // Case C: Fraction of power <-> Fractional exponent: \frac{x^{2}}{3} <-> x^{\frac{2}{3}}
  const fracOfPow = trimmed.match(/^\\frac\{([a-zA-Z0-9()]+)\^(?:\{([^{}]+)\}|([a-zA-Z0-9]+))\}\{([^{}]+)\}$/);
  if (fracOfPow) {
    const [, base, e1, e2, den] = fracOfPow;
    const exp = e1 ?? e2;
    pushUnique('Fractional exponent', `${base}^{\\frac{${exp}}{${den}}}`);
  }
  const powOfFrac = trimmed.match(/^([a-zA-Z0-9()]+)\^\{\\frac\{([^{}]+)\}\{([^{}]+)\}\}$/);
  if (powOfFrac) {
    const [, base, num, den] = powOfFrac;
    pushUnique('Outer fraction', `\\frac{${base}^{${num}}}{${den}}`);
  }

  // Case D: Term + fraction <-> Combined numerator: a + \frac{b}{c} <-> \frac{a + b}{c}
  const termPlusFrac = trimmed.match(/^([a-zA-Z0-9]+)\s*([+-])\s*\\frac\{([^{}]+)\}\{([^{}]+)\}$/);
  if (termPlusFrac) {
    const [, a, op, b, c] = termPlusFrac;
    pushUnique('Combine numerator', `\\frac{${a} ${op} ${b}}{${c}}`);
  }
  const combinedFrac = trimmed.match(/^\\frac\{\s*([a-zA-Z0-9]+)\s*([+-])\s*([a-zA-Z0-9]+)\s*\}\{([^{}]+)\}$/);
  if (combinedFrac) {
    const [, a, op, b, c] = combinedFrac;
    pushUnique('Split term + fraction', `${a} ${op} \\frac{${b}}{${c}}`);
  }

  // Case E: Split subscript <-> Grouped subscript: x_{1} + 2 <-> x_{1 + 2}
  const splitSub = trimmed.match(/^([a-zA-Z]+)_(?:\{([^{}]+)\}|([a-zA-Z0-9]+))\s*([+-])\s*([a-zA-Z0-9]+)$/);
  if (splitSub) {
    const [, base, s1, s2, op, rest] = splitSub;
    const sub = s1 ?? s2;
    pushUnique('Group subscript', `${base}_{${sub} ${op} ${rest}}`);
  }
  const groupedSub = trimmed.match(/^([a-zA-Z]+)_\{\s*([a-zA-Z0-9]+)\s*([+-])\s*([a-zA-Z0-9]+)\s*\}$/);
  if (groupedSub) {
    const [, base, s1, op, rest] = groupedSub;
    pushUnique('Split subscript', `${base}_{${s1}} ${op} ${rest}`);
  }

  // Case F: Indefinite <-> Definite integral
  const indefInt = trimmed.match(/^\\int\s+(?!_)(.+)$/);
  if (indefInt) {
    pushUnique('Add definite bounds', `\\int_{a}^{b} ${indefInt[1]}`);
  }
  const defInt = trimmed.match(/^\\int_\{[^{}]*\}\^\{[^{}]*\}\s+(.+)$/);
  if (defInt) {
    pushUnique('Make indefinite', `\\int ${defInt[1]}`);
  }

  // Case G: Exponential e^{...} <-> \exp(...)
  const expPow = trimmed.match(/^e\^\{(.+)\}$/);
  if (expPow) {
    pushUnique('Exp notation', `\\exp\\left(${expPow[1]}\\right)`);
  }
  const expCall = trimmed.match(/^\\exp(?:\\left)?\((.+?)(?:\\right)?\)$/);
  if (expCall) {
    pushUnique('Power notation', `e^{${expCall[1]}}`);
  }

  // Case H: If user typed raw natural syntax inside the edit input, run our recursive-descent parser
  if (!trimmed.includes('\\') && !trimmed.includes('{')) {
    const parsed = convertExpressionToLatex(trimmed);
    for (const s of parsed) {
      pushUnique(s.label, s.latex);
    }
  }

  return alternates;
}
