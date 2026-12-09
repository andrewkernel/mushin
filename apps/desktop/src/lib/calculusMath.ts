import { compileMathFn } from './mathEval';

export interface CalculusAnalysis {
  ok: boolean;
  error?: string;
  fx0: number;
  slope: number;
  integral: number;
  samples: Array<{ x: number; y: number }>;
}

/**
 * Pure numerical derivative (central difference) and definite integral (composite Simpson's rule)
 * built on top of our safe zero-eval recursive-descent evaluator.
 */
export function analyzeCalculusFn(
  expr: string,
  x0: number,
  a: number,
  b: number,
  xMin = -6,
  xMax = 6,
  sampleCount = 120
): CalculusAnalysis {
  const compiled = compileMathFn(expr);
  if (!compiled.fn) {
    return {
      ok: false,
      error: compiled.error || 'Invalid function expression',
      fx0: NaN,
      slope: NaN,
      integral: NaN,
      samples: [],
    };
  }

  const f = compiled.fn;
  const fx0 = f(x0);
  const h = 1e-4;
  const slope = (f(x0 + h) - f(x0 - h)) / (2 * h);

  // Composite Simpson's Rule with N = 100 subintervals
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const sign = b >= a ? 1 : -1;
  const n = 100;
  let integral = 0;
  if (Math.abs(hi - lo) > 1e-9) {
    const step = (hi - lo) / n;
    let sum = f(lo) + f(hi);
    for (let i = 1; i < n; i++) {
      const x = lo + i * step;
      const v = f(x);
      if (Number.isFinite(v)) {
        sum += (i % 2 === 0 ? 2 : 4) * v;
      }
    }
    integral = sign * (step / 3) * sum;
  }

  const samples: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= sampleCount; i++) {
    const x = xMin + (i / sampleCount) * (xMax - xMin);
    const y = f(x);
    if (Number.isFinite(y) && Math.abs(y) < 1e4) {
      samples.push({ x, y });
    }
  }

  return {
    ok: true,
    fx0,
    slope,
    integral,
    samples,
  };
}
