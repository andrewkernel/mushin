/**
 * Pure, zero-eval Signals & Control Systems Bode Plot engine.
 * Evaluates 1st-order Low-Pass / High-Pass and 2nd-order RLC/Control
 * transfer functions H(jw) on logarithmic frequency grids.
 */

export type BodeFilterKind = 'lowpass1' | 'highpass1' | 'lowpass2' | 'bandpass2';

export interface BodePoint {
  freqHz: number;
  logFreq: number;
  magDb: number;
  phaseDeg: number;
}

export interface BodeAnalysis {
  kind: BodeFilterKind;
  cutoffHz: number;
  damping: number;
  qFactor: number;
  resonantPeakDb: number;
  points: BodePoint[];
}

export function computeBodeResponse(params: {
  kind: BodeFilterKind;
  cutoffHz: number;
  damping: number;
  samples?: number;
}): BodeAnalysis {
  const fc = Math.max(1, params.cutoffHz);
  const zeta = Math.max(0.05, Math.min(2.5, params.damping));
  const wn = 2 * Math.PI * fc;
  const samples = Math.max(30, params.samples ?? 90);

  // Span 2 decades below to 2 decades above cutoff frequency
  const logMin = Math.log10(fc) - 2;
  const logMax = Math.log10(fc) + 2;

  const points: BodePoint[] = [];
  let maxDb = -120;

  for (let i = 0; i < samples; i++) {
    const logFreq = logMin + (i / (samples - 1)) * (logMax - logMin);
    const freqHz = Math.pow(10, logFreq);
    const w = 2 * Math.PI * freqHz;
    const u = w / wn; // normalized frequency

    let re: number;
    let im: number;

    if (params.kind === 'lowpass1') {
      // H(jw) = 1 / (1 + j u)
      const denom = 1 + u * u;
      re = 1 / denom;
      im = -u / denom;
    } else if (params.kind === 'highpass1') {
      // H(jw) = j u / (1 + j u) = (u^2 + j u) / (1 + u^2)
      const denom = 1 + u * u;
      re = (u * u) / denom;
      im = u / denom;
    } else if (params.kind === 'lowpass2') {
      // H(jw) = 1 / ((1 - u^2) + j (2 * zeta * u))
      const a = 1 - u * u;
      const b = 2 * zeta * u;
      const denom = a * a + b * b;
      re = a / denom;
      im = -b / denom;
    } else {
      // Bandpass 2nd-order: H(jw) = (j * 2 * zeta * u) / ((1 - u^2) + j (2 * zeta * u))
      const a = 1 - u * u;
      const b = 2 * zeta * u;
      const denom = a * a + b * b;
      re = (b * b) / denom;
      im = (a * b) / denom;
    }

    const mag = Math.max(1e-6, Math.hypot(re, im));
    const magDb = 20 * Math.log10(mag);
    const phaseDeg = (Math.atan2(im, re) * 180) / Math.PI;
    if (magDb > maxDb) maxDb = magDb;

    points.push({ freqHz, logFreq, magDb, phaseDeg });
  }

  const qFactor = 1 / (2 * zeta);
  return {
    kind: params.kind,
    cutoffHz: fc,
    damping: zeta,
    qFactor,
    resonantPeakDb: maxDb,
    points,
  };
}
