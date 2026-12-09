export interface StemConstant {
  symbol: string;
  name: string;
  value: string;
  unit: string;
  latex: string;
  category?: 'physics' | 'quantum' | 'thermo' | 'em' | 'astro';
  numeric?: number;
}

export const STEM_CONSTANTS: StemConstant[] = [
  { symbol: 'c', name: 'Speed of light', value: '2.9979 × 10⁸', unit: 'm/s', latex: 'c = 2.9979 \\times 10^8\\,\\mathrm{m/s}', category: 'physics', numeric: 2.99792458e8 },
  { symbol: 'h', name: 'Planck constant', value: '6.6261 × 10⁻³⁴', unit: 'J·s', latex: 'h = 6.6261 \\times 10^{-34}\\,\\mathrm{J\\cdot s}', category: 'quantum', numeric: 6.62607015e-34 },
  { symbol: 'ℏ', name: 'Reduced Planck', value: '1.0546 × 10⁻³⁴', unit: 'J·s', latex: '\\hbar = 1.0546 \\times 10^{-34}\\,\\mathrm{J\\cdot s}', category: 'quantum', numeric: 1.054571817e-34 },
  { symbol: 'G', name: 'Gravitational', value: '6.6743 × 10⁻¹¹', unit: 'm³/(kg·s²)', latex: 'G = 6.6743 \\times 10^{-11}\\,\\mathrm{m^3/(kg\\cdot s^2)}', category: 'astro', numeric: 6.6743e-11 },
  { symbol: 'k_B', name: 'Boltzmann', value: '1.3806 × 10⁻²³', unit: 'J/K', latex: 'k_B = 1.3806 \\times 10^{-23}\\,\\mathrm{J/K}', category: 'thermo', numeric: 1.380649e-23 },
  { symbol: 'N_A', name: 'Avogadro', value: '6.0221 × 10²³', unit: 'mol⁻¹', latex: 'N_A = 6.0221 \\times 10^{23}\\,\\mathrm{mol^{-1}}', category: 'thermo', numeric: 6.02214076e23 },
  { symbol: 'R', name: 'Ideal gas', value: '8.3145', unit: 'J/(mol·K)', latex: 'R = 8.3145\\,\\mathrm{J/(mol\\cdot K)}', category: 'thermo', numeric: 8.314462618 },
  { symbol: 'e', name: 'Elementary charge', value: '1.6022 × 10⁻¹⁹', unit: 'C', latex: 'e = 1.6022 \\times 10^{-19}\\,\\mathrm{C}', category: 'em', numeric: 1.602176634e-19 },
  { symbol: 'ε₀', name: 'Vacuum permittivity', value: '8.8542 × 10⁻¹²', unit: 'F/m', latex: '\\varepsilon_0 = 8.8542 \\times 10^{-12}\\,\\mathrm{F/m}', category: 'em', numeric: 8.8541878128e-12 },
  { symbol: 'μ₀', name: 'Vacuum permeability', value: '1.2566 × 10⁻⁶', unit: 'N/A²', latex: '\\mu_0 = 1.2566 \\times 10^{-6}\\,\\mathrm{N/A^2}', category: 'em', numeric: 1.25663706212e-6 },
  { symbol: 'k_e', name: 'Coulomb constant', value: '8.9876 × 10⁹', unit: 'N·m²/C²', latex: 'k_e = 8.9876 \\times 10^{9}\\,\\mathrm{N\\cdot m^2/C^2}', category: 'em', numeric: 8.9875517923e9 },
  { symbol: 'g', name: 'Standard gravity', value: '9.8067', unit: 'm/s²', latex: 'g = 9.81\\,\\mathrm{m/s^2}', category: 'physics', numeric: 9.80665 },
  { symbol: 'm_e', name: 'Electron mass', value: '9.1094 × 10⁻³¹', unit: 'kg', latex: 'm_e = 9.1094 \\times 10^{-31}\\,\\mathrm{kg}', category: 'quantum', numeric: 9.1093837015e-31 },
  { symbol: 'm_p', name: 'Proton mass', value: '1.6726 × 10⁻²⁷', unit: 'kg', latex: 'm_p = 1.6726 \\times 10^{-27}\\,\\mathrm{kg}', category: 'quantum', numeric: 1.67262192369e-27 },
  { symbol: 'm_n', name: 'Neutron mass', value: '1.6749 × 10⁻²⁷', unit: 'kg', latex: 'm_n = 1.6749 \\times 10^{-27}\\,\\mathrm{kg}', category: 'quantum', numeric: 1.67492749804e-27 },
  { symbol: 'a₀', name: 'Bohr radius', value: '5.2918 × 10⁻¹¹', unit: 'm', latex: 'a_0 = 5.2918 \\times 10^{-11}\\,\\mathrm{m}', category: 'quantum', numeric: 5.29177210903e-11 },
  { symbol: 'R_∞', name: 'Rydberg constant', value: '1.0974 × 10⁷', unit: 'm⁻¹', latex: 'R_\\infty = 1.0974 \\times 10^{7}\\,\\mathrm{m^{-1}}', category: 'quantum', numeric: 1.097373156816e7 },
  { symbol: 'α', name: 'Fine-structure constant', value: '7.2974 × 10⁻³', unit: '1/137.036', latex: '\\alpha \\approx \\frac{1}{137.036}', category: 'quantum', numeric: 7.2973525693e-3 },
  { symbol: 'σ', name: 'Stefan-Boltzmann', value: '5.6704 × 10⁻⁸', unit: 'W/(m²·K⁴)', latex: '\\sigma = 5.6704 \\times 10^{-8}\\,\\mathrm{W/(m^2\\cdot K^4)}', category: 'thermo', numeric: 5.670374419e-8 },
  { symbol: 'F', name: 'Faraday constant', value: '96,485.3', unit: 'C/mol', latex: 'F = 96485.3\\,\\mathrm{C/mol}', category: 'em', numeric: 96485.33212 },
  { symbol: 'u', name: 'Atomic mass unit', value: '1.6605 × 10⁻²⁷', unit: 'kg', latex: 'u = 1.6605 \\times 10^{-27}\\,\\mathrm{kg}', category: 'quantum', numeric: 1.6605390666e-27 },
  { symbol: 'M_☉', name: 'Solar mass', value: '1.9885 × 10³⁰', unit: 'kg', latex: 'M_\\odot = 1.9885 \\times 10^{30}\\,\\mathrm{kg}', category: 'astro', numeric: 1.98847e30 },
  { symbol: 'AU', name: 'Astronomical unit', value: '1.4960 × 10¹¹', unit: 'm', latex: '1\\,\\mathrm{AU} = 1.4960 \\times 10^{11}\\,\\mathrm{m}', category: 'astro', numeric: 1.495978707e11 },
  { symbol: 'R_⊕', name: 'Earth radius', value: '6.3710 × 10⁶', unit: 'm', latex: 'R_\\oplus = 6.371 \\times 10^{6}\\,\\mathrm{m}', category: 'astro', numeric: 6.371e6 },
];

export function searchStemConstants(query: string): StemConstant[] {
  const q = query.trim().toLowerCase();
  if (!q) return STEM_CONSTANTS;
  return STEM_CONSTANTS.filter(
    (c) =>
      c.symbol.toLowerCase().includes(q) ||
      c.name.toLowerCase().includes(q) ||
      c.unit.toLowerCase().includes(q) ||
      (c.category && c.category.toLowerCase().includes(q))
  );
}
