/**
 * SPEC-053 · Pure, zero-eval Acid-Base Titration Curve & Buffer pH Engine.
 * Computes exact pH vs. titrant volume (mL) for Strong Acid (HCl) and Weak Acids
 * (Acetic pKa=4.76, Formic pKa=3.75, Carbonic pKa=6.35) titrated with strong base (NaOH).
 */

export interface AcidPreset {
  id: 'hcl' | 'acetic' | 'formic' | 'carbonic';
  name: string;
  formula: string;
  strong: boolean;
  pka: number;
}

export const ACID_PRESETS: AcidPreset[] = [
  { id: 'acetic', name: 'Acetic Acid', formula: 'CH₃COOH', strong: false, pka: 4.76 },
  { id: 'hcl', name: 'Hydrochloric Acid', formula: 'HCl', strong: true, pka: -6.3 },
  { id: 'formic', name: 'Formic Acid', formula: 'HCOOH', strong: false, pka: 3.75 },
  { id: 'carbonic', name: 'Carbonic Acid (1st)', formula: 'H₂CO₃', strong: false, pka: 6.35 },
];

export interface TitrationPoint {
  volMl: number;
  pH: number;
}

export interface TitrationAnalysis {
  acid: AcidPreset;
  points: TitrationPoint[];
  equivalenceVolMl: number;
  equivalencePh: number;
  halfEquivPh: number;
  initialPh: number;
}

const KW = 1e-14;

function solveWeakAcidPh(ca: number, cb: number, ka: number): number {
  // Solve exact charge balance [H+] + cb = Kw/[H+] + ca * Ka / ([H+] + Ka) via bisection on pH in [0, 14]
  let lo = 0;
  let hi = 14;
  for (let iter = 0; iter < 50; iter++) {
    const mid = 0.5 * (lo + hi);
    const h = Math.pow(10, -mid);
    const lhs = h + cb;
    const rhs = KW / h + (ca * ka) / (h + ka);
    if (lhs > rhs) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

export function computeTitrationCurve(params: {
  acidId: AcidPreset['id'];
  acidConcM: number;
  acidVolMl: number;
  baseConcM: number;
  samples?: number;
}): TitrationAnalysis {
  const acid = ACID_PRESETS.find((a) => a.id === params.acidId) || ACID_PRESETS[0];
  const ca0 = Math.max(0.01, params.acidConcM);
  const va = Math.max(5, params.acidVolMl);
  const cb0 = Math.max(0.01, params.baseConcM);
  const eqVol = (ca0 * va) / cb0;
  const maxVol = eqVol * 2.0;
  const samples = Math.max(40, params.samples ?? 80);
  const ka = Math.pow(10, -acid.pka);

  const phAt = (vb: number): number => {
    const vTot = va + vb;
    const ca = (ca0 * va) / vTot;
    const cb = (cb0 * vb) / vTot;
    if (acid.strong) {
      const diff = ca - cb;
      if (Math.abs(diff) < 1e-10) return 7.0;
      if (diff > 0) {
        const h = 0.5 * (diff + Math.sqrt(diff * diff + 4 * KW));
        return -Math.log10(h);
      }
      const oh = 0.5 * (-diff + Math.sqrt(diff * diff + 4 * KW));
      return 14 + Math.log10(oh);
    }
    return solveWeakAcidPh(ca, cb, ka);
  };

  const points: TitrationPoint[] = [];
  for (let i = 0; i <= samples; i++) {
    const volMl = (i / samples) * maxVol;
    points.push({ volMl, pH: phAt(volMl) });
  }

  return {
    acid,
    points,
    equivalenceVolMl: eqVol,
    equivalencePh: phAt(eqVol),
    halfEquivPh: phAt(eqVol * 0.5),
    initialPh: phAt(0),
  };
}
