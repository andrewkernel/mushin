import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText,
  GitBranch,
  Maximize2,
  Network,
  Plus,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { THEMES } from '../lib/themes';
import {
  buildVaultGraph,
  searchVaultNotes,
  VAULT_EDGE_TYPES,
  type VaultEdgeType,
  type VaultGraphNode,
} from '../lib/vaultGraph';
import { useWorkspaceStore } from '../store/useWorkspaceStore';

const STARS = Array.from({ length: 78 }, (_, i) => ({
  x: (((Math.sin(i * 12.9898) * 43758.5453) % 1) + 1) % 1,
  y: (((Math.sin(i * 78.233) * 43758.5453) % 1) + 1) % 1,
  r: i % 5 === 0 ? 1.35 : 0.75,
}));

const CLUSTER_PALETTE_DARK = [
  '#7c8aff',
  '#38bdf8',
  '#c084fc',
  '#34d399',
  '#fbbf24',
  '#fb7185',
  '#a78bfa',
];

const CLUSTER_PALETTE_LIGHT = [
  '#4338ca',
  '#0369a1',
  '#7e22ce',
  '#047857',
  '#b45309',
  '#be123c',
  '#6d28d9',
];

const EDGE_STYLE: Record<
  VaultEdgeType,
  { dash: number[]; darkColor: string; lightColor: string; short: string }
> = {
  Prerequisite: {
    dash: [],
    darkColor: '#60a5fa',
    lightColor: '#1d4ed8',
    short: 'Prereq',
  },
  'Derived from': {
    dash: [5, 3],
    darkColor: '#c084fc',
    lightColor: '#7e22ce',
    short: 'Derived',
  },
  'Applies to': {
    dash: [2, 3],
    darkColor: '#34d399',
    lightColor: '#047857',
    short: 'Applies',
  },
  'Related to': {
    dash: [1.5, 4],
    darkColor: '#94a3b8',
    lightColor: '#64748b',
    short: 'Related',
  },
};

interface CameraState {
  x: number;
  y: number;
  scale: number;
}

interface OptionalIndexBridge {
  indexRebuild?: (payload: {
    folderPath?: string;
    notes?: Array<{ id: string; title: string; folder: string; content: string }>;
  }) => Promise<unknown>;
}

export const GraphView: React.FC = () => {
  const {
    notes,
    vaultPath,
    activeNoteId,
    selectedConceptId,
    setSelectedConcept,
    setActiveNote,
    createNewNote,
    setRightTab,
    themeId,
    showToast,
  } = useWorkspaceStore();

  const theme = THEMES.find((t) => t.id === themeId) || THEMES[0];

  const graphData = useMemo(() => buildVaultGraph(notes), [notes]);

  const [layout, setLayout] = useState<'force' | 'hier'>('force');
  const [activeCluster, setActiveCluster] = useState<string>('all');
  const [enabledEdgeTypes, setEnabledEdgeTypes] = useState<Record<VaultEdgeType, boolean>>({
    Prerequisite: true,
    'Derived from': true,
    'Applies to': true,
    'Related to': true,
  });
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [zoomPercent, setZoomPercent] = useState(100);
  const [isPanning, setIsPanning] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const blendRef = useRef(0);
  const cameraRef = useRef<CameraState>({ x: 0, y: 0, scale: 1 });
  const targetCameraRef = useRef<CameraState>({ x: 0, y: 0, scale: 1 });
  const sizeRef = useRef<{ w: number; h: number }>({ w: 800, h: 600 });
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    originCamX: number;
    originCamY: number;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    originCamX: 0,
    originCamY: 0,
  });

  // Reset cluster filter when vault changes and activeCluster no longer exists
  useEffect(() => {
    if (
      activeCluster !== 'all' &&
      !graphData.clusters.some((c) => c.name === activeCluster)
    ) {
      setActiveCluster('all');
    }
  }, [graphData.clusters, activeCluster]);

  // Keep Electron main-process vault index warm when bridge is available
  useEffect(() => {
    const bridge = (window as unknown as { mushin?: OptionalIndexBridge }).mushin;
    if (!bridge?.indexRebuild || notes.length === 0) return;
    bridge
      .indexRebuild({
        folderPath: vaultPath || undefined,
        notes: notes.map((n) => ({
          id: n.id,
          title: n.title,
          folder: n.folder,
          content: n.content,
        })),
      })
      .catch(() => {});
  }, [notes, vaultPath]);

  const clusterColorMap = useMemo(() => {
    const palette = theme.light ? CLUSTER_PALETTE_LIGHT : CLUSTER_PALETTE_DARK;
    const map = new Map<string, string>();
    graphData.clusters.forEach((c, idx) => {
      map.set(c.name, palette[idx % palette.length]);
    });
    return map;
  }, [graphData.clusters, theme.light]);

  const visibleEdges = useMemo(
    () => graphData.edges.filter((e) => enabledEdgeTypes[e.type]),
    [graphData.edges, enabledEdgeTypes]
  );

  const edgeCountsByType = useMemo(() => {
    const counts: Record<VaultEdgeType, number> = {
      Prerequisite: 0,
      'Derived from': 0,
      'Applies to': 0,
      'Related to': 0,
    };
    for (const e of graphData.edges) {
      counts[e.type]++;
    }
    return counts;
  }, [graphData.edges]);

  const matchedNodeIds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;
    const matched = new Set<string>();
    const hits = searchVaultNotes(notes, q, 25);
    for (const h of hits) matched.add(h.noteId);
    for (const node of graphData.nodes) {
      if (
        node.label.toLowerCase().includes(q) ||
        node.short.toLowerCase().includes(q) ||
        node.cluster.toLowerCase().includes(q) ||
        node.eq.toLowerCase().includes(q) ||
        node.keywords.some((k) => k.includes(q))
      ) {
        matched.add(node.id);
      }
    }
    return matched;
  }, [searchQuery, notes, graphData.nodes]);

  const selectedNode: VaultGraphNode | null = useMemo(() => {
    if (graphData.nodes.length === 0) return null;
    return (
      graphData.nodes.find((n) => n.id === selectedConceptId) ||
      graphData.nodes.find((n) => n.noteId === activeNoteId) ||
      graphData.nodes[0]
    );
  }, [graphData.nodes, selectedConceptId, activeNoteId]);

  const hoveredNode = useMemo(
    () => (hoveredId ? graphData.nodes.find((n) => n.id === hoveredId) || null : null),
    [graphData.nodes, hoveredId]
  );

  const nodeScreenPos = useCallback((node: VaultGraphNode, w: number, h: number, b: number, cam: CameraState) => {
    const wx = (node.fx + (node.hx - node.fx) * b) * w;
    const wy = (node.fy + (node.hy - node.fy) * b) * h;
    return {
      x: (wx - w / 2) * cam.scale + w / 2 + cam.x,
      y: (wy - h / 2) * cam.scale + h / 2 + cam.y,
    };
  }, []);

  const focusNodeInView = useCallback(
    (node: VaultGraphNode, desiredScale?: number) => {
      const { w, h } = sizeRef.current;
      const b = layout === 'hier' ? 1 : 0;
      const wx = (node.fx + (node.hx - node.fx) * b) * w;
      const wy = (node.fy + (node.hy - node.fy) * b) * h;
      const nextScale = desiredScale ?? Math.max(targetCameraRef.current.scale, 1.18);
      targetCameraRef.current = {
        scale: Math.min(3.2, Math.max(0.45, nextScale)),
        x: (w / 2 - wx) * nextScale,
        y: (h / 2 - wy) * nextScale,
      };
      setZoomPercent(Math.round(targetCameraRef.current.scale * 100));
    },
    [layout]
  );

  const resetCamera = useCallback(() => {
    targetCameraRef.current = { x: 0, y: 0, scale: 1 };
    setZoomPercent(100);
  }, []);

  const zoomBy = useCallback((factor: number) => {
    const prev = targetCameraRef.current;
    const nextScale = Math.min(3.2, Math.max(0.45, prev.scale * factor));
    const ratio = nextScale / prev.scale;
    targetCameraRef.current = {
      scale: nextScale,
      x: prev.x * ratio,
      y: prev.y * ratio,
    };
    setZoomPercent(Math.round(nextScale * 100));
  }, []);

  const openNodeInEditor = useCallback(
    (node: VaultGraphNode) => {
      if (node.noteId) {
        setActiveNote(node.noteId);
        return;
      }
      const linkedNotes = graphData.edges
        .filter((e) => e.from === node.id || e.to === node.id)
        .map((e) => (e.from === node.id ? e.to : e.from))
        .map((otherId) => graphData.nodes.find((n) => n.id === otherId))
        .filter((n): n is VaultGraphNode => Boolean(n && n.noteId));

      const backlinkLines =
        linkedNotes.length > 0
          ? `\n\n## Connected Notes\n\n${linkedNotes.map((n) => `- [[${n.label}]]`).join('\n')}`
          : '';
      const eqBlock =
        node.formulas.length > 0 ? `\n\n$$${node.formulas[0]}$$` : '';

      createNewNote(
        node.label,
        node.cluster,
        `# ${node.label}${eqBlock}\n\nNotes and derivations for **${node.label}**.${backlinkLines}\n`
      );
      showToast(`Created note for "${node.label}"`);
    },
    [createNewNote, graphData.edges, graphData.nodes, setActiveNote, showToast]
  );

  const hitTest = useCallback(
    (clientX: number, clientY: number): VaultGraphNode | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const mx = clientX - rect.left;
      const my = clientY - rect.top;
      const b = blendRef.current;
      const cam = cameraRef.current;

      // Test in reverse order so top-rendered nodes win
      for (let i = graphData.nodes.length - 1; i >= 0; i--) {
        const node = graphData.nodes[i];
        const p = nodeScreenPos(node, rect.width, rect.height, b, cam);
        const hitRadius = Math.max(14, node.r * cam.scale + 11);
        if (Math.hypot(mx - p.x, my - p.y) <= hitRadius) {
          return node;
        }
      }
      return null;
    },
    [graphData.nodes, nodeScreenPos]
  );

  // Non-passive mouse wheel zoom centered around cursor
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const w = rect.width;
      const h = rect.height;

      const prev = targetCameraRef.current;
      const zoomIntensity = e.ctrlKey ? 0.0085 : 0.0018;
      const factor = Math.exp(-e.deltaY * zoomIntensity);
      const nextScale = Math.min(3.2, Math.max(0.45, prev.scale * factor));
      const ratio = nextScale / prev.scale;

      // Keep cursor world coordinate fixed under mouse
      const dx = mx - w / 2 - prev.x;
      const dy = my - h / 2 - prev.y;
      targetCameraRef.current = {
        scale: nextScale,
        x: mx - w / 2 - dx * ratio,
        y: my - h / 2 - dy * ratio,
      };
      setZoomPercent(Math.round(nextScale * 100));
    };

    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, []);

  // Main Canvas Render Loop with ResizeObserver
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      sizeRef.current = { w: rect.width, h: rect.height };
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const drawArrowHead = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      targetRadius: number,
      color: string,
      alpha: number
    ) => {
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const dist = Math.hypot(x2 - x1, y2 - y1);
      if (dist < targetRadius + 14) return;
      const tipX = x2 - Math.cos(angle) * (targetRadius + 4.5);
      const tipY = y2 - Math.sin(angle) * (targetRadius + 4.5);
      const size = 5.5;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(tipX - size * Math.cos(angle - 0.42), tipY - size * Math.sin(angle - 0.42));
      ctx.lineTo(tipX - size * Math.cos(angle + 0.42), tipY - size * Math.sin(angle + 0.42));
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const draw = () => {
      const { w, h } = sizeRef.current;
      if (w < 10 || h < 10) {
        raf = requestAnimationFrame(draw);
        return;
      }

      // Smoothly interpolate layout blend & camera
      const targetBlend = layout === 'hier' ? 1 : 0;
      blendRef.current += (targetBlend - blendRef.current) * 0.14;
      const b = blendRef.current;

      const cam = cameraRef.current;
      const tgt = targetCameraRef.current;
      cam.x += (tgt.x - cam.x) * 0.22;
      cam.y += (tgt.y - cam.y) * 0.22;
      cam.scale += (tgt.scale - cam.scale) * 0.22;

      ctx.clearRect(0, 0, w, h);

      // 1. Background texture (parallax starfield in Cosmic, world-aligned dot grid otherwise)
      if (theme.cosmic) {
        ctx.fillStyle = 'rgba(214, 204, 255, 0.30)';
        for (const s of STARS) {
          const sx = (((s.x * w + cam.x * 0.18) % w) + w) % w;
          const sy = (((s.y * h + cam.y * 0.18) % h) + h) % h;
          ctx.beginPath();
          ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const spacing = Math.max(16, 28 * cam.scale);
        const offsetX = (((cam.x + w / 2) % spacing) + spacing) % spacing;
        const offsetY = (((cam.y + h / 2) % spacing) + spacing) % spacing;
        ctx.fillStyle = theme.light ? 'rgba(38, 37, 30, 0.085)' : 'rgba(255, 255, 255, 0.045)';
        for (let gx = offsetX; gx < w; gx += spacing) {
          for (let gy = offsetY; gy < h; gy += spacing) {
            ctx.fillRect(gx, gy, 1.1, 1.1);
          }
        }
      }

      // 2. Subtle Mind Map vertical hierarchy column guides
      if (b > 0.25 && graphData.nodes.length > 1) {
        ctx.save();
        ctx.globalAlpha = (b - 0.25) * 0.14;
        ctx.strokeStyle = theme.light ? 'rgba(38,37,30,0.4)' : 'rgba(255,255,255,0.28)';
        ctx.setLineDash([3, 6]);
        ctx.lineWidth = 1;
        const guideXs = [0.12, 0.373, 0.626, 0.88];
        for (const gx of guideXs) {
          const sx = (gx * w - w / 2) * cam.scale + w / 2 + cam.x;
          ctx.beginPath();
          ctx.moveTo(sx, 54);
          ctx.lineTo(sx, h - 54);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. Precompute screen coordinates
      const pos: Record<string, { x: number; y: number }> = {};
      for (const n of graphData.nodes) {
        pos[n.id] = nodeScreenPos(n, w, h, b, cam);
      }

      const focusId = hoveredId || selectedNode?.id || null;
      const connected = new Set<string>(focusId ? [focusId] : []);
      for (const e of visibleEdges) {
        if (focusId && e.from === focusId) connected.add(e.to);
        if (focusId && e.to === focusId) connected.add(e.from);
      }

      // 4. Draw edges
      const focusedEdgeLabels: Array<{ x: number; y: number; text: string; color: string }> = [];

      for (const e of visibleEdges) {
        const pA = pos[e.from];
        const pB = pos[e.to];
        if (!pA || !pB) continue;

        const nodeA = graphData.nodes.find((n) => n.id === e.from);
        const nodeB = graphData.nodes.find((n) => n.id === e.to);
        if (!nodeA || !nodeB) continue;

        const inCluster =
          activeCluster === 'all' ||
          nodeA.cluster === activeCluster ||
          nodeB.cluster === activeCluster;
        const matchesSearch =
          !matchedNodeIds || matchedNodeIds.has(e.from) || matchedNodeIds.has(e.to);

        const hot = Boolean(focusId && (e.from === focusId || e.to === focusId));
        const style = EDGE_STYLE[e.type];
        const edgeColor = theme.light ? style.lightColor : style.darkColor;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);

        let midX = (pA.x + pB.x) / 2;
        let midY = (pA.y + pB.y) / 2;

        if (b > 0.2) {
          const cx = (pA.x + pB.x) / 2;
          const cp1x = pA.x + (cx - pA.x) * b;
          const cp2x = pB.x + (cx - pB.x) * b;
          ctx.bezierCurveTo(cp1x, pA.y, cp2x, pB.y, pB.x, pB.y);
          // Evaluate cubic bezier at t=0.5
          midX = 0.125 * pA.x + 0.375 * cp1x + 0.375 * cp2x + 0.125 * pB.x;
          midY = 0.125 * pA.y + 0.375 * pA.y + 0.375 * pB.y + 0.125 * pB.y;
        } else {
          ctx.lineTo(pB.x, pB.y);
        }

        if (style.dash.length > 0) {
          ctx.setLineDash(style.dash);
        }

        ctx.strokeStyle = hot
          ? edgeColor
          : theme.light
            ? 'rgba(38, 37, 30, 0.18)'
            : 'rgba(255, 255, 255, 0.12)';
        const baseAlpha = !inCluster || !matchesSearch ? 0.08 : hot ? 0.9 : 0.6;
        ctx.globalAlpha = baseAlpha;
        ctx.lineWidth = hot ? 1.65 : 1;
        ctx.stroke();
        ctx.restore();

        if (hot && inCluster && matchesSearch) {
          const targetR = nodeB.r * Math.min(1.4, Math.max(0.85, cam.scale));
          drawArrowHead(pA.x, pA.y, pB.x, pB.y, targetR, edgeColor, 0.9);
          focusedEdgeLabels.push({ x: midX, y: midY, text: style.short, color: edgeColor });
        }
      }

      // 5. Draw edge-type micro-pills on focused edges
      if (focusedEdgeLabels.length > 0 && focusedEdgeLabels.length <= 14) {
        ctx.save();
        ctx.font = '500 9.5px Inter, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const lbl of focusedEdgeLabels) {
          const tw = ctx.measureText(lbl.text).width;
          const pw = tw + 10;
          const ph = 15;
          ctx.fillStyle = theme.tokens.rail;
          ctx.globalAlpha = 0.92;
          ctx.beginPath();
          ctx.roundRect(lbl.x - pw / 2, lbl.y - ph / 2, pw, ph, 4);
          ctx.fill();
          ctx.strokeStyle = lbl.color;
          ctx.globalAlpha = 0.45;
          ctx.lineWidth = 0.85;
          ctx.stroke();
          ctx.fillStyle = lbl.color;
          ctx.globalAlpha = 0.95;
          ctx.fillText(lbl.text, lbl.x, lbl.y + 0.5);
        }
        ctx.restore();
      }

      // 6. Draw nodes
      for (const n of graphData.nodes) {
        const p = pos[n.id];
        if (!p) continue;
        // Skip off-screen nodes
        if (p.x < -80 || p.x > w + 80 || p.y < -80 || p.y > h + 80) continue;

        const inCluster = activeCluster === 'all' || n.cluster === activeCluster;
        const matchesSearch = !matchedNodeIds || matchedNodeIds.has(n.id);
        const isSel = selectedNode?.id === n.id;
        const isHover = hoveredId === n.id;
        const isActiveNote = Boolean(n.noteId && n.noteId === activeNoteId);
        const isNear = connected.has(n.id);
        const clusterColor = clusterColorMap.get(n.cluster) || theme.tokens.accent;

        const dimmed = !inCluster || !matchesSearch;
        const alpha = dimmed ? 0.14 : isSel || isHover ? 1 : isNear ? 0.94 : 0.45;
        const radius = n.r * Math.min(1.45, Math.max(0.8, Math.pow(cam.scale, 0.55)));

        // Outer selection or hover halo
        if (isSel || isHover || isActiveNote) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(p.x, p.y, radius + (isSel ? 5.5 : 4), 0, Math.PI * 2);
          ctx.strokeStyle = isSel ? theme.tokens.accent : clusterColor;
          ctx.globalAlpha = dimmed ? 0.1 : isSel ? 0.62 : 0.34;
          ctx.lineWidth = isSel ? 1.5 : 1.1;
          ctx.stroke();
          ctx.restore();
        }

        // Node body (solid for vault notes, ringed for linked/extracted concepts)
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, isSel ? radius + 0.8 : radius, 0, Math.PI * 2);

        if (n.kind === 'note') {
          ctx.fillStyle = isSel ? theme.tokens.accent : isNear ? clusterColor : theme.tokens.muted;
          ctx.fill();
          ctx.strokeStyle = theme.tokens.bg;
          ctx.lineWidth = 1.25;
          ctx.stroke();
        } else {
          ctx.fillStyle = theme.tokens.surface;
          ctx.fill();
          ctx.strokeStyle = isSel ? theme.tokens.accent : isNear ? clusterColor : theme.tokens.muted;
          ctx.lineWidth = 1.65;
          ctx.stroke();
        }
        ctx.restore();

        // Label (always crisp on hover/select/zoom, decluttered when very zoomed out)
        const showLabel =
          isSel ||
          isHover ||
          isNear ||
          cam.scale >= 0.72 ||
          graphData.nodes.length <= 18;

        if (showLabel) {
          ctx.save();
          const fontSize = isSel || isHover ? 12 : 11;
          ctx.font = `${isSel || isHover ? '510' : '400'} ${fontSize}px Inter, -apple-system, sans-serif`;
          ctx.fillStyle = isSel || isHover ? theme.tokens.fg : isNear ? theme.tokens.fg2 : theme.tokens.muted;
          ctx.globalAlpha = dimmed ? 0.14 : isSel || isHover ? 1 : isNear ? 0.9 : 0.55;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText(n.short, p.x, p.y + radius + 6);
          ctx.restore();
        }
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [
    layout,
    activeCluster,
    hoveredId,
    selectedNode,
    activeNoteId,
    theme,
    graphData,
    visibleEdges,
    clusterColorMap,
    matchedNodeIds,
    nodeScreenPos,
  ]);

  const toggleEdgeType = (type: VaultEdgeType) => {
    setEnabledEdgeTypes((prev) => ({ ...prev, [type]: !prev[type] }));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    const hit = hitTest(e.clientX, e.clientY);
    dragRef.current = {
      active: !hit,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      originCamX: targetCameraRef.current.x,
      originCamY: targetCameraRef.current.y,
    };
    if (!hit) {
      setIsPanning(true);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) >= 4) {
        dragRef.current.moved = true;
      }
      targetCameraRef.current = {
        ...targetCameraRef.current,
        x: dragRef.current.originCamX + dx,
        y: dragRef.current.originCamY + dy,
      };
      return;
    }
    const hit = hitTest(e.clientX, e.clientY);
    setHoveredId(hit ? hit.id : null);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current.active) {
      dragRef.current.active = false;
      setIsPanning(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragRef.current.moved) {
      dragRef.current.moved = false;
      return;
    }
    const hit = hitTest(e.clientX, e.clientY);
    if (hit) {
      setSelectedConcept(hit.id);
      setRightTab('inspector');
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const hit = hitTest(e.clientX, e.clientY);
    if (hit) {
      openNodeInEditor(hit);
    }
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && matchedNodeIds && matchedNodeIds.size > 0) {
      const firstId = Array.from(matchedNodeIds)[0];
      const node = graphData.nodes.find((n) => n.id === firstId);
      if (node) {
        setSelectedConcept(node.id);
        focusNodeInView(node, 1.35);
      }
    } else if (e.key === 'Escape') {
      setSearchQuery('');
    }
  };

  const noteCount = useMemo(
    () => graphData.nodes.filter((n) => n.kind === 'note').length,
    [graphData.nodes]
  );
  const conceptCount = graphData.nodes.length - noteCount;
  const activeInspectNode = hoveredNode || selectedNode;

  return (
    <div ref={containerRef} className="h-full w-full relative overflow-hidden bg-[var(--bg)]">
      {theme.cosmic && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(50% 45% at 50% 44%, rgba(192, 132, 252, 0.12), transparent 72%), radial-gradient(35% 35% at 75% 75%, rgba(99, 102, 241, 0.08), transparent 70%)',
          }}
        />
      )}

      {/* Top Controls Bar: Dynamic Cluster Filters + Quick Node Search */}
      <div className="absolute top-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        {/* Dynamic Cluster Strip */}
        <div className="pointer-events-auto flex items-center gap-1 p-1 rounded-[7px] border border-[var(--border)] bg-[var(--rail)] text-[11.5px] max-w-[68%] overflow-x-auto">
          <button
            onClick={() => setActiveCluster('all')}
            className={`btn-quiet px-2.5 py-1 rounded-[5px] fw-510 shrink-0 ${
              activeCluster === 'all'
                ? 'bg-[var(--surface-elevated)] text-[var(--fg)]'
                : 'text-[var(--muted)] hover:text-[var(--fg-2)]'
            }`}
          >
            All Clusters
          </button>
          {graphData.clusters.map((cluster) => {
            const dotColor = clusterColorMap.get(cluster.name) || 'var(--accent)';
            const active = activeCluster === cluster.name;
            return (
              <button
                key={cluster.name}
                onClick={() => setActiveCluster(cluster.name)}
                className={`btn-quiet px-2.5 py-1 rounded-[5px] fw-510 shrink-0 flex items-center gap-1.5 ${
                  active
                    ? 'bg-[var(--surface-elevated)] text-[var(--fg)]'
                    : 'text-[var(--muted)] hover:text-[var(--fg-2)]'
                }`}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: dotColor }}
                />
                <span className="truncate max-w-[140px]">{cluster.name}</span>
                <span className="mono text-[10px] text-[var(--meta)]">{cluster.count}</span>
              </button>
            );
          })}
        </div>

        {/* Quick Graph Filter Search */}
        <div className="pointer-events-auto flex items-center gap-1.5 h-8 px-2.5 rounded-[7px] border border-[var(--border)] bg-[var(--rail)] w-[210px]">
          <Search className="w-3.5 h-3.5 text-[var(--muted)] shrink-0" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder="Filter graph…"
            className="w-full bg-transparent text-[12px] text-[var(--fg)] placeholder:text-[var(--meta)] outline-none"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="text-[var(--muted)] hover:text-[var(--fg)]"
              aria-label="Clear graph filter"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Typed Edge Filter Strip */}
      <div className="absolute top-[52px] left-3 z-10 flex items-center gap-1 p-1 rounded-[7px] border border-[var(--border-soft)] bg-[var(--rail)]/90 backdrop-blur-sm text-[11px]">
        <span className="text-[10px] uppercase tracking-[0.06em] text-[var(--meta)] px-1.5 fw-510">
          Edges
        </span>
        {VAULT_EDGE_TYPES.map((type) => {
          const active = enabledEdgeTypes[type];
          const style = EDGE_STYLE[type];
          const swatch = theme.light ? style.lightColor : style.darkColor;
          const count = edgeCountsByType[type];
          return (
            <button
              key={type}
              onClick={() => toggleEdgeType(type)}
              className={`btn-quiet px-2 py-0.5 rounded-[5px] flex items-center gap-1.5 fw-510 ${
                active
                  ? 'bg-[var(--surface-elevated)] text-[var(--fg-2)]'
                  : 'text-[var(--meta)] opacity-55 hover:opacity-85'
              }`}
              title={`Toggle ${type} edges`}
            >
              <span
                className="w-2.5 h-[2px] rounded-full shrink-0"
                style={{ backgroundColor: active ? swatch : 'var(--meta)' }}
              />
              <span>{type}</span>
              <span className="mono text-[10px] text-[var(--meta)]">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Interactive Canvas */}
      <canvas
        ref={canvasRef}
        className="w-full h-full relative z-0 block"
        style={{
          cursor: isPanning ? 'grabbing' : hoveredId ? 'pointer' : 'grab',
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onMouseLeave={() => {
          if (!dragRef.current.active) setHoveredId(null);
        }}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
      />

      {/* Empty Vault State */}
      {graphData.nodes.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="pointer-events-auto text-center space-y-2 px-5 py-4 rounded-[10px] border border-[var(--border)] bg-[var(--surface)]">
            <div className="text-[13.5px] text-[var(--fg)] fw-510">No notes indexed yet</div>
            <div className="text-[12px] text-[var(--muted)]">
              Create a note or open an Obsidian vault to generate a live knowledge graph.
            </div>
          </div>
        </div>
      )}

      {/* Bottom-Left Layout Switcher + Live Graph Telemetry */}
      <div className="absolute bottom-3.5 left-3.5 z-10 flex items-center gap-1 p-1 rounded-[7px] border border-[var(--border)] bg-[var(--rail)] text-[11.5px]">
        <button
          onClick={() => setLayout('force')}
          className={`btn-quiet px-2.5 py-1 rounded-[5px] fw-510 flex items-center gap-1.5 ${
            layout === 'force'
              ? 'bg-[var(--surface-elevated)] text-[var(--fg)]'
              : 'text-[var(--muted)] hover:text-[var(--fg-2)]'
          }`}
        >
          <Network className="w-3.5 h-3.5" />
          <span>Global Graph</span>
        </button>
        <button
          onClick={() => setLayout('hier')}
          className={`btn-quiet px-2.5 py-1 rounded-[5px] fw-510 flex items-center gap-1.5 ${
            layout === 'hier'
              ? 'bg-[var(--surface-elevated)] text-[var(--fg)]'
              : 'text-[var(--muted)] hover:text-[var(--fg-2)]'
          }`}
        >
          <GitBranch className="w-3.5 h-3.5" />
          <span>Mind Map</span>
        </button>
        <div className="w-px h-3.5 bg-[var(--border)] mx-1" />
        <span className="mono text-[11px] text-[var(--meta)] px-1.5">
          {noteCount} notes · {conceptCount} concepts · {visibleEdges.length} links
        </span>
      </div>

      {/* Bottom-Right Live Node Preview HUD + Pan/Zoom Controls */}
      <div className="absolute bottom-3.5 right-3.5 z-10 flex flex-col items-end gap-2 pointer-events-none">
        {activeInspectNode && (
          <div className="pointer-events-auto w-[256px] rounded-[9px] border border-[var(--border)] bg-[var(--rail)]/95 backdrop-blur-sm p-2.5 space-y-1.5 shadow-lg">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{
                      backgroundColor:
                        clusterColorMap.get(activeInspectNode.cluster) || 'var(--accent)',
                    }}
                  />
                  <span className="text-[10px] uppercase tracking-[0.06em] text-[var(--meta)] fw-510 truncate">
                    {activeInspectNode.cluster} ·{' '}
                    {activeInspectNode.kind === 'note' ? 'Note' : 'Concept'}
                  </span>
                </div>
                <div className="text-[12.5px] text-[var(--fg)] fw-510 truncate mt-0.5">
                  {activeInspectNode.label}
                </div>
              </div>
              <button
                onClick={() => openNodeInEditor(activeInspectNode)}
                title={
                  activeInspectNode.noteId
                    ? 'Open note in editor'
                    : 'Create note for this concept'
                }
                className="btn-quiet h-6 px-2 rounded-[5px] border border-[var(--border)] bg-[var(--surface)] text-[11px] text-[var(--fg-2)] hover:text-[var(--fg)] flex items-center gap-1 shrink-0 fw-510"
              >
                {activeInspectNode.noteId ? (
                  <>
                    <FileText className="w-3 h-3" />
                    <span>Open</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3 h-3" />
                    <span>Create</span>
                  </>
                )}
              </button>
            </div>

            {activeInspectNode.eq && activeInspectNode.eq !== activeInspectNode.label && (
              <div className="px-2 py-1 rounded-[5px] bg-[var(--surface)] border border-[var(--border-soft)] mono text-[11px] text-[var(--fg-2)] truncate">
                {activeInspectNode.eq}
              </div>
            )}

            <div className="flex items-center justify-between text-[10.5px] text-[var(--meta)]">
              <span>{activeInspectNode.degree} connections</span>
              <span>
                {activeInspectNode.noteId
                  ? 'Double-click to open'
                  : 'Double-click to create'}
              </span>
            </div>
          </div>
        )}

        {/* Zoom & Fit Controls */}
        <div className="pointer-events-auto flex items-center gap-0.5 p-1 rounded-[7px] border border-[var(--border)] bg-[var(--rail)] text-[11px]">
          <button
            onClick={() => zoomBy(0.82)}
            title="Zoom out"
            aria-label="Zoom out"
            className="btn-quiet w-6 h-6 rounded-[5px] flex items-center justify-center text-[var(--muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-elevated)]"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="mono text-[10.5px] text-[var(--meta)] w-10 text-center">
            {zoomPercent}%
          </span>
          <button
            onClick={() => zoomBy(1.22)}
            title="Zoom in"
            aria-label="Zoom in"
            className="btn-quiet w-6 h-6 rounded-[5px] flex items-center justify-center text-[var(--muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-elevated)]"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-3.5 bg-[var(--border)] mx-0.5" />
          <button
            onClick={resetCamera}
            title="Fit graph to view"
            aria-label="Fit graph to view"
            className="btn-quiet w-6 h-6 rounded-[5px] flex items-center justify-center text-[var(--muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-elevated)]"
          >
            <Maximize2 className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
};
