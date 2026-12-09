import type { NoteItem } from '../data/sampleVault';
import type { VaultGraphNode } from './vaultGraph';

export type GraphAuraMode = 'obsidian' | 'warroom' | 'phosphor' | 'crimson';

export interface GraphAuraPreset {
  id: GraphAuraMode;
  label: string;
  tagline: string;
  bgCore: string;
  bgEdge: string;
  primary: string;
  secondary: string;
  pulse: string;
  ringColor: string;
  gridColor: string;
  clusterPalette: string[];
}

export const GRAPH_AURA_PRESETS: Record<GraphAuraMode, GraphAuraPreset> = {
  obsidian: {
    id: 'obsidian',
    label: 'Obsidian Aura',
    tagline: 'Midnight violet plasma & neural synapses',
    bgCore: '#0c0d1a',
    bgEdge: '#040508',
    primary: '#818cf8',
    secondary: '#c084fc',
    pulse: '#e0e7ff',
    ringColor: 'rgba(129, 140, 248, 0.14)',
    gridColor: 'rgba(165, 180, 252, 0.055)',
    clusterPalette: ['#818cf8', '#38bdf8', '#c084fc', '#34d399', '#fbbf24', '#f472b6', '#a78bfa'],
  },
  warroom: {
    id: 'warroom',
    label: 'War Room',
    tagline: 'Tactical charcoal & molten gold grind',
    bgCore: '#14100a',
    bgEdge: '#060504',
    primary: '#f59e0b',
    secondary: '#fb923c',
    pulse: '#fef3c7',
    ringColor: 'rgba(245, 158, 11, 0.15)',
    gridColor: 'rgba(251, 191, 36, 0.055)',
    clusterPalette: ['#f59e0b', '#fb923c', '#eab308', '#38bdf8', '#f87171', '#a3e635', '#fbbf24'],
  },
  phosphor: {
    id: 'phosphor',
    label: 'Cyber Lab',
    tagline: 'Oscilloscope black & laser emerald',
    bgCore: '#07140e',
    bgEdge: '#030805',
    primary: '#10b981',
    secondary: '#22d3ee',
    pulse: '#d1fae5',
    ringColor: 'rgba(16, 185, 129, 0.15)',
    gridColor: 'rgba(52, 211, 153, 0.055)',
    clusterPalette: ['#10b981', '#22d3ee', '#34d399', '#a3e635', '#38bdf8', '#fbbf24', '#2dd4bf'],
  },
  crimson: {
    id: 'crimson',
    label: 'Apex Grind',
    tagline: 'Abyssal obsidian & crimson intensity',
    bgCore: '#17070c',
    bgEdge: '#060304',
    primary: '#f43f5e',
    secondary: '#fb7185',
    pulse: '#ffe4e6',
    ringColor: 'rgba(244, 63, 94, 0.16)',
    gridColor: 'rgba(251, 113, 133, 0.055)',
    clusterPalette: ['#f43f5e', '#fb923c', '#e879f9', '#fbbf24', '#38bdf8', '#fb7185', '#f97316'],
  },
};

export const GRAPH_AURA_ORDER: GraphAuraMode[] = ['obsidian', 'warroom', 'phosphor', 'crimson'];

export interface VaultAuraTelemetry {
  auraScore: number;
  rank: 'INITIATE' | 'GRINDER' | 'SCHOLAR' | 'ARCHITECT' | 'POLYMATH' | 'APEX';
  nextRankAt: number;
  progressPct: number;
  totalWords: number;
  totalEquations: number;
  synapseDensity: number;
}

export function computeVaultAuraTelemetry(
  notes: NoteItem[],
  edgeCount: number
): VaultAuraTelemetry {
  let totalWords = 0;
  let totalEquations = 0;
  for (const n of notes) {
    if (n.content.trim()) {
      totalWords += n.content.trim().split(/\s+/).length;
    }
    const eqs = n.content.match(/\$\$[\s\S]*?\$\$|\$[^$\n]+?\$/g);
    totalEquations += eqs ? eqs.length : 0;
  }

  const auraScore =
    notes.length * 45 +
    edgeCount * 22 +
    totalEquations * 15 +
    Math.floor(totalWords / 25);

  const tiers: Array<{ min: number; next: number; rank: VaultAuraTelemetry['rank'] }> = [
    { min: 0, next: 300, rank: 'INITIATE' },
    { min: 300, next: 800, rank: 'GRINDER' },
    { min: 800, next: 1800, rank: 'SCHOLAR' },
    { min: 1800, next: 3500, rank: 'ARCHITECT' },
    { min: 3500, next: 6500, rank: 'POLYMATH' },
    { min: 6500, next: 10000, rank: 'APEX' },
  ];

  let current = tiers[0];
  for (const t of tiers) {
    if (auraScore >= t.min) current = t;
  }

  const span = Math.max(1, current.next - current.min);
  const progressPct = Math.min(100, Math.max(4, Math.round(((auraScore - current.min) / span) * 100)));
  const synapseDensity = notes.length > 0 ? Number((edgeCount / notes.length).toFixed(2)) : 0;

  return {
    auraScore,
    rank: current.rank,
    nextRankAt: current.next,
    progressPct,
    totalWords,
    totalEquations,
    synapseDensity,
  };
}

export function computeNodeAura(
  node: VaultGraphNode,
  noteLookup: Map<string, NoteItem>
): { power: number; words: number; equations: number } {
  const note = node.noteId ? noteLookup.get(node.noteId) : undefined;
  const words = note && note.content.trim() ? note.content.trim().split(/\s+/).length : 0;
  const eqMatches = note ? note.content.match(/\$\$[\s\S]*?\$\$|\$[^$\n]+?\$/g) : null;
  const equations = eqMatches ? eqMatches.length : node.formulas.length;
  const raw = node.degree * 18 + equations * 12 + Math.min(60, Math.floor(words / 12)) + (node.kind === 'note' ? 15 : 5);
  const power = Math.min(100, Math.max(12, raw));
  return { power, words, equations };
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(129, 140, 248, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
