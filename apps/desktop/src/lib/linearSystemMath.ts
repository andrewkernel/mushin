/**
 * Zero-eval Gaussian Elimination with Partial Pivoting for 2x2 and 3x3
 * linear systems (Ax = b), returning step-by-step row operations and exact classification.
 */

export interface LinearSystemStep {
  description: string;
  matrix: number[][];
}

export interface LinearSystemResult {
  status: 'unique' | 'singular';
  solution: number[] | null;
  steps: LinearSystemStep[];
  residualNorm: number | null;
}

function cloneMatrix(m: number[][]): number[][] {
  return m.map((r) => [...r]);
}

function fmt(n: number): string {
  if (Math.abs(n) < 1e-10) return '0';
  if (Math.abs(n - Math.round(n)) < 1e-6) return String(Math.round(n));
  return Number(n.toFixed(3)).toString();
}

export function solveLinearSystem(A: number[][], b: number[]): LinearSystemResult {
  const n = A.length;
  if (n === 0 || b.length !== n) {
    return { status: 'singular', solution: null, steps: [], residualNorm: null };
  }

  const aug: number[][] = A.map((row, i) => [...row, b[i]]);
  const steps: LinearSystemStep[] = [
    { description: 'Initial augmented matrix [A | b]', matrix: cloneMatrix(aug) },
  ];

  // Forward elimination with partial pivoting
  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxAbs = Math.abs(aug[col][col]);
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(aug[r][col]) > maxAbs) {
        maxAbs = Math.abs(aug[r][col]);
        pivotRow = r;
      }
    }

    if (maxAbs < 1e-10) {
      return { status: 'singular', solution: null, steps, residualNorm: null };
    }

    if (pivotRow !== col) {
      const tmp = aug[col];
      aug[col] = aug[pivotRow];
      aug[pivotRow] = tmp;
      steps.push({
        description: `Swap R${col + 1} ↔ R${pivotRow + 1}`,
        matrix: cloneMatrix(aug),
      });
    }

    const pivot = aug[col][col];
    if (Math.abs(pivot - 1) > 1e-9) {
      for (let c = col; c <= n; c++) aug[col][c] /= pivot;
      steps.push({
        description: `Scale R${col + 1} ← R${col + 1} / ${fmt(pivot)}`,
        matrix: cloneMatrix(aug),
      });
    }

    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = aug[r][col];
      if (Math.abs(factor) < 1e-10) continue;
      for (let c = col; c <= n; c++) {
        aug[r][c] -= factor * aug[col][c];
      }
      steps.push({
        description: `R${r + 1} ← R${r + 1} − (${fmt(factor)})·R${col + 1}`,
        matrix: cloneMatrix(aug),
      });
    }
  }

  const solution = aug.map((row) => {
    const v = row[n];
    return Math.abs(v) < 1e-10 ? 0 : Number(v.toFixed(6));
  });

  // Compute ||Ax - b||_2 residual for verification
  let sqErr = 0;
  for (let i = 0; i < n; i++) {
    let ax = 0;
    for (let j = 0; j < n; j++) ax += A[i][j] * solution[j];
    sqErr += (ax - b[i]) * (ax - b[i]);
  }

  return {
    status: 'unique',
    solution,
    steps,
    residualNorm: Math.sqrt(sqErr),
  };
}
