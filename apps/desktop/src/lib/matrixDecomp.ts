/**
 * SPEC-023 · Matrix Decompositions Engine (LU, Gram-Schmidt QR, Cholesky, RREF).
 * Pure, zero-eval linear algebra for n x n matrices (n <= 6).
 */

export function luDecomposition(A: number[][]): { L: number[][]; U: number[][] } | null {
  const n = A.length;
  if (n === 0 || A.some((r) => r.length !== n)) return null;
  const L: number[][] = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (__, j) => (i === j ? 1 : 0)));
  const U = Array.from({ length: n }, () => new Array<number>(n).fill(0));

  for (let i = 0; i < n; i++) {
    for (let k = i; k < n; k++) {
      let sum = 0;
      for (let j = 0; j < i; j++) sum += L[i][j] * U[j][k];
      U[i][k] = A[i][k] - sum;
    }
    if (Math.abs(U[i][i]) < 1e-12) return null;
    for (let k = i + 1; k < n; k++) {
      let sum = 0;
      for (let j = 0; j < i; j++) sum += L[k][j] * U[j][i];
      L[k][i] = (A[k][i] - sum) / U[i][i];
    }
  }
  return { L, U };
}

export function qrDecomposition(A: number[][]): { Q: number[][]; R: number[][] } | null {
  const m = A.length;
  if (m === 0) return null;
  const n = A[0].length;
  if (n === 0 || A.some((r) => r.length !== n)) return null;

  const Q = Array.from({ length: m }, () => new Array<number>(n).fill(0));
  const R = Array.from({ length: n }, () => new Array<number>(n).fill(0));

  for (let j = 0; j < n; j++) {
    const v = A.map((row) => row[j]);
    for (let i = 0; i < j; i++) {
      let dot = 0;
      for (let r = 0; r < m; r++) dot += Q[r][i] * v[r];
      R[i][j] = dot;
      for (let r = 0; r < m; r++) v[r] -= dot * Q[r][i];
    }
    const norm = Math.hypot(...v);
    if (norm < 1e-12) return null;
    R[j][j] = norm;
    for (let r = 0; r < m; r++) Q[r][j] = v[r] / norm;
  }
  return { Q, R };
}

export function choleskyDecomposition(A: number[][]): number[][] | null {
  const n = A.length;
  if (n === 0 || A.some((r) => r.length !== n)) return null;
  const L = Array.from({ length: n }, () => new Array<number>(n).fill(0));

  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let sum = 0;
      for (let k = 0; k < j; k++) sum += L[i][k] * L[j][k];
      if (i === j) {
        const diag = A[i][i] - sum;
        if (diag <= 1e-12) return null; // Not symmetric positive-definite
        L[i][j] = Math.sqrt(diag);
      } else {
        L[i][j] = (A[i][j] - sum) / L[j][j];
      }
    }
  }
  return L;
}

export function rrefMatrix(A: number[][]): number[][] {
  const m = A.length;
  if (m === 0) return [];
  const n = A[0].length;
  const M = A.map((row) => [...row]);
  let lead = 0;
  for (let r = 0; r < m; r++) {
    if (lead >= n) break;
    let i = r;
    while (Math.abs(M[i][lead]) < 1e-10) {
      i++;
      if (i === m) {
        i = r;
        lead++;
        if (lead === n) return M;
      }
    }
    [M[i], M[r]] = [M[r], M[i]];
    const lv = M[r][lead];
    for (let j = 0; j < n; j++) M[r][j] /= lv;
    for (let k = 0; k < m; k++) {
      if (k === r) continue;
      const f = M[k][lead];
      for (let j = 0; j < n; j++) M[k][j] -= f * M[r][j];
    }
    lead++;
  }
  return M;
}
