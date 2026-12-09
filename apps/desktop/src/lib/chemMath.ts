const ATOMIC_MASS: Record<string, number> = {
  H: 1.008, He: 4.0026, Li: 6.94, Be: 9.0122, B: 10.81, C: 12.011, N: 14.007, O: 15.999,
  F: 18.998, Ne: 20.18, Na: 22.99, Mg: 24.305, Al: 26.982, Si: 28.085, P: 30.974, S: 32.06,
  Cl: 35.45, Ar: 39.948, K: 39.098, Ca: 40.078, Ti: 47.867, Cr: 51.996, Mn: 54.938, Fe: 55.845,
  Co: 58.933, Ni: 58.693, Cu: 63.546, Zn: 65.38, Br: 79.904, Ag: 107.87, Sn: 118.71, I: 126.9,
  Ba: 137.33, Pt: 195.08, Au: 196.97, Hg: 200.59, Pb: 207.2, U: 238.03,
};

export interface ElementBreakdown {
  symbol: string;
  count: number;
  massContribution: number;
  massPercent: number;
}

export interface StoichiometryResult {
  ok: boolean;
  error?: string;
  formula: string;
  molarMass: number; // g/mol
  moles: number;
  molecules: number;
  breakdown: ElementBreakdown[];
}

const AVOGADRO = 6.02214076e23;

export function parseChemicalCounts(formula: string): Record<string, number> | null {
  const s = formula.trim();
  if (!s) return null;
  let i = 0;

  const parseGroup = (): Record<string, number> | null => {
    const counts: Record<string, number> = {};
    while (i < s.length) {
      const ch = s[i];
      if (ch === ')') break;
      if (ch === '(') {
        i++;
        const inner = parseGroup();
        if (!inner || s[i] !== ')') return null;
        i++;
        let multStr = '';
        while (i < s.length && /[0-9]/.test(s[i])) multStr += s[i++];
        const mult = multStr ? Number(multStr) : 1;
        for (const [el, cnt] of Object.entries(inner)) {
          counts[el] = (counts[el] || 0) + cnt * mult;
        }
        continue;
      }
      if (/[A-Z]/.test(ch)) {
        let sym = ch;
        i++;
        if (i < s.length && /[a-z]/.test(s[i])) {
          sym += s[i++];
        }
        if (!(sym in ATOMIC_MASS)) return null;
        let numStr = '';
        while (i < s.length && /[0-9]/.test(s[i])) numStr += s[i++];
        const cnt = numStr ? Number(numStr) : 1;
        counts[sym] = (counts[sym] || 0) + cnt;
        continue;
      }
      return null;
    }
    return counts;
  };

  const result = parseGroup();
  if (!result || i !== s.length || Object.keys(result).length === 0) return null;
  return result;
}

export function analyzeStoichiometry(formula: string, sampleGrams = 10): StoichiometryResult {
  const counts = parseChemicalCounts(formula);
  if (!counts) {
    return {
      ok: false,
      error: 'Enter a valid chemical formula (e.g. H2O, H2SO4, Ca(OH)2, C6H12O6)',
      formula,
      molarMass: 0,
      moles: 0,
      molecules: 0,
      breakdown: [],
    };
  }

  let molarMass = 0;
  for (const [sym, cnt] of Object.entries(counts)) {
    molarMass += ATOMIC_MASS[sym] * cnt;
  }

  const grams = Math.max(0, Number.isFinite(sampleGrams) ? sampleGrams : 0);
  const moles = molarMass > 0 ? grams / molarMass : 0;
  const molecules = moles * AVOGADRO;

  const breakdown: ElementBreakdown[] = Object.entries(counts).map(([symbol, count]) => {
    const massContribution = ATOMIC_MASS[symbol] * count;
    return {
      symbol,
      count,
      massContribution,
      massPercent: molarMass > 0 ? (massContribution / molarMass) * 100 : 0,
    };
  });

  return {
    ok: true,
    formula: formula.trim(),
    molarMass,
    moles,
    molecules,
    breakdown,
  };
}
