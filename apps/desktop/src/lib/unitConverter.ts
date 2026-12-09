export type UnitCategory =
  | 'energy'
  | 'length'
  | 'velocity'
  | 'pressure'
  | 'angle'
  | 'temperature'
  | 'frequency'
  | 'power'
  | 'force'
  | 'data'
  | 'mass'
  | 'time';

export interface UnitDef {
  id: string;
  label: string;
  toBase: (v: number) => number;
  fromBase: (v: number) => number;
}

export const UNIT_CATEGORIES: Record<UnitCategory, { label: string; units: UnitDef[] }> = {
  energy: {
    label: 'Energy',
    units: [
      { id: 'J', label: 'J', toBase: (v) => v, fromBase: (v) => v },
      { id: 'kJ', label: 'kJ', toBase: (v) => v * 1e3, fromBase: (v) => v / 1e3 },
      { id: 'eV', label: 'eV', toBase: (v) => v * 1.602176634e-19, fromBase: (v) => v / 1.602176634e-19 },
      { id: 'MeV', label: 'MeV', toBase: (v) => v * 1.602176634e-13, fromBase: (v) => v / 1.602176634e-13 },
      { id: 'cal', label: 'cal', toBase: (v) => v * 4.184, fromBase: (v) => v / 4.184 },
      { id: 'kcal', label: 'kcal', toBase: (v) => v * 4184, fromBase: (v) => v / 4184 },
      { id: 'kWh', label: 'kWh', toBase: (v) => v * 3.6e6, fromBase: (v) => v / 3.6e6 },
      { id: 'BTU', label: 'BTU', toBase: (v) => v * 1055.05585, fromBase: (v) => v / 1055.05585 },
    ],
  },
  length: {
    label: 'Length',
    units: [
      { id: 'm', label: 'm', toBase: (v) => v, fromBase: (v) => v },
      { id: 'km', label: 'km', toBase: (v) => v * 1e3, fromBase: (v) => v / 1e3 },
      { id: 'cm', label: 'cm', toBase: (v) => v * 1e-2, fromBase: (v) => v / 1e-2 },
      { id: 'mm', label: 'mm', toBase: (v) => v * 1e-3, fromBase: (v) => v / 1e-3 },
      { id: 'nm', label: 'nm', toBase: (v) => v * 1e-9, fromBase: (v) => v / 1e-9 },
      { id: 'A', label: 'Å', toBase: (v) => v * 1e-10, fromBase: (v) => v / 1e-10 },
      { id: 'in', label: 'in', toBase: (v) => v * 0.0254, fromBase: (v) => v / 0.0254 },
      { id: 'ft', label: 'ft', toBase: (v) => v * 0.3048, fromBase: (v) => v / 0.3048 },
      { id: 'mi', label: 'mi', toBase: (v) => v * 1609.344, fromBase: (v) => v / 1609.344 },
      { id: 'AU', label: 'AU', toBase: (v) => v * 1.495978707e11, fromBase: (v) => v / 1.495978707e11 },
      { id: 'ly', label: 'ly', toBase: (v) => v * 9.4607304725808e15, fromBase: (v) => v / 9.4607304725808e15 },
    ],
  },
  velocity: {
    label: 'Velocity',
    units: [
      { id: 'm/s', label: 'm/s', toBase: (v) => v, fromBase: (v) => v },
      { id: 'km/h', label: 'km/h', toBase: (v) => v / 3.6, fromBase: (v) => v * 3.6 },
      { id: 'mph', label: 'mph', toBase: (v) => v * 0.44704, fromBase: (v) => v / 0.44704 },
      { id: 'knots', label: 'kn', toBase: (v) => v * 0.514444, fromBase: (v) => v / 0.514444 },
      { id: 'mach', label: 'Mach', toBase: (v) => v * 343, fromBase: (v) => v / 343 },
      { id: 'c', label: 'c', toBase: (v) => v * 299792458, fromBase: (v) => v / 299792458 },
    ],
  },
  pressure: {
    label: 'Pressure',
    units: [
      { id: 'Pa', label: 'Pa', toBase: (v) => v, fromBase: (v) => v },
      { id: 'kPa', label: 'kPa', toBase: (v) => v * 1e3, fromBase: (v) => v / 1e3 },
      { id: 'MPa', label: 'MPa', toBase: (v) => v * 1e6, fromBase: (v) => v / 1e6 },
      { id: 'atm', label: 'atm', toBase: (v) => v * 101325, fromBase: (v) => v / 101325 },
      { id: 'bar', label: 'bar', toBase: (v) => v * 1e5, fromBase: (v) => v / 1e5 },
      { id: 'psi', label: 'psi', toBase: (v) => v * 6894.75729, fromBase: (v) => v / 6894.75729 },
      { id: 'mmHg', label: 'mmHg', toBase: (v) => v * 133.322368, fromBase: (v) => v / 133.322368 },
    ],
  },
  angle: {
    label: 'Angle',
    units: [
      { id: 'rad', label: 'rad', toBase: (v) => v, fromBase: (v) => v },
      { id: 'deg', label: 'deg', toBase: (v) => (v * Math.PI) / 180, fromBase: (v) => (v * 180) / Math.PI },
      { id: 'grad', label: 'grad', toBase: (v) => (v * Math.PI) / 200, fromBase: (v) => (v * 200) / Math.PI },
      { id: 'rev', label: 'rev', toBase: (v) => v * Math.PI * 2, fromBase: (v) => v / (Math.PI * 2) },
    ],
  },
  temperature: {
    label: 'Temp',
    units: [
      { id: 'K', label: 'K', toBase: (v) => v, fromBase: (v) => v },
      { id: 'C', label: '°C', toBase: (v) => v + 273.15, fromBase: (v) => v - 273.15 },
      { id: 'F', label: '°F', toBase: (v) => ((v - 32) * 5) / 9 + 273.15, fromBase: (v) => ((v - 273.15) * 9) / 5 + 32 },
    ],
  },
  frequency: {
    label: 'Frequency',
    units: [
      { id: 'Hz', label: 'Hz', toBase: (v) => v, fromBase: (v) => v },
      { id: 'kHz', label: 'kHz', toBase: (v) => v * 1e3, fromBase: (v) => v / 1e3 },
      { id: 'MHz', label: 'MHz', toBase: (v) => v * 1e6, fromBase: (v) => v / 1e6 },
      { id: 'GHz', label: 'GHz', toBase: (v) => v * 1e9, fromBase: (v) => v / 1e9 },
      { id: 'rad/s', label: 'rad/s', toBase: (v) => v / (Math.PI * 2), fromBase: (v) => v * Math.PI * 2 },
    ],
  },
  power: {
    label: 'Power',
    units: [
      { id: 'W', label: 'W', toBase: (v) => v, fromBase: (v) => v },
      { id: 'mW', label: 'mW', toBase: (v) => v * 1e-3, fromBase: (v) => v / 1e-3 },
      { id: 'kW', label: 'kW', toBase: (v) => v * 1e3, fromBase: (v) => v / 1e3 },
      { id: 'MW', label: 'MW', toBase: (v) => v * 1e6, fromBase: (v) => v / 1e6 },
      { id: 'hp', label: 'hp', toBase: (v) => v * 745.699872, fromBase: (v) => v / 745.699872 },
    ],
  },
  force: {
    label: 'Force',
    units: [
      { id: 'N', label: 'N', toBase: (v) => v, fromBase: (v) => v },
      { id: 'kN', label: 'kN', toBase: (v) => v * 1e3, fromBase: (v) => v / 1e3 },
      { id: 'lbf', label: 'lbf', toBase: (v) => v * 4.4482216, fromBase: (v) => v / 4.4482216 },
      { id: 'dyn', label: 'dyn', toBase: (v) => v * 1e-5, fromBase: (v) => v / 1e-5 },
    ],
  },
  data: {
    label: 'Data',
    units: [
      { id: 'B', label: 'B', toBase: (v) => v, fromBase: (v) => v },
      { id: 'KB', label: 'KB', toBase: (v) => v * 1e3, fromBase: (v) => v / 1e3 },
      { id: 'MB', label: 'MB', toBase: (v) => v * 1e6, fromBase: (v) => v / 1e6 },
      { id: 'GB', label: 'GB', toBase: (v) => v * 1e9, fromBase: (v) => v / 1e9 },
      { id: 'TB', label: 'TB', toBase: (v) => v * 1e12, fromBase: (v) => v / 1e12 },
      { id: 'KiB', label: 'KiB', toBase: (v) => v * 1024, fromBase: (v) => v / 1024 },
      { id: 'MiB', label: 'MiB', toBase: (v) => v * 1048576, fromBase: (v) => v / 1048576 },
    ],
  },
  mass: {
    label: 'Mass',
    units: [
      { id: 'kg', label: 'kg', toBase: (v) => v, fromBase: (v) => v },
      { id: 'g', label: 'g', toBase: (v) => v * 1e-3, fromBase: (v) => v / 1e-3 },
      { id: 'mg', label: 'mg', toBase: (v) => v * 1e-6, fromBase: (v) => v / 1e-6 },
      { id: 'lb', label: 'lb', toBase: (v) => v * 0.45359237, fromBase: (v) => v / 0.45359237 },
      { id: 'u', label: 'amu', toBase: (v) => v * 1.6605390666e-27, fromBase: (v) => v / 1.6605390666e-27 },
    ],
  },
  time: {
    label: 'Time',
    units: [
      { id: 's', label: 's', toBase: (v) => v, fromBase: (v) => v },
      { id: 'ms', label: 'ms', toBase: (v) => v * 1e-3, fromBase: (v) => v / 1e-3 },
      { id: 'us', label: 'μs', toBase: (v) => v * 1e-6, fromBase: (v) => v / 1e-6 },
      { id: 'min', label: 'min', toBase: (v) => v * 60, fromBase: (v) => v / 60 },
      { id: 'hr', label: 'hr', toBase: (v) => v * 3600, fromBase: (v) => v / 3600 },
      { id: 'day', label: 'day', toBase: (v) => v * 86400, fromBase: (v) => v / 86400 },
    ],
  },
};

export function convertUnit(
  category: UnitCategory,
  value: number,
  fromUnitId: string,
  toUnitId: string
): number | null {
  const cat = UNIT_CATEGORIES[category];
  if (!cat || !Number.isFinite(value)) return null;
  const from = cat.units.find((u) => u.id === fromUnitId);
  const to = cat.units.find((u) => u.id === toUnitId);
  if (!from || !to) return null;
  return to.fromBase(from.toBase(value));
}

export function convertUnitByName(
  value: number,
  fromUnitId: string,
  toUnitId: string
): { value: number; category: UnitCategory } | null {
  const fromLower = fromUnitId.toLowerCase();
  const toLower = toUnitId.toLowerCase();
  for (const [catKey, cat] of Object.entries(UNIT_CATEGORIES) as [UnitCategory, { label: string; units: UnitDef[] }][]) {
    const from = cat.units.find((u) => u.id.toLowerCase() === fromLower || u.label.toLowerCase() === fromLower);
    const to = cat.units.find((u) => u.id.toLowerCase() === toLower || u.label.toLowerCase() === toLower);
    if (from && to) {
      const converted = to.fromBase(from.toBase(value));
      return { value: converted, category: catKey };
    }
  }
  return null;
}

export function formatConvertedValue(val: number): string {
  if (!Number.isFinite(val)) return '—';
  if (Math.abs(val) === 0) return '0';
  if (Math.abs(val) >= 1e5 || Math.abs(val) < 1e-3) {
    return val.toExponential(4);
  }
  return Number(val.toFixed(5)).toString();
}
