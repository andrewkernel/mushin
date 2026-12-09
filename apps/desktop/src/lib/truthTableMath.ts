/**
 * 100% Offline Boolean Logic Parser & Truth Table Generator (zero eval).
 * Supports ! / ~ / NOT, && / & / AND, || / | / OR, ^ / XOR, -> / => (implies), <-> / <=> (iff).
 */

export interface TruthTableRow {
  inputs: boolean[];
  output: boolean;
}

export interface TruthTableResult {
  expression: string;
  variables: string[];
  rows: TruthTableRow[];
  classification: 'Tautology' | 'Contradiction' | 'Contingency';
  dnf: string;
  error?: string;
}

type BoolTok =
  | { type: 'var'; name: string }
  | { type: 'const'; val: boolean }
  | { type: 'op'; op: 'NOT' | 'AND' | 'OR' | 'XOR' | 'IMP' | 'IFF' }
  | { type: 'lparen' }
  | { type: 'rparen' };

function tokenizeBool(expr: string): BoolTok[] {
  const out: BoolTok[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '(') {
      out.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      out.push({ type: 'rparen' });
      i++;
      continue;
    }
    if (expr.slice(i, i + 3) === '<->' || expr.slice(i, i + 3) === '<=>') {
      out.push({ type: 'op', op: 'IFF' });
      i += 3;
      continue;
    }
    if (expr.slice(i, i + 2) === '->' || expr.slice(i, i + 2) === '=>') {
      out.push({ type: 'op', op: 'IMP' });
      i += 2;
      continue;
    }
    if (expr.slice(i, i + 2) === '&&') {
      out.push({ type: 'op', op: 'AND' });
      i += 2;
      continue;
    }
    if (expr.slice(i, i + 2) === '||') {
      out.push({ type: 'op', op: 'OR' });
      i += 2;
      continue;
    }
    if (ch === '!' || ch === '~' || ch === '¬') {
      out.push({ type: 'op', op: 'NOT' });
      i++;
      continue;
    }
    if (ch === '&' || ch === '∧') {
      out.push({ type: 'op', op: 'AND' });
      i++;
      continue;
    }
    if (ch === '|' || ch === '∨') {
      out.push({ type: 'op', op: 'OR' });
      i++;
      continue;
    }
    if (ch === '^' || ch === '⊕') {
      out.push({ type: 'op', op: 'XOR' });
      i++;
      continue;
    }
    if (/[A-Za-z01]/.test(ch)) {
      let word = '';
      while (i < expr.length && /[A-Za-z0-9_]/.test(expr[i])) word += expr[i++];
      const up = word.toUpperCase();
      if (up === 'NOT') out.push({ type: 'op', op: 'NOT' });
      else if (up === 'AND') out.push({ type: 'op', op: 'AND' });
      else if (up === 'OR') out.push({ type: 'op', op: 'OR' });
      else if (up === 'XOR') out.push({ type: 'op', op: 'XOR' });
      else if (up === 'TRUE' || up === '1') out.push({ type: 'const', val: true });
      else if (up === 'FALSE' || up === '0') out.push({ type: 'const', val: false });
      else out.push({ type: 'var', name: word });
      continue;
    }
    throw new Error(`Unexpected symbol "${ch}"`);
  }
  return out;
}

export function generateTruthTable(expression: string): TruthTableResult {
  const trimmed = expression.trim();
  if (!trimmed) {
    return { expression: '', variables: [], rows: [], classification: 'Contingency', dnf: '', error: 'Empty expression' };
  }

  let tokens: BoolTok[];
  try {
    tokens = tokenizeBool(trimmed);
  } catch (err) {
    return {
      expression: trimmed,
      variables: [],
      rows: [],
      classification: 'Contingency',
      dnf: '',
      error: err instanceof Error ? err.message : 'Syntax error',
    };
  }

  const varSet = new Set<string>();
  for (const t of tokens) {
    if (t.type === 'var') varSet.add(t.name);
  }
  const variables = Array.from(varSet).sort();
  if (variables.length > 5) {
    return {
      expression: trimmed,
      variables,
      rows: [],
      classification: 'Contingency',
      dnf: '',
      error: 'Maximum 5 variables supported (32 rows)',
    };
  }

  const evaluate = (env: Record<string, boolean>): boolean => {
    let pos = 0;
    const parseIff = (): boolean => {
      let left = parseImp();
      while (pos < tokens.length && tokens[pos].type === 'op' && (tokens[pos] as { op: string }).op === 'IFF') {
        pos++;
        const right = parseImp();
        left = left === right;
      }
      return left;
    };
    const parseImp = (): boolean => {
      const left = parseOr();
      if (pos < tokens.length && tokens[pos].type === 'op' && (tokens[pos] as { op: string }).op === 'IMP') {
        pos++;
        const right = parseImp();
        return !left || right;
      }
      return left;
    };
    const parseOr = (): boolean => {
      let left = parseXor();
      while (pos < tokens.length && tokens[pos].type === 'op' && (tokens[pos] as { op: string }).op === 'OR') {
        pos++;
        const right = parseXor();
        left = left || right;
      }
      return left;
    };
    const parseXor = (): boolean => {
      let left = parseAnd();
      while (pos < tokens.length && tokens[pos].type === 'op' && (tokens[pos] as { op: string }).op === 'XOR') {
        pos++;
        const right = parseAnd();
        left = left !== right;
      }
      return left;
    };
    const parseAnd = (): boolean => {
      let left = parseUnary();
      while (pos < tokens.length && tokens[pos].type === 'op' && (tokens[pos] as { op: string }).op === 'AND') {
        pos++;
        const right = parseUnary();
        left = left && right;
      }
      return left;
    };
    const parseUnary = (): boolean => {
      if (pos < tokens.length && tokens[pos].type === 'op' && (tokens[pos] as { op: string }).op === 'NOT') {
        pos++;
        return !parseUnary();
      }
      return parsePrimary();
    };
    const parsePrimary = (): boolean => {
      const t = tokens[pos++];
      if (!t) throw new Error('Unexpected end of expression');
      if (t.type === 'const') return t.val;
      if (t.type === 'var') return Boolean(env[t.name]);
      if (t.type === 'lparen') {
        const val = parseIff();
        if (tokens[pos]?.type !== 'rparen') throw new Error('Missing closing )');
        pos++;
        return val;
      }
      throw new Error('Invalid boolean syntax');
    };
    const result = parseIff();
    if (pos < tokens.length) throw new Error('Unexpected trailing token');
    return result;
  };

  const rows: TruthTableRow[] = [];
  const rowCount = 1 << variables.length;
  let trueCount = 0;
  const minterms: string[] = [];

  try {
    for (let mask = 0; mask < rowCount; mask++) {
      const inputs: boolean[] = [];
      const env: Record<string, boolean> = {};
      for (let v = 0; v < variables.length; v++) {
        const bit = Boolean((mask >> (variables.length - 1 - v)) & 1);
        inputs.push(bit);
        env[variables[v]] = bit;
      }
      const output = evaluate(env);
      if (output) {
        trueCount++;
        if (variables.length > 0) {
          minterms.push(
            '(' + variables.map((name, idx) => (inputs[idx] ? name : `¬${name}`)).join(' ∧ ') + ')'
          );
        }
      }
      rows.push({ inputs, output });
    }
  } catch (err) {
    return {
      expression: trimmed,
      variables,
      rows: [],
      classification: 'Contingency',
      dnf: '',
      error: err instanceof Error ? err.message : 'Evaluation error',
    };
  }

  const classification: TruthTableResult['classification'] =
    trueCount === rowCount ? 'Tautology' : trueCount === 0 ? 'Contradiction' : 'Contingency';
  const dnf = minterms.length === 0 ? '⊥ (False)' : minterms.length === rowCount ? '⊤ (True)' : minterms.join(' ∨ ');

  return { expression: trimmed, variables, rows, classification, dnf };
}
