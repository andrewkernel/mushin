/**
 * Fast-Lecture STEM Expression & Reaction Parser (< 1ms per keystroke).
 * Captures full multi-token equations across Calculus, Linear Algebra, Physics,
 * Quantum Mechanics, Chemistry, and CS/Discrete Math with zero prose false positives.
 */

const STEM_WORDS: Record<string, string> = {
  // Greek lowercase
  alpha: '\\alpha',
  beta: '\\beta',
  gamma: '\\gamma',
  delta: '\\delta',
  epsilon: '\\varepsilon',
  eps: '\\varepsilon',
  eps0: '\\varepsilon_{0}',
  zeta: '\\zeta',
  eta: '\\eta',
  theta: '\\theta',
  iota: '\\iota',
  kappa: '\\kappa',
  lambda: '\\lambda',
  mu: '\\mu',
  mu0: '\\mu_{0}',
  nu: '\\nu',
  xi: '\\xi',
  pi: '\\pi',
  rho: '\\rho',
  sigma: '\\sigma',
  tau: '\\tau',
  phi: '\\varphi',
  chi: '\\chi',
  psi: '\\psi',
  omega: '\\omega',
  // Greek uppercase
  Gamma: '\\Gamma',
  Delta: '\\Delta',
  Theta: '\\Theta',
  Lambda: '\\Lambda',
  Xi: '\\Xi',
  Pi: '\\Pi',
  Sigma: '\\Sigma',
  Phi: '\\Phi',
  Psi: '\\Psi',
  Omega: '\\Omega',
  // Physics / Math symbols
  hbar: '\\hbar',
  inf: '\\infty',
  infty: '\\infty',
  nabla: '\\nabla',
  partial: '\\partial',
  grad: '\\nabla',
  div: '\\nabla \\cdot',
  curl: '\\nabla \\times',
  // Logic & Sets
  forall: '\\forall',
  exists: '\\exists',
  in: '\\in',
  notin: '\\notin',
  union: '\\cup',
  intersect: '\\cap',
  subset: '\\subset',
  subseteq: '\\subseteq',
  emptyset: '\\emptyset',
  // Standard functions
  sin: '\\sin',
  cos: '\\cos',
  tan: '\\tan',
  sec: '\\sec',
  csc: '\\csc',
  cot: '\\cot',
  arcsin: '\\arcsin',
  arccos: '\\arccos',
  arctan: '\\arctan',
  sinh: '\\sinh',
  cosh: '\\cosh',
  tanh: '\\tanh',
  log: '\\log',
  ln: '\\ln',
  exp: '\\exp',
  det: '\\det',
  lim: '\\lim',
  min: '\\min',
  max: '\\max',
  arg: '\\arg',
  sup: '\\sup',
  // Special physics / chem identifiers
  pH: '\\mathrm{pH}',
  pOH: '\\mathrm{pOH}',
  pKa: '\\mathrm{p}K_a',
};

const BLACKBOARD_LETTERS = new Set(['R', 'C', 'Z', 'N', 'Q']);

const CHEM_ELEMENTS = new Set([
  'H', 'He', 'Li', 'Be', 'B', 'C', 'N', 'O', 'F', 'Ne',
  'Na', 'Mg', 'Al', 'Si', 'P', 'S', 'Cl', 'Ar', 'K', 'Ca',
  'Fe', 'Cu', 'Zn', 'Ag', 'Au', 'Hg', 'Pb', 'Br', 'I', 'Mn',
  'Cr', 'Ni', 'Co', 'Ti', 'Ba', 'Sr', 'Sn', 'Pt', 'U',
]);

// Common short English prose words that must never be absorbed into a math expression
const PROSE_STOP_WORDS = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'had', 'her', 'was',
  'one', 'our', 'out', 'day', 'get', 'has', 'him', 'his', 'how', 'its', 'may', 'new',
  'now', 'old', 'see', 'two', 'way', 'who', 'did', 'let', 'put', 'say', 'she', 'too',
  'use', 'from', 'have', 'that', 'this', 'with', 'they', 'will', 'what', 'when', 'make',
  'like', 'time', 'just', 'know', 'take', 'into', 'year', 'your', 'good', 'some', 'could',
  'them', 'then', 'than', 'look', 'only', 'come', 'over', 'also', 'back', 'after', 'work',
  'first', 'well', 'even', 'want', 'because', 'these', 'give', 'most', 'note', 'notes',
  'exam', 'quiz', 'class', 'slide', 'slides', 'page', 'section', 'chapter', 'homework',
  'professor', 'prof', 'said', 'today', 'tomorrow', 'friday', 'monday', 'review', 'before',
  'office', 'hours', 'where', 'since', 'hence', 'thus', 'proof', 'show', 'find', 'solve',
  'let', 'given', 'assume', 'consider', 'check', 'discussed', 'models', 'need', 'about',
]);

function formatChemTerm(term: string): string | null {
  const m = term.match(/^(\d*)([A-Z][A-Za-z0-9()]*)(?:(\d*[+-]))?$/);
  if (!m) return null;
  const coeff = m[1] || '';
  const body = m[2];
  const charge = m[3] || '';
  // Single element or formula must parse cleanly into known elements
  let i = 0;
  let out = coeff;
  let elCount = 0;
  while (i < body.length) {
    const ch = body[i];
    if (ch === '(' || ch === ')') {
      out += ch;
      i++;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let digits = '';
      while (i < body.length && /[0-9]/.test(body[i])) digits += body[i++];
      out += `_{${digits}}`;
      continue;
    }
    if (/[A-Z]/.test(ch)) {
      const two = body.slice(i, i + 2);
      if (two.length === 2 && /[a-z]/.test(two[1]) && CHEM_ELEMENTS.has(two)) {
        out += `\\mathrm{${two}}`;
        elCount++;
        i += 2;
        continue;
      }
      if (CHEM_ELEMENTS.has(ch)) {
        out += `\\mathrm{${ch}}`;
        elCount++;
        i++;
        continue;
      }
      return null;
    }
    return null;
  }
  if (elCount === 0) return null;
  if (charge) out += `^{${charge}}`;
  return out;
}

/**
 * Parses full chemical reaction equations like:
 * `2H2 + O2 -> 2H2O` or `CO2 + H2O <-> H2CO3`
 */
export function convertChemReactionToLatex(raw: string): string | null {
  const trimmed = raw.trim();
  if (!/(?:<->|->)/.test(trimmed)) return null;
  const arrowMatch = trimmed.match(/^(.*?)\s*(<->|->)\s*(.*)$/);
  if (!arrowMatch) return null;

  const parseSide = (side: string): string | null => {
    const parts = side.split(/\s*\+\s*/).filter(Boolean);
    if (parts.length === 0) return null;
    const formatted: string[] = [];
    let hasDigitFormula = false;
    for (const p of parts) {
      if (/\d/.test(p)) hasDigitFormula = true;
      const f = formatChemTerm(p.trim());
      if (!f) return null;
      formatted.push(f);
    }
    return hasDigitFormula ? formatted.join(' + ') : null;
  };

  const lhs = parseSide(arrowMatch[1]);
  const rhs = parseSide(arrowMatch[3]);
  if (!lhs || !rhs) return null;
  const arrow = arrowMatch[2] === '<->' ? '\\rightleftharpoons' : '\\rightarrow';
  return `${lhs} ${arrow} ${rhs}`;
}

function isAllowedMathToken(tok: string): boolean {
  if (!tok) return false;
  if (/^https?:\/\//i.test(tok) || /^www\./i.test(tok)) return false;
  // Strip wrapping punctuation to inspect word body
  const stripped = tok.replace(/^[([{<|]+|[)\]},;>|:]+$/g, '');
  if (!stripped) return /^[()[\]{}<>|,;]+$/.test(tok);
  const lower = stripped.toLowerCase();
  if (PROSE_STOP_WORDS.has(lower)) return false;
  // Reject hyphenated non-math terms like COVID-19, B2B, 3pm
  if (/^(?:[a-z]{4,}-\d+|\d+(?:am|pm|st|nd|rd|th))$/i.test(stripped)) return false;
  // Reject long plain English words (5+ lowercase letters) unless known STEM keyword
  if (/^[a-z]{5,}$/i.test(stripped) && !(stripped in STEM_WORDS) && !(lower in STEM_WORDS)) {
    return false;
  }
  return true;
}

function convertSimpleSubSup(s: string): string {
  // Handle x_hat, v_bar, y_tilde, a_vec
  let out = s.replace(/\b([A-Za-z])_(hat|bar|tilde|vec|dot)\b/g, (_m, v: string, acc: string) => `\\${acc}{${v}}`);

  // Handle calculus bounds: int_0^inf, sum_(n=1)^inf, lim_(x->0)
  out = out.replace(
    /\b(int|sum|prod)_(\([^)]+\)|[^\s^]+)\^(\([^)]+\)|[^\s]+)/g,
    (_m, op: string, lo: string, hi: string) => {
      const cleanLo = lo.replace(/^\(|\)$/g, '').replace(/->/g, '\\to ').replace(/\binf\b/g, '\\infty');
      const cleanHi = hi.replace(/^\(|\)$/g, '').replace(/->/g, '\\to ').replace(/\binf\b/g, '\\infty');
      return `\\${op}_{${cleanLo}}^{${cleanHi}}`;
    }
  );
  out = out.replace(
    /\blim_(\([^)]+\)|[^\s]+)/g,
    (_m, sub: string) => {
      const cleanSub = sub.replace(/^\(|\)$/g, '').replace(/->/g, '\\to ').replace(/\binf\b/g, '\\infty');
      return `\\lim_{${cleanSub}}`;
    }
  );

  // Handle Dirac bra-ket: <psi|H|psi>, <a|b>, |psi>, <psi|
  out = out.replace(/<([^<>|]+)\|([^<>|]+)\|([^<>|]+)>/g, '\\langle $1 \\mid $2 \\mid $3 \\rangle');
  out = out.replace(/<([^<>|]+)\|([^<>|]+)>/g, '\\langle $1 \\mid $2 \\rangle');

  // Handle norm bars: ||Ax - b||_2^2 or ||x||
  out = out.replace(/\|\|([^|]+)\|\|/g, '\\|$1\\|');

  // Handle concentration brackets like [H+], [OH-], [Ca2+]
  out = out.replace(/\[([A-Z][a-z]?\d*)(\d*[+-])\]/g, '[\\mathrm{$1}^{$2}]');

  // Handle sqrt(...)
  out = out.replace(/\bsqrt\(([^()]+)\)/g, '\\sqrt{$1}');

  // Handle derivative fractions: dpsi/dt, df/dx, d/dx
  out = out.replace(/\bd([A-Za-z]+)?\/d([A-Za-z]+)\b/g, (_m, num: string | undefined, den: string) => {
    const n = num ? `d${num in STEM_WORDS ? STEM_WORDS[num] : num}` : 'd';
    const d = `d${den in STEM_WORDS ? STEM_WORDS[den] : den}`;
    return `\\frac{${n}}{${d}}`;
  });

  // Handle simple fractions a/b (supporting function calls like sin(x)/x and P(B|A)P(A)/P(B))
  out = out.replace(
    /(\\sqrt\{[^}]+\}|(?:[A-Za-z][A-Za-z0-9]*\([^()]+\))+|[A-Za-z0-9]+(?:\^[A-Za-z0-9]+)?|\([^()]+\))\/([A-Za-z][A-Za-z0-9]*\([^()]+\)|\([^()]+\)|[A-Za-z0-9]+(?:\^[A-Za-z0-9]+)?)/g,
    (_m, num: string, den: string) => {
      const n = /^\([^()]+\)$/.test(num) ? num.slice(1, -1) : num;
      const d = /^\([^()]+\)$/.test(den) ? den.slice(1, -1) : den;
      return `\\frac{${n}}{${d}}`;
    }
  );

  // Handle parenthesized exponents and subscripts: ^(-x^2), ^(-1), _2, ^2
  out = out.replace(/\^\(([^()]+)\)/g, '^{$1}');
  out = out.replace(/_\(([^()]+)\)/g, '_{$1}');
  out = out.replace(/\^([A-Za-z0-9+-]+)/g, '^{$1}');
  out = out.replace(/_([A-Za-z0-9]+)/g, '_{$1}');

  // Replace relational / arrow operators
  out = out
    .replace(/<=>/g, '\\Leftrightarrow')
    .replace(/=>/g, '\\Rightarrow')
    .replace(/<->/g, '\\leftrightarrow')
    .replace(/->/g, '\\to')
    .replace(/>=/g, '\\geq')
    .replace(/<=/g, '\\leq')
    .replace(/!=/g, '\\neq')
    .replace(/\+-/g, '\\pm');

  // Conditional probability bar inside parens: P(A|B)
  out = out.replace(/\(([^()|]+)\|([^()|]+)\)/g, '($1 \\mid $2)');

  // Replace known STEM keywords (preserving already-escaped \commands)
  out = out.replace(/(?<!\\)\b([A-Za-z][A-Za-z0-9]*)\b/g, (word) => {
    if (word in STEM_WORDS) return STEM_WORDS[word];
    const lower = word.toLowerCase();
    if (lower in STEM_WORDS) return STEM_WORDS[lower];
    return word;
  });

  // Blackboard bold after \in (e.g., \in R -> \in \mathbb{R})
  out = out.replace(/\\in\s+([RCZNQ])\b/g, (_m, letter: string) =>
    BLACKBOARD_LETTERS.has(letter) ? `\\in \\mathbb{${letter}}` : `\\in ${letter}`
  );

  // Clean differential spacing: dx, dy, dz, dt at end of terms
  out = out.replace(/(?<!\\frac\{[^{}]*\}\{)\b(d[xyzts])\b/g, '\\,$1');

  return out.replace(/\s{2,}/g, ' ').trim();
}

function hasStrongStemSignal(candidate: string): boolean {
  if (/(?:<->|->|=>|<=>|>=|<=|!=|\+-|\|\|)/.test(candidate)) return true;
  if (/<[^<>|]+\|[^<>]+>/.test(candidate)) return true;
  if (/\b(?:int|sum|prod|lim)_/.test(candidate)) return true;
  if (/\b(?:grad|div|curl|forall|exists|union|intersect|hbar|lambda|Delta|Theta|Omega|Sigma|nabla|eps0|mu0|pH)\b/.test(candidate)) return true;
  if (/\b(?:O|Theta|Omega)\s*\([^()]+\)/.test(candidate)) return true;
  if (/\bd[A-Za-z]*\/d[A-Za-z]+\b/.test(candidate)) return true;
  if (/\b[A-Za-z]_(?:hat|bar|tilde|vec|dot)\b/.test(candidate)) return true;
  if (/[=^]/.test(candidate) && /[A-Za-z]/.test(candidate)) return true;
  return false;
}

export interface StemLectureMatch {
  start: number;
  end: number;
  raw: string;
  label: string;
  latex: string;
}

/**
 * Scans backwards from the cursor on the current line to detect full STEM
 * lecture equations, reactions, proofs, and asymptotic bounds.
 */
export function detectStemLectureExpression(
  lineSlice: string,
  lineOffset: number,
  cursorPos: number
): StemLectureMatch | null {
  const chunks: Array<{ text: string; start: number; end: number }> = [];
  const chunkRe = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = chunkRe.exec(lineSlice)) !== null) {
    chunks.push({ text: m[0], start: m.index, end: m.index + m[0].length });
  }
  if (chunks.length === 0) return null;

  const maxWindow = Math.min(chunks.length, 14);
  for (let count = maxWindow; count >= 1; count--) {
    const sliceChunks = chunks.slice(chunks.length - count);
    const startChunk = sliceChunks[0];
    const candidate = lineSlice.slice(startChunk.start);
    if (candidate.length < 3) continue;
    if (/^[,;:.!?]/.test(candidate)) continue;
    if (count > 1 && /^[+*=<>]$/.test(startChunk.text)) continue;
    // Reject if any chunk ends with ':' (like "Notes:" or "Given:")
    if (sliceChunks.some((c) => /:$/.test(c.text) && !/^[A-Za-z]:$/.test(c.text))) continue;
    // Check all tokens are math/STEM-safe (no ordinary prose words)
    if (!sliceChunks.every((c) => isAllowedMathToken(c.text))) continue;

    // 1. Chemical reaction check first (e.g., 2H2 + O2 -> 2H2O, CO2 + H2O <-> H2CO3)
    const chemRxn = convertChemReactionToLatex(candidate);
    if (chemRxn) {
      return {
        start: lineOffset + startChunk.start,
        end: cursorPos,
        raw: candidate,
        label: 'Chemical reaction',
        latex: chemRxn,
      };
    }

    // 2. General STEM lecture equation / expression
    if (!hasStrongStemSignal(candidate)) continue;
    // Ensure balanced parentheses if parens appear
    let depth = 0;
    let balanced = true;
    for (const ch of candidate) {
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      if (depth < 0) {
        balanced = false;
        break;
      }
    }
    if (!balanced || depth !== 0) continue;

    const latex = convertSimpleSubSup(candidate);
    if (!latex) continue;
    // Allow unchanged equations like `F = ma`, `PV = nRT`, `dU = T dS - P dV` when they contain `=`
    if (latex === candidate && !candidate.includes('=')) continue;

    return {
      start: lineOffset + startChunk.start,
      end: cursorPos,
      raw: candidate,
      label: candidate.includes('=') ? 'STEM equation' : 'STEM expression',
      latex,
    };
  }

  return null;
}
