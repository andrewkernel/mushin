export interface DataPoint {
  x: number;
  y: number;
}

export interface LinearRegressionResult {
  ok: boolean;
  error?: string;
  points: DataPoint[];
  slope: number;
  intercept: number;
  rSquared: number;
  pearsonR: number;
  rmse: number;
}

export function parseDataPoints(raw: string): DataPoint[] {
  const pts: DataPoint[] = [];
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const parts = trimmed.split(/[\s,;]+/).filter(Boolean);
    if (parts.length < 2) continue;
    const x = Number(parts[0]);
    const y = Number(parts[1]);
    if (Number.isFinite(x) && Number.isFinite(y)) {
      pts.push({ x, y });
    }
  }
  return pts;
}

export function computeLinearRegression(raw: string): LinearRegressionResult {
  const points = parseDataPoints(raw);
  if (points.length < 2) {
    return {
      ok: false,
      error: 'Enter at least 2 (x, y) data points, one per line',
      points,
      slope: 0,
      intercept: 0,
      rSquared: 0,
      pearsonR: 0,
      rmse: 0,
    };
  }

  const n = points.length;
  const meanX = points.reduce((a, p) => a + p.x, 0) / n;
  const meanY = points.reduce((a, p) => a + p.y, 0) / n;

  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const p of points) {
    const dx = p.x - meanX;
    const dy = p.y - meanY;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }

  if (sxx < 1e-12) {
    return {
      ok: false,
      error: 'All x values are identical — slope is undefined',
      points,
      slope: 0,
      intercept: meanY,
      rSquared: 0,
      pearsonR: 0,
      rmse: 0,
    };
  }

  const slope = sxy / sxx;
  const intercept = meanY - slope * meanX;
  const pearsonR = syy > 1e-12 ? sxy / Math.sqrt(sxx * syy) : 1;
  const rSquared = pearsonR * pearsonR;
  const mse = points.reduce((acc, p) => {
    const pred = slope * p.x + intercept;
    return acc + (p.y - pred) * (p.y - pred);
  }, 0) / n;

  return {
    ok: true,
    points,
    slope,
    intercept,
    rSquared,
    pearsonR,
    rmse: Math.sqrt(mse),
  };
}

export const DEFAULT_LAB_DATA = `# x, y (Hooke's Law / Lab Data)
0.5, 1.12
1.0, 2.04
1.5, 3.09
2.0, 3.95
2.5, 5.11
3.0, 5.98`;
