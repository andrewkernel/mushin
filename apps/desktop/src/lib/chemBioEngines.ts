/**
 * Chemistry & Quantum Atomic Structure Engines:
 * - SPEC-044 · Organic Chemistry SMILES Formula & Functional-Group Analyzer
 * - SPEC-046 · 3D Atomic Orbital Quantum Numbers & Hybridization Analyzer
 */

/* SPEC-044 · SMILES Analyzer */
export function analyzeSmiles(smiles: string): {
  atoms: Record<string, number>;
  ringCount: number;
  doubleBonds: number;
  tripleBonds: number;
  functionalGroups: string[];
} | null {
  const s = smiles.trim();
  if (!s) return null;
  const atoms: Record<string, number> = {};
  const ringDigits = new Set<string>();
  let doubleBonds = 0;
  let tripleBonds = 0;

  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '=') {
      doubleBonds++;
      continue;
    }
    if (ch === '#') {
      tripleBonds++;
      continue;
    }
    if (ch >= '1' && ch <= '9') {
      ringDigits.add(ch);
      continue;
    }
    if (s.slice(i, i + 2) === 'Cl' || s.slice(i, i + 2) === 'Br') {
      const el = s.slice(i, i + 2);
      atoms[el] = (atoms[el] || 0) + 1;
      i++;
      continue;
    }
    if ('BCNOPSFIbcnops'.includes(ch)) {
      const el = ch.toUpperCase();
      atoms[el] = (atoms[el] || 0) + 1;
    }
  }

  const functionalGroups: string[] = [];
  if (/c1ccccc1/i.test(s)) functionalGroups.push('Aromatic Benzene Ring');
  if (/C\(=O\)O/i.test(s)) functionalGroups.push('Carboxylic Acid (-COOH)');
  else if (/C=O|C\(=O\)/i.test(s)) functionalGroups.push('Carbonyl (C=O)');
  if (/O$/.test(s) || /CO/.test(s)) functionalGroups.push('Hydroxyl / Ether');
  if (/N/.test(s)) functionalGroups.push('Amine / Nitrogenous');
  if (/C#N/.test(s)) functionalGroups.push('Nitrile (-C≡N)');

  return {
    atoms,
    ringCount: ringDigits.size,
    doubleBonds,
    tripleBonds,
    functionalGroups,
  };
}

/* SPEC-046 · Atomic Orbital Quantum Number Analyzer */
export function analyzeAtomicOrbital(n: number, l: number, ml: number) {
  if (!Number.isInteger(n) || n < 1 || !Number.isInteger(l) || l < 0 || l >= n || !Number.isInteger(ml) || Math.abs(ml) > l) {
    return null;
  }
  const letters = ['s', 'p', 'd', 'f', 'g'];
  const subshell = `${n}${letters[l] || `l=${l}`}`;
  const radialNodes = n - l - 1;
  const angularNodes = l;
  const totalNodes = n - 1;
  const maxElectronsInSubshell = 2 * (2 * l + 1);
  return { subshell, radialNodes, angularNodes, totalNodes, maxElectronsInSubshell };
}
