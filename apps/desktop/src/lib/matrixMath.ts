export interface Matrix2x2Analysis {
  det: number;
  trace: number;
  rank: number;
  invertible: boolean;
  inverse: [[number, number], [number, number]] | null;
  eigenvalues: string[];
}

export interface Matrix3x3Analysis {
  det: number;
  trace: number;
  rank: number;
  invertible: boolean;
}

export function analyzeMatrix2x2(m: [[number, number], [number, number]]): Matrix2x2Analysis {
  const [[a, b], [c, d]] = m;
  const det = a * d - b * c;
  const trace = a + d;
  const eps = 1e-9;

  const isZero = Math.abs(a) < eps && Math.abs(b) < eps && Math.abs(c) < eps && Math.abs(d) < eps;
  const rank = Math.abs(det) > eps ? 2 : isZero ? 0 : 1;
  const invertible = Math.abs(det) > eps;
  const inverse: [[number, number], [number, number]] | null = invertible
    ? [
        [d / det, -b / det],
        [-c / det, a / det],
      ]
    : null;

  const disc = trace * trace - 4 * det;
  let eigenvalues: string[];
  if (disc >= -eps) {
    const root = Math.sqrt(Math.max(0, disc));
    const l1 = (trace + root) / 2;
    const l2 = (trace - root) / 2;
    eigenvalues = [Number(l1.toFixed(3)).toString(), Number(l2.toFixed(3)).toString()];
  } else {
    const re = Number((trace / 2).toFixed(3));
    const im = Number((Math.sqrt(-disc) / 2).toFixed(3));
    eigenvalues = [`${re} + ${im}i`, `${re} - ${im}i`];
  }

  return { det, trace, rank, invertible, inverse, eigenvalues };
}

export function analyzeMatrix3x3(
  m: [[number, number, number], [number, number, number], [number, number, number]]
): Matrix3x3Analysis {
  const [[a, b, c], [d, e, f], [g, h, i]] = m;
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  const trace = a + e + i;
  const eps = 1e-9;

  // Row-reduction rank check
  const rows = m.map((r) => [...r]);
  let rank = 0;
  for (let col = 0; col < 3 && rank < 3; col++) {
    let pivot = rank;
    for (let r = rank + 1; r < 3; r++) {
      if (Math.abs(rows[r][col]) > Math.abs(rows[pivot][col])) pivot = r;
    }
    if (Math.abs(rows[pivot][col]) < eps) continue;
    [rows[rank], rows[pivot]] = [rows[pivot], rows[rank]];
    const pv = rows[rank][col];
    for (let r = rank + 1; r < 3; r++) {
      const factor = rows[r][col] / pv;
      for (let k = col; k < 3; k++) {
        rows[r][k] -= factor * rows[rank][k];
      }
    }
    rank++;
  }

  return {
    det,
    trace,
    rank,
    invertible: Math.abs(det) > eps,
  };
}
