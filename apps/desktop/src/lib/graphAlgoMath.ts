export type GraphAlgoKind = 'bfs' | 'dfs' | 'dijkstra' | 'astar';
export type GraphPresetId = 'diamond' | 'bottleneck' | 'grid' | 'tree';

export interface AlgoNode {
  id: string;
  x: number;
  y: number;
}

export interface AlgoEdge {
  from: string;
  to: string;
  weight: number;
}

export interface AlgoGraphPreset {
  id: GraphPresetId;
  label: string;
  start: string;
  goal: string;
  nodes: AlgoNode[];
  edges: AlgoEdge[];
}

export interface AlgoStep {
  current: string;
  visited: string[];
  frontier: string[];
  distances: Record<string, number>;
  note: string;
}

export interface AlgoTraceResult {
  steps: AlgoStep[];
  shortestPath: string[];
  totalCost: number | null;
}

export const GRAPH_ALGO_PRESETS: AlgoGraphPreset[] = [
  {
    id: 'diamond',
    label: 'Weighted Diamond',
    start: 'S',
    goal: 'T',
    nodes: [
      { id: 'S', x: 55, y: 110 },
      { id: 'A', x: 165, y: 45 },
      { id: 'B', x: 165, y: 175 },
      { id: 'C', x: 295, y: 45 },
      { id: 'D', x: 295, y: 175 },
      { id: 'T', x: 405, y: 110 },
    ],
    edges: [
      { from: 'S', to: 'A', weight: 2 },
      { from: 'S', to: 'B', weight: 5 },
      { from: 'A', to: 'B', weight: 2 },
      { from: 'A', to: 'C', weight: 7 },
      { from: 'B', to: 'D', weight: 2 },
      { from: 'C', to: 'T', weight: 1 },
      { from: 'D', to: 'C', weight: 2 },
      { from: 'D', to: 'T', weight: 4 },
    ],
  },
  {
    id: 'bottleneck',
    label: 'Bridge Bottleneck',
    start: 'S',
    goal: 'T',
    nodes: [
      { id: 'S', x: 50, y: 110 },
      { id: 'A', x: 145, y: 50 },
      { id: 'B', x: 145, y: 170 },
      { id: 'M', x: 235, y: 110 },
      { id: 'C', x: 325, y: 50 },
      { id: 'D', x: 325, y: 170 },
      { id: 'T', x: 415, y: 110 },
    ],
    edges: [
      { from: 'S', to: 'A', weight: 3 },
      { from: 'S', to: 'B', weight: 1 },
      { from: 'A', to: 'M', weight: 2 },
      { from: 'B', to: 'M', weight: 4 },
      { from: 'M', to: 'C', weight: 5 },
      { from: 'M', to: 'D', weight: 2 },
      { from: 'C', to: 'T', weight: 1 },
      { from: 'D', to: 'T', weight: 3 },
    ],
  },
  {
    id: 'grid',
    label: '2×3 Mesh',
    start: 'A',
    goal: 'F',
    nodes: [
      { id: 'A', x: 75, y: 55 },
      { id: 'B', x: 230, y: 55 },
      { id: 'C', x: 385, y: 55 },
      { id: 'D', x: 75, y: 165 },
      { id: 'E', x: 230, y: 165 },
      { id: 'F', x: 385, y: 165 },
    ],
    edges: [
      { from: 'A', to: 'B', weight: 4 },
      { from: 'B', to: 'C', weight: 3 },
      { from: 'A', to: 'D', weight: 2 },
      { from: 'B', to: 'E', weight: 1 },
      { from: 'C', to: 'F', weight: 2 },
      { from: 'D', to: 'E', weight: 2 },
      { from: 'E', to: 'F', weight: 5 },
    ],
  },
  {
    id: 'tree',
    label: 'Search Tree',
    start: 'R',
    goal: 'G',
    nodes: [
      { id: 'R', x: 230, y: 35 },
      { id: 'L', x: 130, y: 105 },
      { id: 'M', x: 330, y: 105 },
      { id: 'A', x: 75, y: 180 },
      { id: 'B', x: 185, y: 180 },
      { id: 'C', x: 280, y: 180 },
      { id: 'G', x: 385, y: 180 },
    ],
    edges: [
      { from: 'R', to: 'L', weight: 2 },
      { from: 'R', to: 'M', weight: 3 },
      { from: 'L', to: 'A', weight: 4 },
      { from: 'L', to: 'B', weight: 2 },
      { from: 'M', to: 'C', weight: 1 },
      { from: 'M', to: 'G', weight: 2 },
    ],
  },
];

export function runGraphAlgorithm(preset: AlgoGraphPreset, algo: GraphAlgoKind): AlgoTraceResult {
  const adj = new Map<string, { to: string; weight: number }[]>();
  const nodeMap = new Map<string, AlgoNode>();
  for (const n of preset.nodes) {
    adj.set(n.id, []);
    nodeMap.set(n.id, n);
  }
  for (const e of preset.edges) {
    adj.get(e.from)?.push({ to: e.to, weight: e.weight });
    adj.get(e.to)?.push({ to: e.from, weight: e.weight });
  }

  const heuristic = (id: string): number => {
    const a = nodeMap.get(id);
    const b = nodeMap.get(preset.goal);
    if (!a || !b) return 0;
    return Math.hypot(a.x - b.x, a.y - b.y) / 140;
  };

  const dist: Record<string, number> = {};
  const parent: Record<string, string | null> = {};
  for (const n of preset.nodes) {
    dist[n.id] = Infinity;
    parent[n.id] = null;
  }
  dist[preset.start] = 0;

  const visited: string[] = [];
  const visitedSet = new Set<string>();
  const frontier: string[] = [preset.start];
  const steps: AlgoStep[] = [];

  while (frontier.length > 0) {
    let curr: string;
    if (algo === 'bfs') {
      curr = frontier.shift()!;
    } else if (algo === 'dfs') {
      curr = frontier.pop()!;
    } else {
      // Dijkstra or A*
      let bestIdx = 0;
      let bestScore = Infinity;
      for (let i = 0; i < frontier.length; i++) {
        const id = frontier[i];
        const score = dist[id] + (algo === 'astar' ? heuristic(id) : 0);
        if (score < bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }
      curr = frontier.splice(bestIdx, 1)[0];
    }

    if (visitedSet.has(curr)) continue;
    visitedSet.add(curr);
    visited.push(curr);

    const neighbors = adj.get(curr) ?? [];
    for (const edge of neighbors) {
      if (visitedSet.has(edge.to)) continue;
      if (algo === 'bfs' || algo === 'dfs') {
        if (dist[edge.to] === Infinity) {
          dist[edge.to] = dist[curr] + 1;
          parent[edge.to] = curr;
          frontier.push(edge.to);
        }
      } else {
        const cand = dist[curr] + edge.weight;
        if (cand < dist[edge.to]) {
          dist[edge.to] = cand;
          parent[edge.to] = curr;
          if (!frontier.includes(edge.to)) frontier.push(edge.to);
        }
      }
    }

    steps.push({
      current: curr,
      visited: [...visited],
      frontier: [...frontier],
      distances: { ...dist },
      note:
        curr === preset.goal
          ? `Reached goal ${preset.goal} (cost ${Number.isFinite(dist[curr]) ? dist[curr] : '—'})`
          : `Expanded ${curr} → frontier [${frontier.join(', ') || 'empty'}]`,
    });

    if (curr === preset.goal) break;
  }

  const shortestPath: string[] = [];
  if (Number.isFinite(dist[preset.goal])) {
    let cur: string | null = preset.goal;
    while (cur) {
      shortestPath.unshift(cur);
      cur = parent[cur];
    }
  }

  return {
    steps,
    shortestPath,
    totalCost: Number.isFinite(dist[preset.goal]) ? dist[preset.goal] : null,
  };
}
