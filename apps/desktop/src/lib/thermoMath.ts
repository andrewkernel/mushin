/**
 * Pure, zero-eval Thermodynamics engine for Mushin.
 * Computes Ideal Gas and Van der Waals P-V isotherms, isothermal expansion work,
 * and Carnot heat engine efficiency.
 */

export const GAS_CONSTANT_R = 0.082057; // L·atm/(mol·K)
export const GAS_CONSTANT_J = 8.314462618; // J/(mol·K)

export interface VanDerWaalsGas {
  id: 'co2' | 'h2o' | 'n2' | 'he';
  name: string;
  formula: string;
  a: number; // L^2·atm/mol^2
  b: number; // L/mol
  tc: number; // Critical temperature (K)
}

export const VDW_GASES: VanDerWaalsGas[] = [
  { id: 'co2', name: 'Carbon Dioxide', formula: 'CO₂', a: 3.592, b: 0.04267, tc: 304.2 },
  { id: 'h2o', name: 'Water Vapor', formula: 'H₂O', a: 5.464, b: 0.03049, tc: 647.1 },
  { id: 'n2', name: 'Nitrogen', formula: 'N₂', a: 1.39, b: 0.03913, tc: 126.2 },
  { id: 'he', name: 'Helium', formula: 'He', a: 0.0341, b: 0.0237, tc: 5.19 },
];

export interface PvPoint {
  v: number;
  pIdeal: number;
  pVdw: number;
}

export interface ThermoAnalysis {
  gas: VanDerWaalsGas;
  points: PvPoint[];
  carnotEfficiency: number; // 0..1
  isothermalWorkJ: number; // J for V1 -> V2
  subcritical: boolean;
  maxPressure: number;
}

export function computeThermoAnalysis(params: {
  gasId: VanDerWaalsGas['id'];
  tempHotK: number;
  tempColdK: number;
  moles: number;
  vMin?: number;
  vMax?: number;
  samples?: number;
}): ThermoAnalysis {
  const gas = VDW_GASES.find((g) => g.id === params.gasId) || VDW_GASES[0];
  const n = Math.max(0.1, params.moles);
  const Th = Math.max(50, params.tempHotK);
  const Tc = Math.max(10, Math.min(Th - 1, params.tempColdK));
  const excludedV = n * gas.b;
  const vMin = Math.max(params.vMin ?? 0.12, excludedV * 1.45);
  const vMax = Math.max(vMin + 0.5, params.vMax ?? 1.6);
  const samples = Math.max(16, params.samples ?? 64);

  const points: PvPoint[] = [];
  let maxPressure = 1;

  for (let i = 0; i < samples; i++) {
    const v = vMin + (i / (samples - 1)) * (vMax - vMin);
    const pIdeal = (n * GAS_CONSTANT_R * Th) / v;
    const pVdw = (n * GAS_CONSTANT_R * Th) / (v - n * gas.b) - (gas.a * n * n) / (v * v);
    const clampedIdeal = Math.min(pIdeal, 300);
    const clampedVdw = Math.max(0, Math.min(pVdw, 300));
    maxPressure = Math.max(maxPressure, clampedIdeal, clampedVdw);
    points.push({ v, pIdeal: clampedIdeal, pVdw: clampedVdw });
  }

  const carnotEfficiency = Math.max(0, Math.min(1, 1 - Tc / Th));
  const isothermalWorkJ = n * GAS_CONSTANT_J * Th * Math.log(vMax / vMin);
  const subcritical = Th < gas.tc;

  return {
    gas,
    points,
    carnotEfficiency,
    isothermalWorkJ,
    subcritical,
    maxPressure,
  };
}
