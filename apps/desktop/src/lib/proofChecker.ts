/**
 * SPEC-030 · Natural Deduction Propositional Proof Checker.
 * Validates line-by-line derivations using Premise, MP (Modus Ponens),
 * MT (Modus Tollens), AND-I, AND-E, and DN (Double Negation).
 */

export interface ProofLine {
  line: number;
  formula: string;
  rule: 'Premise' | 'MP' | 'MT' | 'AND-I' | 'AND-E' | 'DN';
  refs?: number[];
}

export interface ProofCheckLineResult {
  line: number;
  valid: boolean;
  reason: string;
}

function norm(f: string): string {
  return f.replace(/\s+/g, '').replace(/^\((.+)\)$/, '$1');
}

export function verifyNaturalDeductionProof(lines: ProofLine[]): {
  allValid: boolean;
  results: ProofCheckLineResult[];
} {
  const byLine = new Map<number, string>();
  const results: ProofCheckLineResult[] = [];
  let allValid = true;

  for (const item of lines) {
    const f = norm(item.formula);
    let valid = false;
    let reason: string;

    if (item.rule === 'Premise') {
      valid = f.length > 0;
      reason = valid ? 'Given premise' : 'Empty premise';
    } else if (item.rule === 'MP' && item.refs && item.refs.length === 2) {
      const a = byLine.get(item.refs[0]) || '';
      const b = byLine.get(item.refs[1]) || '';
      const checkImp = (imp: string, ant: string) => {
        const parts = imp.split('->');
        return parts.length === 2 && norm(parts[0]) === norm(ant) && norm(parts[1]) === f;
      };
      valid = checkImp(a, b) || checkImp(b, a);
      reason = valid ? `Valid Modus Ponens from (${item.refs.join(', ')})` : 'Invalid Modus Ponens application';
    } else if (item.rule === 'MT' && item.refs && item.refs.length === 2) {
      const a = byLine.get(item.refs[0]) || '';
      const b = byLine.get(item.refs[1]) || '';
      const checkMt = (imp: string, negCons: string) => {
        const parts = imp.split('->');
        return parts.length === 2 && norm(negCons) === `!${norm(parts[1])}` && f === `!${norm(parts[0])}`;
      };
      valid = checkMt(a, b) || checkMt(b, a);
      reason = valid ? `Valid Modus Tollens from (${item.refs.join(', ')})` : 'Invalid Modus Tollens application';
    } else if (item.rule === 'AND-I' && item.refs && item.refs.length === 2) {
      const a = byLine.get(item.refs[0]) || '';
      const b = byLine.get(item.refs[1]) || '';
      valid = f === `${a}&&${b}` || f === `${b}&&${a}`;
      reason = valid ? 'Valid Conjunction Introduction' : 'Conjunction does not match referenced lines';
    } else if (item.rule === 'AND-E' && item.refs && item.refs.length === 1) {
      const src = byLine.get(item.refs[0]) || '';
      const parts = src.split('&&').map(norm);
      valid = parts.includes(f);
      reason = valid ? 'Valid Conjunction Elimination' : 'Target is not a conjunct of referenced line';
    } else if (item.rule === 'DN' && item.refs && item.refs.length === 1) {
      const src = byLine.get(item.refs[0]) || '';
      valid = src === `!!${f}` || f === `!!${src}`;
      reason = valid ? 'Valid Double Negation' : 'Invalid Double Negation';
    } else {
      reason = 'Unsupported rule or missing line references';
    }

    if (valid) byLine.set(item.line, f);
    else allValid = false;
    results.push({ line: item.line, valid, reason });
  }

  return { allValid, results };
}
