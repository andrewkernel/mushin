export interface RcCircuitAnalysis {
  tauSec: number;
  cutoffHz: number;
  maxCurrentMa: number;
  storedEnergyMj: number;
  chargingCurve: Array<{ tMs: number; vCap: number }>;
  dischargingCurve: Array<{ tMs: number; vCap: number }>;
}

/**
 * Computes first-order RC circuit time constant, -3dB cutoff frequency,
 * peak current, stored capacitor energy, and 5*tau step/discharge curves.
 */
export function analyzeRcCircuit(
  resistanceOhm: number,
  capacitanceUf: number,
  sourceVolts: number,
  steps = 80
): RcCircuitAnalysis {
  const R = Math.max(1, resistanceOhm);
  const C = Math.max(1e-9, capacitanceUf * 1e-6);
  const Vs = Math.max(0.1, sourceVolts);

  const tauSec = R * C;
  const cutoffHz = 1 / (2 * Math.PI * tauSec);
  const maxCurrentMa = (Vs / R) * 1000;
  const storedEnergyMj = 0.5 * C * Vs * Vs * 1000;

  const tMax = 5 * tauSec;
  const chargingCurve: Array<{ tMs: number; vCap: number }> = [];
  const dischargingCurve: Array<{ tMs: number; vCap: number }> = [];

  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * tMax;
    const expTerm = Math.exp(-t / tauSec);
    chargingCurve.push({ tMs: t * 1000, vCap: Vs * (1 - expTerm) });
    dischargingCurve.push({ tMs: t * 1000, vCap: Vs * expTerm });
  }

  return {
    tauSec,
    cutoffHz,
    maxCurrentMa,
    storedEnergyMj,
    chargingCurve,
    dischargingCurve,
  };
}
