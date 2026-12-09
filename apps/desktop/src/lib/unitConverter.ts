export type UnitCategory = 'energy' | 'length' | 'velocity' | 'pressure' | 'angle' | 'temperature';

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
      { id: 'cal', label: 'cal', toBase: (v) => v * 4.184, fromBase: (v) => v / 4.184 },
      { id: 'kWh', label: 'kWh', toBase: (v) => v * 3.6e6, fromBase: (v) => v / 3.6e6 },
    ],
  },
  length: {
    label: 'Length',
    units: [
      { id: 'm', label: 'm', toBase: (v) => v, fromBase: (v) => v },
      { id: 'km', label: 'km', toBase: (v) => v * 1e3, fromBase: (v) => v / 1e3 },
      { id: 'cm', label: 'cm', toBase: (v) => v * 1e-2, fromBase: (v) => v / 1e-2 },
      { id: 'nm', label: 'nm', toBase: (v) => v * 1e-9, fromBase: (v) => v / 1e-9 },
      { id: 'A', label: 'Å', toBase: (v) => v * 1e-10, fromBase: (v) => v / 1e-10 },
    ],
  },
  velocity: {
    label: 'Velocity',
    units: [
      { id: 'm/s', label: 'm/s', toBase: (v) => v, fromBase: (v) => v },
      { id: 'km/h', label: 'km/h', toBase: (v) => v / 3.6, fromBase: (v) => v * 3.6 },
      { id: 'mph', label: 'mph', toBase: (v) => v * 0.44704, fromBase: (v) => v / 0.44704 },
      { id: 'c', label: 'c', toBase: (v) => v * 299792458, fromBase: (v) => v / 299792458 },
    ],
  },
  pressure: {
    label: 'Pressure',
    units: [
      { id: 'Pa', label: 'Pa', toBase: (v) => v, fromBase: (v) => v },
      { id: 'kPa', label: 'kPa', toBase: (v) => v * 1e3, fromBase: (v) => v / 1e3 },
      { id: 'atm', label: 'atm', toBase: (v) => v * 101325, fromBase: (v) => v / 101325 },
      { id: 'bar', label: 'bar', toBase: (v) => v * 1e5, fromBase: (v) => v / 1e5 },
      { id: 'mmHg', label: 'mmHg', toBase: (v) => v * 133.322368, fromBase: (v) => v / 133.322368 },
    ],
  },
  angle: {
    label: 'Angle',
    units: [
      { id: 'rad', label: 'rad', toBase: (v) => v, fromBase: (v) => v },
      { id: 'deg', label: 'deg', toBase: (v) => (v * Math.PI) / 180, fromBase: (v) => (v * 180) / Math.PI },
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

export function formatConvertedValue(val: number): string {
  if (!Number.isFinite(val)) return '—';
  if (Math.abs(val) === 0) return '0';
  if (Math.abs(val) >= 1e5 || Math.abs(val) < 1e-3) {
    return val.toExponential(4);
  }
  return Number(val.toFixed(5)).toString();
}
