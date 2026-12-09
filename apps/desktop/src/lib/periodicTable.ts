export interface ElementData {
  z: number;
  symbol: string;
  name: string;
  mass: number;
  category: 'nonmetal' | 'noble' | 'alkali' | 'alkaline' | 'metalloid' | 'halogen' | 'transition' | 'post-transition' | 'actinide';
  electronegativity: number | null;
  config: string;
}

export const PERIODIC_ELEMENTS: ElementData[] = [
  { z: 1, symbol: 'H', name: 'Hydrogen', mass: 1.008, category: 'nonmetal', electronegativity: 2.2, config: '1s1' },
  { z: 2, symbol: 'He', name: 'Helium', mass: 4.0026, category: 'noble', electronegativity: null, config: '1s2' },
  { z: 3, symbol: 'Li', name: 'Lithium', mass: 6.94, category: 'alkali', electronegativity: 0.98, config: '[He] 2s1' },
  { z: 4, symbol: 'Be', name: 'Beryllium', mass: 9.0122, category: 'alkaline', electronegativity: 1.57, config: '[He] 2s2' },
  { z: 5, symbol: 'B', name: 'Boron', mass: 10.81, category: 'metalloid', electronegativity: 2.04, config: '[He] 2s2 2p1' },
  { z: 6, symbol: 'C', name: 'Carbon', mass: 12.011, category: 'nonmetal', electronegativity: 2.55, config: '[He] 2s2 2p2' },
  { z: 7, symbol: 'N', name: 'Nitrogen', mass: 14.007, category: 'nonmetal', electronegativity: 3.04, config: '[He] 2s2 2p3' },
  { z: 8, symbol: 'O', name: 'Oxygen', mass: 15.999, category: 'nonmetal', electronegativity: 3.44, config: '[He] 2s2 2p4' },
  { z: 9, symbol: 'F', name: 'Fluorine', mass: 18.998, category: 'halogen', electronegativity: 3.98, config: '[He] 2s2 2p5' },
  { z: 10, symbol: 'Ne', name: 'Neon', mass: 20.18, category: 'noble', electronegativity: null, config: '[He] 2s2 2p6' },
  { z: 11, symbol: 'Na', name: 'Sodium', mass: 22.99, category: 'alkali', electronegativity: 0.93, config: '[Ne] 3s1' },
  { z: 12, symbol: 'Mg', name: 'Magnesium', mass: 24.305, category: 'alkaline', electronegativity: 1.31, config: '[Ne] 3s2' },
  { z: 13, symbol: 'Al', name: 'Aluminum', mass: 26.982, category: 'post-transition', electronegativity: 1.61, config: '[Ne] 3s2 3p1' },
  { z: 14, symbol: 'Si', name: 'Silicon', mass: 28.085, category: 'metalloid', electronegativity: 1.9, config: '[Ne] 3s2 3p2' },
  { z: 15, symbol: 'P', name: 'Phosphorus', mass: 30.974, category: 'nonmetal', electronegativity: 2.19, config: '[Ne] 3s2 3p3' },
  { z: 16, symbol: 'S', name: 'Sulfur', mass: 32.06, category: 'nonmetal', electronegativity: 2.58, config: '[Ne] 3s2 3p4' },
  { z: 17, symbol: 'Cl', name: 'Chlorine', mass: 35.45, category: 'halogen', electronegativity: 3.16, config: '[Ne] 3s2 3p5' },
  { z: 18, symbol: 'Ar', name: 'Argon', mass: 39.948, category: 'noble', electronegativity: null, config: '[Ne] 3s2 3p6' },
  { z: 19, symbol: 'K', name: 'Potassium', mass: 39.098, category: 'alkali', electronegativity: 0.82, config: '[Ar] 4s1' },
  { z: 20, symbol: 'Ca', name: 'Calcium', mass: 40.078, category: 'alkaline', electronegativity: 1.0, config: '[Ar] 4s2' },
  { z: 21, symbol: 'Sc', name: 'Scandium', mass: 44.956, category: 'transition', electronegativity: 1.36, config: '[Ar] 3d1 4s2' },
  { z: 22, symbol: 'Ti', name: 'Titanium', mass: 47.867, category: 'transition', electronegativity: 1.54, config: '[Ar] 3d2 4s2' },
  { z: 23, symbol: 'V', name: 'Vanadium', mass: 50.942, category: 'transition', electronegativity: 1.63, config: '[Ar] 3d3 4s2' },
  { z: 24, symbol: 'Cr', name: 'Chromium', mass: 51.996, category: 'transition', electronegativity: 1.66, config: '[Ar] 3d5 4s1' },
  { z: 25, symbol: 'Mn', name: 'Manganese', mass: 54.938, category: 'transition', electronegativity: 1.55, config: '[Ar] 3d5 4s2' },
  { z: 26, symbol: 'Fe', name: 'Iron', mass: 55.845, category: 'transition', electronegativity: 1.83, config: '[Ar] 3d6 4s2' },
  { z: 27, symbol: 'Co', name: 'Cobalt', mass: 58.933, category: 'transition', electronegativity: 1.88, config: '[Ar] 3d7 4s2' },
  { z: 28, symbol: 'Ni', name: 'Nickel', mass: 58.693, category: 'transition', electronegativity: 1.91, config: '[Ar] 3d8 4s2' },
  { z: 29, symbol: 'Cu', name: 'Copper', mass: 63.546, category: 'transition', electronegativity: 1.9, config: '[Ar] 3d10 4s1' },
  { z: 30, symbol: 'Zn', name: 'Zinc', mass: 65.38, category: 'transition', electronegativity: 1.65, config: '[Ar] 3d10 4s2' },
  { z: 31, symbol: 'Ga', name: 'Gallium', mass: 69.723, category: 'post-transition', electronegativity: 1.81, config: '[Ar] 3d10 4s2 4p1' },
  { z: 32, symbol: 'Ge', name: 'Germanium', mass: 72.63, category: 'metalloid', electronegativity: 2.01, config: '[Ar] 3d10 4s2 4p2' },
  { z: 33, symbol: 'As', name: 'Arsenic', mass: 74.922, category: 'metalloid', electronegativity: 2.18, config: '[Ar] 3d10 4s2 4p3' },
  { z: 34, symbol: 'Se', name: 'Selenium', mass: 78.971, category: 'nonmetal', electronegativity: 2.55, config: '[Ar] 3d10 4s2 4p4' },
  { z: 35, symbol: 'Br', name: 'Bromine', mass: 79.904, category: 'halogen', electronegativity: 2.96, config: '[Ar] 3d10 4s2 4p5' },
  { z: 36, symbol: 'Kr', name: 'Krypton', mass: 83.798, category: 'noble', electronegativity: 3.0, config: '[Ar] 3d10 4s2 4p6' },
  { z: 47, symbol: 'Ag', name: 'Silver', mass: 107.87, category: 'transition', electronegativity: 1.93, config: '[Kr] 4d10 5s1' },
  { z: 50, symbol: 'Sn', name: 'Tin', mass: 118.71, category: 'post-transition', electronegativity: 1.96, config: '[Kr] 4d10 5s2 5p2' },
  { z: 53, symbol: 'I', name: 'Iodine', mass: 126.9, category: 'halogen', electronegativity: 2.66, config: '[Kr] 4d10 5s2 5p5' },
  { z: 54, symbol: 'Xe', name: 'Xenon', mass: 131.29, category: 'noble', electronegativity: 2.6, config: '[Kr] 4d10 5s2 5p6' },
  { z: 55, symbol: 'Cs', name: 'Cesium', mass: 132.91, category: 'alkali', electronegativity: 0.79, config: '[Xe] 6s1' },
  { z: 56, symbol: 'Ba', name: 'Barium', mass: 137.33, category: 'alkaline', electronegativity: 0.89, config: '[Xe] 6s2' },
  { z: 74, symbol: 'W', name: 'Tungsten', mass: 183.84, category: 'transition', electronegativity: 2.36, config: '[Xe] 4f14 5d4 6s2' },
  { z: 78, symbol: 'Pt', name: 'Platinum', mass: 195.08, category: 'transition', electronegativity: 2.28, config: '[Xe] 4f14 5d9 6s1' },
  { z: 79, symbol: 'Au', name: 'Gold', mass: 196.97, category: 'transition', electronegativity: 2.54, config: '[Xe] 4f14 5d10 6s1' },
  { z: 80, symbol: 'Hg', name: 'Mercury', mass: 200.59, category: 'transition', electronegativity: 2.0, config: '[Xe] 4f14 5d10 6s2' },
  { z: 82, symbol: 'Pb', name: 'Lead', mass: 207.2, category: 'post-transition', electronegativity: 2.33, config: '[Xe] 4f14 5d10 6s2 6p2' },
  { z: 92, symbol: 'U', name: 'Uranium', mass: 238.03, category: 'actinide', electronegativity: 1.38, config: '[Rn] 5f3 6d1 7s2' },
];

const ELEMENT_BY_SYMBOL = new Map<string, ElementData>(
  PERIODIC_ELEMENTS.map((el) => [el.symbol, el])
);

export function searchElements(query: string): ElementData[] {
  const q = query.trim().toLowerCase();
  if (!q) return PERIODIC_ELEMENTS.slice(0, 18);
  return PERIODIC_ELEMENTS.filter(
    (el) =>
      el.symbol.toLowerCase() === q ||
      el.symbol.toLowerCase().startsWith(q) ||
      el.name.toLowerCase().includes(q) ||
      String(el.z) === q ||
      el.category.includes(q)
  );
}

export function formatIsotopeLatex(el: ElementData): string {
  const massNum = Math.round(el.mass);
  return `^{${massNum}}_{${el.z}}\\mathrm{${el.symbol}}`;
}

export interface MolarMassBreakdown {
  formula: string;
  totalMass: number;
  parts: { symbol: string; count: number; mass: number }[];
}

export function computeMolarMass(formula: string): MolarMassBreakdown | null {
  const clean = formula.replace(/\s+/g, '');
  if (!clean) return null;
  const counts = new Map<string, number>();

  const parseSegment = (str: string, multiplier: number): boolean => {
    let i = 0;
    while (i < str.length) {
      if (str[i] === '(') {
        let depth = 1;
        let j = i + 1;
        while (j < str.length && depth > 0) {
          if (str[j] === '(') depth++;
          else if (str[j] === ')') depth--;
          j++;
        }
        if (depth !== 0) return false;
        const inner = str.slice(i + 1, j - 1);
        let k = j;
        while (k < str.length && /\d/.test(str[k])) k++;
        const groupMult = k > j ? parseInt(str.slice(j, k), 10) : 1;
        if (!parseSegment(inner, multiplier * groupMult)) return false;
        i = k;
      } else if (/[A-Z]/.test(str[i])) {
        let sym = str[i];
        i++;
        if (i < str.length && /[a-z]/.test(str[i])) {
          sym += str[i];
          i++;
        }
        if (!ELEMENT_BY_SYMBOL.has(sym)) return false;
        let k = i;
        while (k < str.length && /\d/.test(str[k])) k++;
        const n = k > i ? parseInt(str.slice(i, k), 10) : 1;
        counts.set(sym, (counts.get(sym) ?? 0) + n * multiplier);
        i = k;
      } else {
        return false;
      }
    }
    return true;
  };

  if (!parseSegment(clean, 1) || counts.size === 0) return null;

  let totalMass = 0;
  const parts: { symbol: string; count: number; mass: number }[] = [];
  for (const [symbol, count] of counts.entries()) {
    const el = ELEMENT_BY_SYMBOL.get(symbol)!;
    const mass = el.mass * count;
    totalMass += mass;
    parts.push({ symbol, count, mass });
  }
  return { formula: clean, totalMass, parts };
}
