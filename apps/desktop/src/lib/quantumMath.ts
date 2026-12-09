export type QuantumPotential = 'box' | 'harmonic';

export interface QuantumSample {
  x: number;
  psi: number;
  prob: number;
}

export interface QuantumStateResult {
  samples: QuantumSample[];
  energyRatio: number; // E_n / E_1 (or hbar*omega units for harmonic)
  expectationX: number;
  nodes: number;
}

function hermite(n: number, x: number): number {
  if (n === 0) return 1;
  if (n === 1) return 2 * x;
  let h0 = 1;
  let h1 = 2 * x;
  for (let k = 2; k <= n; k++) {
    const h2 = 2 * x * h1 - 2 * (k - 1) * h0;
    h0 = h1;
    h1 = h2;
  }
  return h1;
}

function factorial(n: number): number {
  let f = 1;
  for (let i = 2; i <= n; i++) f *= i;
  return f;
}

export function evalBoxEigenstate(n: number, L: number, x: number): number {
  if (x <= 0 || x >= L) return 0;
  return Math.sqrt(2 / L) * Math.sin((n * Math.PI * x) / L);
}

export function evalHarmonicEigenstate(n: number, x: number): number {
  const norm = 1 / Math.sqrt(Math.pow(2, n) * factorial(n) * Math.sqrt(Math.PI));
  return norm * Math.exp((-x * x) / 2) * hermite(n, x);
}

export function computeQuantumState(
  potential: QuantumPotential,
  n1: number,
  n2: number | null,
  L: number,
  phase: number,
  steps = 120
): QuantumStateResult {
  const samples: QuantumSample[] = [];
  const xMin = potential === 'box' ? 0 : -4.2;
  const xMax = potential === 'box' ? L : 4.2;
  const dx = (xMax - xMin) / steps;

  let probSum = 0;
  let xProbSum = 0;

  for (let i = 0; i <= steps; i++) {
    const x = xMin + i * dx;
    let psiRe: number;
    let psiIm = 0;

    if (potential === 'box') {
      const p1 = evalBoxEigenstate(n1, L, x);
      if (n2 !== null && n2 !== n1) {
        const p2 = evalBoxEigenstate(n2, L, x);
        const invSq2 = Math.SQRT1_2;
        psiRe = invSq2 * (p1 + p2 * Math.cos(phase));
        psiIm = invSq2 * (p2 * Math.sin(phase));
      } else {
        psiRe = p1;
      }
    } else {
      const idx1 = Math.max(0, n1 - 1);
      const p1 = evalHarmonicEigenstate(idx1, x);
      if (n2 !== null && n2 !== n1) {
        const idx2 = Math.max(0, n2 - 1);
        const p2 = evalHarmonicEigenstate(idx2, x);
        const invSq2 = Math.SQRT1_2;
        psiRe = invSq2 * (p1 + p2 * Math.cos(phase));
        psiIm = invSq2 * (p2 * Math.sin(phase));
      } else {
        psiRe = p1;
      }
    }

    const prob = psiRe * psiRe + psiIm * psiIm;
    samples.push({ x, psi: psiRe, prob });
    probSum += prob * dx;
    xProbSum += x * prob * dx;
  }

  const expectationX = probSum > 1e-9 ? xProbSum / probSum : (xMin + xMax) / 2;
  const energyRatio = potential === 'box' ? n1 * n1 : n1 - 0.5;
  const nodes = Math.max(0, n1 - 1);

  return { samples, energyRatio, expectationX, nodes };
}
