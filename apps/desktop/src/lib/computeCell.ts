import { compileMathFn } from './mathEval';

export interface ComputeLineResult {
  lineNumber: number;
  source: string;
  variable?: string;
  value?: number;
  formatted?: string;
  error?: string;
  isComment?: boolean;
}

export interface ComputeExecutionResult {
  lines: ComputeLineResult[];
  variables: Record<string, number>;
}

function substituteVariables(expr: string, vars: Record<string, number>): string {
  // Replace known variable identifiers (longest first) without colliding with function names
  const names = Object.keys(vars).sort((a, b) => b.length - a.length);
  if (names.length === 0) return expr;
  return expr.replace(/\b([a-zA-Z_][a-zA-Z0-9_]*)\b/g, (match, _p1, offset, full) => {
    const key = match.toLowerCase();
    // Skip if followed by '(' (it's a function call like sin(...) or exp(...))
    const nextChar = full[offset + match.length];
    if (nextChar === '(') return match;
    if (key in vars) {
      const v = vars[key];
      return v < 0 ? `(${v})` : String(v);
    }
    return match;
  });
}

function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return String(n);
  if (Math.abs(n) === 0) return '0';
  if (Math.abs(n) >= 1e6 || (Math.abs(n) < 1e-4 && Math.abs(n) > 0)) {
    return n.toExponential(4);
  }
  return Number(n.toFixed(6)).toString();
}

export function evaluateComputeCell(script: string): ComputeExecutionResult {
  const variables: Record<string, number> = {};
  const rawLines = script.split('\n');
  const lines: ComputeLineResult[] = [];

  for (let i = 0; i < rawLines.length; i++) {
    const raw = rawLines[i];
    const trimmed = raw.trim();
    if (!trimmed) continue;

    if (trimmed.startsWith('#') || trimmed.startsWith('//')) {
      lines.push({ lineNumber: i + 1, source: raw, isComment: true });
      continue;
    }

    const assignMatch = trimmed.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*(.+)$/);
    const variable = assignMatch ? assignMatch[1] : undefined;
    const rhs = assignMatch ? assignMatch[2].trim() : trimmed;

    const expanded = substituteVariables(rhs, variables);
    const compiled = compileMathFn(expanded);
    if (!compiled.fn) {
      lines.push({
        lineNumber: i + 1,
        source: raw,
        variable,
        error: compiled.error || 'Unable to evaluate expression',
      });
      continue;
    }

    const val = compiled.fn(0);
    if (Number.isNaN(val)) {
      lines.push({
        lineNumber: i + 1,
        source: raw,
        variable,
        error: 'Result is NaN (check domain or undefined variable)',
      });
      continue;
    }

    if (variable) {
      variables[variable.toLowerCase()] = val;
    }
    lines.push({
      lineNumber: i + 1,
      source: raw,
      variable,
      value: val,
      formatted: formatNumber(val),
    });
  }

  return { lines, variables };
}

export const DEFAULT_COMPUTE_SCRIPT = `# STEM Compute Sandbox (offline, instant)
v0 = 24
theta = 45 * pi / 180
g = 9.81
range_m = v0^2 * sin(2 * theta) / g
max_height = (v0 * sin(theta))^2 / (2 * g)
flight_time = 2 * v0 * sin(theta) / g`;
