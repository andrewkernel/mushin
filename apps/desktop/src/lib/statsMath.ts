/**
 * 100% Offline Descriptive Statistics, Quartiles, 95% Confidence Interval &
 * One-Sample t-Test Engine for STEM Lab Data Analysis.
 */

export interface StatsSummary {
  count: number;
  mean: number;
  median: number;
  stdSample: number;
  stdPop: number;
  variance: number;
  min: number;
  q1: number;
  q3: number;
  max: number;
  iqr: number;
  ci95Half: number;
  tStat: number | null;
  bins: Array<{ label: string; count: number }>;
}

export function parseNumericDataset(raw: string): number[] {
  return raw
    .split(/[\s,;]+/)
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n));
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

export function computeDescriptiveStats(values: number[], nullMean = 0): StatsSummary | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mean = sum / n;
  const sqDiff = sorted.reduce((acc, v) => acc + (v - mean) * (v - mean), 0);
  const variance = n > 1 ? sqDiff / (n - 1) : 0;
  const stdSample = Math.sqrt(variance);
  const stdPop = Math.sqrt(sqDiff / n);
  const min = sorted[0];
  const max = sorted[n - 1];
  const q1 = quantile(sorted, 0.25);
  const median = quantile(sorted, 0.5);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;

  // 95% CI half-width using z=1.96 (normal approx) or t_crit for small n
  const crit = n <= 5 ? 2.776 : n <= 10 ? 2.262 : n <= 20 ? 2.093 : 1.96;
  const se = n > 1 ? stdSample / Math.sqrt(n) : 0;
  const ci95Half = crit * se;
  const tStat = se > 1e-12 ? (mean - nullMean) / se : null;

  // Build 6-bin histogram
  const binCount = 6;
  const span = Math.max(1e-6, max - min);
  const binWidth = span / binCount;
  const bins = Array.from({ length: binCount }, (_, idx) => {
    const lo = min + idx * binWidth;
    const hi = lo + binWidth;
    const count = sorted.filter((v) =>
      idx === binCount - 1 ? v >= lo && v <= hi + 1e-9 : v >= lo && v < hi
    ).length;
    return { label: lo.toFixed(1), count };
  });

  return {
    count: n,
    mean,
    median,
    stdSample,
    stdPop,
    variance,
    min,
    q1,
    q3,
    max,
    iqr,
    ci95Half,
    tStat,
    bins,
  };
}
