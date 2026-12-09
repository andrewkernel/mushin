/**
 * Pure, zero-eval Engineering & Physics Lab Engines:
 * - SPEC-041 · Mohr's Circle & Principal Stress (MechE/Civil)
 * - SPEC-043 · Operational Amplifier Topology Calculator (EE)
 * - SPEC-045 · Michaelis-Menten Enzyme Kinetics (Bio/Chem)
 * - SPEC-052 · Special Relativity Lorentz Boost & Spacetime (Physics)
 * - SPEC-058 · Bernoulli & Pipe Flow Reynolds Number (Fluid Mech)
 */

/* SPEC-041 · Mohr's Circle */
export function computeMohrsCircle(sigmaX: number, sigmaY: number, tauXY: number) {
  const center = 0.5 * (sigmaX + sigmaY);
  const radius = Math.hypot(0.5 * (sigmaX - sigmaY), tauXY);
  const sigma1 = center + radius;
  const sigma2 = center - radius;
  const maxShear = radius;
  const principalAngleDeg = (0.5 * Math.atan2(2 * tauXY, sigmaX - sigmaY) * 180) / Math.PI;
  const vonMises = Math.sqrt(sigma1 * sigma1 - sigma1 * sigma2 + sigma2 * sigma2);
  return { center, radius, sigma1, sigma2, maxShear, principalAngleDeg, vonMises };
}

/* SPEC-043 · Op-Amp Topologies */
export type OpAmpTopology = 'inverting' | 'non-inverting' | 'buffer' | 'difference';
export function computeOpAmp(params: {
  topology: OpAmpTopology;
  rInOhm: number;
  rFeedbackOhm: number;
  vIn: number;
  vIn2?: number;
}) {
  const rIn = Math.max(1, params.rInOhm);
  const rf = Math.max(0, params.rFeedbackOhm);
  let gain = 1;
  let vOut = params.vIn;
  if (params.topology === 'inverting') {
    gain = -rf / rIn;
    vOut = gain * params.vIn;
  } else if (params.topology === 'non-inverting') {
    gain = 1 + rf / rIn;
    vOut = gain * params.vIn;
  } else if (params.topology === 'difference') {
    gain = rf / rIn;
    vOut = gain * ((params.vIn2 ?? 0) - params.vIn);
  }
  const gainDb = 20 * Math.log10(Math.max(1e-6, Math.abs(gain)));
  return { gain, gainDb, vOut };
}

/* SPEC-045 · Michaelis-Menten Enzyme Kinetics */
export function computeEnzymeKinetics(params: {
  vMax: number;
  km: number;
  inhibitorConc?: number;
  ki?: number;
  inhibitionMode?: 'none' | 'competitive' | 'noncompetitive';
  maxSub?: number;
}) {
  const vMax0 = Math.max(0.1, params.vMax);
  const km0 = Math.max(0.05, params.km);
  const iConc = Math.max(0, params.inhibitorConc ?? 0);
  const ki = Math.max(0.05, params.ki ?? 1);
  const alpha = 1 + iConc / ki;

  const effKm = params.inhibitionMode === 'competitive' ? km0 * alpha : km0;
  const effVmax = params.inhibitionMode === 'noncompetitive' ? vMax0 / alpha : vMax0;
  const maxS = params.maxSub ?? km0 * 8;

  const points: Array<{ s: number; v: number }> = [];
  for (let i = 0; i <= 50; i++) {
    const s = (i / 50) * maxS;
    const v = (effVmax * s) / (effKm + s);
    points.push({ s, v });
  }
  return { effVmax, effKm, points };
}

/* SPEC-052 · Special Relativity */
export function computeLorentzTransform(betaRaw: number, t: number, x: number) {
  const beta = Math.max(-0.995, Math.min(0.995, betaRaw));
  const gamma = 1 / Math.sqrt(1 - beta * beta);
  const tPrime = gamma * (t - beta * x);
  const xPrime = gamma * (x - beta * t);
  const dopplerFactor = Math.sqrt((1 + beta) / (1 - beta));
  return { beta, gamma, tPrime, xPrime, dopplerFactor };
}

/* SPEC-058 · Bernoulli & Pipe Flow Reynolds Number */
export function computePipeFlow(params: {
  densityKgM3: number;
  viscosityPaS: number;
  diameterM: number;
  velocity1: number;
  diameter2M: number;
  p1Pa: number;
}) {
  const d1 = Math.max(0.001, params.diameterM);
  const d2 = Math.max(0.001, params.diameter2M);
  const a1 = Math.PI * (d1 / 2) ** 2;
  const a2 = Math.PI * (d2 / 2) ** 2;
  const flowRateM3S = a1 * params.velocity1;
  const velocity2 = flowRateM3S / a2;
  const reynolds = (params.densityKgM3 * params.velocity1 * d1) / Math.max(1e-9, params.viscosityPaS);
  const regime: 'Laminar' | 'Transitional' | 'Turbulent' =
    reynolds < 2300 ? 'Laminar' : reynolds <= 4000 ? 'Transitional' : 'Turbulent';
  const p2Pa =
    params.p1Pa + 0.5 * params.densityKgM3 * (params.velocity1 ** 2 - velocity2 ** 2);
  return { flowRateM3S, velocity2, reynolds, regime, p2Pa };
}
