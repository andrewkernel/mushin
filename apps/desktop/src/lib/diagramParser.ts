export interface DiagramNode {
  id: string;
  label: string;
  col: number;
  row: number;
}

export interface DiagramEdge {
  from: string;
  to: string;
  label?: string;
}

export interface ParsedDiagram {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

/**
 * Deterministic, zero-dependency flowchart DSL parser.
 * Supports lines like:
 *   Capture -> Enhance -> Transcribe -> Notes
 *   Notes -[extract]-> Concepts
 *   Concepts -> Graph
 */
export function parseDiagramDsl(source: string): ParsedDiagram {
  const nodeMap = new Map<string, DiagramNode>();
  const edges: DiagramEdge[] = [];
  const inDegree = new Map<string, number>();

  const ensureNode = (rawLabel: string): string => {
    const label = rawLabel.trim();
    const id = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `n-${nodeMap.size}`;
    if (!nodeMap.has(id)) {
      nodeMap.set(id, { id, label, col: 0, row: 0 });
      inDegree.set(id, 0);
    }
    return id;
  };

  const lines = source.split('\n');
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) continue;

    // Split chained arrows: A -[label]-> B -> C
    const segments: Array<{ node: string; edgeLabel?: string }> = [];
    const arrowRe = /\s*(?:-\[([^\]]+)\]->|-->|->)\s*/g;
    let lastIdx = 0;
    let match: RegExpExecArray | null;
    while ((match = arrowRe.exec(line)) !== null) {
      const text = line.slice(lastIdx, match.index).trim();
      if (text) {
        segments.push({ node: text, edgeLabel: match[1]?.trim() });
      }
      lastIdx = arrowRe.lastIndex;
    }
    const tail = line.slice(lastIdx).trim();
    if (tail) {
      segments.push({ node: tail });
    }

    if (segments.length === 1) {
      ensureNode(segments[0].node);
    } else if (segments.length > 1) {
      for (let i = 0; i < segments.length - 1; i++) {
        const fromId = ensureNode(segments[i].node);
        const toId = ensureNode(segments[i + 1].node);
        edges.push({ from: fromId, to: toId, label: segments[i].edgeLabel });
        inDegree.set(toId, (inDegree.get(toId) || 0) + 1);
      }
    }
  }

  // Topological layered layout (BFS columns)
  const adj = new Map<string, string[]>();
  nodeMap.forEach((_v, k) => adj.set(k, []));
  edges.forEach((e) => adj.get(e.from)?.push(e.to));

  const colMap = new Map<string, number>();
  const queue: string[] = [];
  nodeMap.forEach((_v, k) => {
    if ((inDegree.get(k) || 0) === 0) {
      colMap.set(k, 0);
      queue.push(k);
    }
  });
  if (queue.length === 0 && nodeMap.size > 0) {
    const first = nodeMap.keys().next().value as string;
    colMap.set(first, 0);
    queue.push(first);
  }

  let guard = 0;
  while (queue.length > 0 && guard < 200) {
    guard++;
    const cur = queue.shift()!;
    const curCol = colMap.get(cur) || 0;
    for (const next of adj.get(cur) || []) {
      const nextCol = Math.max(colMap.get(next) ?? 0, curCol + 1);
      if (nextCol !== colMap.get(next) && nextCol < 12) {
        colMap.set(next, nextCol);
        queue.push(next);
      }
    }
  }

  // Assign rows per column
  const rowCounts = new Map<number, number>();
  const nodes: DiagramNode[] = [];
  nodeMap.forEach((node) => {
    const col = colMap.get(node.id) ?? 0;
    const row = rowCounts.get(col) ?? 0;
    rowCounts.set(col, row + 1);
    nodes.push({ ...node, col, row });
  });

  return { nodes, edges };
}
