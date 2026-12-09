export interface StemConstant {
  symbol: string;
  name: string;
  value: string;
  unit: string;
  latex: string;
}

export const STEM_CONSTANTS: StemConstant[] = [
  { symbol: 'c', name: 'Speed of light', value: '2.9979 × 10⁸', unit: 'm/s', latex: 'c = 2.9979 \\times 10^8\\,\\mathrm{m/s}' },
  { symbol: 'h', name: 'Planck constant', value: '6.6261 × 10⁻³⁴', unit: 'J·s', latex: 'h = 6.6261 \\times 10^{-34}\\,\\mathrm{J\\cdot s}' },
  { symbol: 'ℏ', name: 'Reduced Planck', value: '1.0546 × 10⁻³⁴', unit: 'J·s', latex: '\\hbar = 1.0546 \\times 10^{-34}\\,\\mathrm{J\\cdot s}' },
  { symbol: 'G', name: 'Gravitational', value: '6.6743 × 10⁻¹¹', unit: 'm³/(kg·s²)', latex: 'G = 6.6743 \\times 10^{-11}\\,\\mathrm{m^3/(kg\\cdot s^2)}' },
  { symbol: 'k_B', name: 'Boltzmann', value: '1.3806 × 10⁻²³', unit: 'J/K', latex: 'k_B = 1.3806 \\times 10^{-23}\\,\\mathrm{J/K}' },
  { symbol: 'N_A', name: 'Avogadro', value: '6.0221 × 10²³', unit: 'mol⁻¹', latex: 'N_A = 6.0221 \\times 10^{23}\\,\\mathrm{mol^{-1}}' },
  { symbol: 'R', name: 'Ideal gas', value: '8.3145', unit: 'J/(mol·K)', latex: 'R = 8.3145\\,\\mathrm{J/(mol\\cdot K)}' },
  { symbol: 'e', name: 'Elementary charge', value: '1.6022 × 10⁻¹⁹', unit: 'C', latex: 'e = 1.6022 \\times 10^{-19}\\,\\mathrm{C}' },
  { symbol: 'ε₀', name: 'Vacuum permittivity', value: '8.8542 × 10⁻¹²', unit: 'F/m', latex: '\\varepsilon_0 = 8.8542 \\times 10^{-12}\\,\\mathrm{F/m}' },
  { symbol: 'g', name: 'Standard gravity', value: '9.8067', unit: 'm/s²', latex: 'g = 9.81\\,\\mathrm{m/s^2}' },
];
