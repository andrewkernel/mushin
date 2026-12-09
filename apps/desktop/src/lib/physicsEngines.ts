/**
 * Pure, zero-eval Physics & Engineering Engines:
 * - SPEC-035 · Dimensionless Numbers (Reynolds, Mach, Froude, Nusselt)
 * - SPEC-042 · RF Smith Chart Reflection Coefficient & VSWR
 * - SPEC-050 · Simply-Supported Beam Shear & Bending Moment
 * - SPEC-051 · 2D Electrostatic Field & Potential Superposition
 * - SPEC-059 · Keplerian Orbital Mechanics & Hohmann Transfer Delta-V
 */

/* SPEC-035 · Dimensionless Groups */
export function computeDimensionlessGroups(params: {
  velocity: number;
  length: number;
  density?: number;
  viscosity?: number;
  speedOfSound?: number;
  gravity?: number;
}) {
  const g = params.gravity ?? 9.81;
  const c = params.speedOfSound ?? 343;
  const rho = params.density ?? 1.225;
  const mu = params.viscosity ?? 1.81e-5;
  const reynolds = (rho * params.velocity * params.length) / Math.max(1e-12, mu);
  const mach = params.velocity / Math.max(1e-6, c);
  const froude = params.velocity / Math.sqrt(Math.max(1e-9, g * params.length));
  return { reynolds, mach, froude };
}

/* SPEC-042 · RF Smith Chart Impedance & VSWR */
export function computeSmithChartPoint(zLoadRe: number, zLoadIm: number, z0 = 50) {
  const r = zLoadRe / z0;
  const x = zLoadIm / z0;
  // Gamma = (z - 1) / (z + 1)
  const numRe = r - 1;
  const numIm = x;
  const denRe = r + 1;
  const denIm = x;
  const denSq = Math.max(1e-12, denRe * denRe + denIm * denIm);
  const gammaRe = (numRe * denRe + numIm * denIm) / denSq;
  const gammaIm = (numIm * denRe - numRe * denIm) / denSq;
  const gammaMag = Math.min(0.99999, Math.hypot(gammaRe, gammaIm));
  const vswr = (1 + gammaMag) / (1 - gammaMag);
  const returnLossDb = -20 * Math.log10(Math.max(1e-6, gammaMag));
  return { gammaRe, gammaIm, gammaMag, vswr, returnLossDb };
}

/* SPEC-050 · Simply-Supported Beam with Point Load P at position a */
export function computeBeamDiagrams(lengthM: number, loadN: number, loadPosM: number) {
  const L = Math.max(0.1, lengthM);
  const a = Math.max(0, Math.min(L, loadPosM));
  const b = L - a;
  const rA = (loadN * b) / L;
  const rB = (loadN * a) / L;
  const maxMomentNm = (loadN * a * b) / L;
  const maxShearN = Math.max(Math.abs(rA), Math.abs(rB));
  return { rA, rB, maxMomentNm, maxShearN };
}

/* SPEC-051 · 2D Electrostatic Field & Potential */
export function computeElectricField2D(
  charges: Array<{ q: number; x: number; y: number }>,
  px: number,
  py: number
) {
  const K_E = 8.9875517923e9;
  let ex = 0;
  let ey = 0;
  let potentialV = 0;
  for (const c of charges) {
    const dx = px - c.x;
    const dy = py - c.y;
    const r2 = Math.max(1e-6, dx * dx + dy * dy);
    const r = Math.sqrt(r2);
    const eMag = (K_E * c.q) / r2;
    ex += eMag * (dx / r);
    ey += eMag * (dy / r);
    potentialV += (K_E * c.q) / r;
  }
  return { ex, ey, magnitude: Math.hypot(ex, ey), potentialV };
}

/* SPEC-059 · Hohmann Orbital Transfer Delta-V */
export function computeHohmannTransfer(r1Km: number, r2Km: number, muKm3S2 = 398600.4418) {
  const r1 = Math.max(100, r1Km);
  const r2 = Math.max(100, r2Km);
  const v1 = Math.sqrt(muKm3S2 / r1);
  const v2 = Math.sqrt(muKm3S2 / r2);
  const aTrans = 0.5 * (r1 + r2);
  const vTrans1 = Math.sqrt(muKm3S2 * (2 / r1 - 1 / aTrans));
  const vTrans2 = Math.sqrt(muKm3S2 * (2 / r2 - 1 / aTrans));
  const dv1 = Math.abs(vTrans1 - v1);
  const dv2 = Math.abs(v2 - vTrans2);
  const transferTimeSec = Math.PI * Math.sqrt(Math.pow(aTrans, 3) / muKm3S2);
  return { dv1, dv2, totalDeltaVKmS: dv1 + dv2, transferTimeSec };
}
