import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { compileMathFn } from '../lib/mathEval';
import { parseDiagramDsl } from '../lib/diagramParser';
import { DEFAULT_COMPUTE_SCRIPT, evaluateComputeCell } from '../lib/computeCell';
import { analyzeMatrix2x2 } from '../lib/matrixMath';
import { analyzeCalculusFn } from '../lib/calculusMath';
import { analyzeRcCircuit } from '../lib/circuitMath';
import { analyzeStoichiometry } from '../lib/chemMath';
import { computeLinearRegression, DEFAULT_LAB_DATA } from '../lib/regressionMath';
import { analyzeComplexPair, formatComplex } from '../lib/complexMath';
import {
  buildProjectedSurfaceQuads,
  evalVectorField,
  integratePhaseTrajectory,
  type SurfacePresetId,
  type VectorFieldPresetId,
} from '../lib/surface3dMath';
import { computeQuantumState, type QuantumPotential } from '../lib/quantumMath';
import { solveThinLens, type LensKind } from '../lib/opticsMath';
import {
  GRAPH_ALGO_PRESETS,
  runGraphAlgorithm,
  type GraphAlgoKind,
  type GraphPresetId,
} from '../lib/graphAlgoMath';
import { solveLinearSystem } from '../lib/linearSystemMath';
import { solveAlgebraicEquation, symbolicDifferentiate } from '../lib/symbolicMath';
import { checkDimensionalConsistency } from '../lib/dimensionalAnalysis';
import { generateTruthTable } from '../lib/truthTableMath';
import { computeDescriptiveStats, parseNumericDataset } from '../lib/statsMath';
import {
  compileOdeFn,
  computeSlopeField,
  integrateRk4Bidirectional,
  ODE_PRESETS,
} from '../lib/odeMath';
import { computeThermoAnalysis, VDW_GASES, type VanDerWaalsGas } from '../lib/thermoMath';
import { computeBodeResponse, type BodeFilterKind } from '../lib/bodeMath';
import { analyzeDnaSequence, DEFAULT_DNA_SEQUENCE } from '../lib/bioMath';
import { simulatePidStepResponse } from '../lib/pidMath';
import { ACID_PRESETS, computeTitrationCurve, type AcidPreset } from '../lib/titrationMath';
import { computeBayesAnalysis } from '../lib/bayesMath';
import { DFA_PRESETS, runDfa } from '../lib/automataMath';
import { computeMohrsCircle } from '../lib/engLabsMath';

interface ArtifactProps {
  onExport?: () => void;
  initialExpr?: string;
}

export const ProjectileArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [v0, setV0] = useState(24);
  const [angle, setAngle] = useState(45);
  const [gravity, setGravity] = useState(9.81);
  const [showDrag, setShowDrag] = useState(true);

  const { vacuumPath, dragPath, range, maxH, flightTime } = useMemo(() => {
    const rad = (angle * Math.PI) / 180;
    const vx0 = v0 * Math.cos(rad);
    const vy0 = v0 * Math.sin(rad);
    const totalT = (2 * vy0) / gravity;
    const maxR = vx0 * totalT;
    const peakH = (vy0 * vy0) / (2 * gravity);

    const w = 520;
    const h = 180;
    const padX = 28;
    const padY = 18;
    const scaleX = (w - padX * 2) / Math.max(95, maxR * 1.05);
    const scaleY = (h - padY * 2) / Math.max(38, peakH * 1.2);

    const ptsVac: string[] = [];
    const steps = 48;
    for (let i = 0; i <= steps; i++) {
      const t = (totalT * i) / steps;
      const x = vx0 * t;
      const y = Math.max(0, vy0 * t - 0.5 * gravity * t * t);
      ptsVac.push(`${(padX + x * scaleX).toFixed(1)},${(h - padY - y * scaleY).toFixed(1)}`);
    }

    // Simple quadratic drag simulation
    const ptsDrag: string[] = [];
    let dx = 0;
    let dy = 0;
    let vx = vx0;
    let vy = vy0;
    const dt = 0.04;
    const k = 0.014;
    for (let i = 0; i < 160; i++) {
      ptsDrag.push(`${(padX + dx * scaleX).toFixed(1)},${(h - padY - dy * scaleY).toFixed(1)}`);
      const speed = Math.hypot(vx, vy);
      vx += -k * speed * vx * dt;
      vy += (-gravity - k * speed * vy) * dt;
      dx += vx * dt;
      dy += vy * dt;
      if (dy < 0 && i > 2) break;
    }

    return {
      vacuumPath: `M ${ptsVac.join(' L ')}`,
      dragPath: `M ${ptsDrag.join(' L ')}`,
      range: maxR,
      maxH: peakH,
      flightTime: totalT,
    };
  }, [v0, angle, gravity]);

  return (
    <div className="shell-outer my-5">
      <div className="flex items-center justify-between px-3 py-2 text-[12px]">
        <div className="flex items-center gap-2">
          <span className="fw-510 text-[var(--fg)]">Projectile Trajectory Simulation</span>
          <span className="mono text-[10.5px] px-1.5 py-0.5 rounded border border-[var(--border)] text-[var(--muted)]">
            Interactive Artifact
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowDrag((s) => !s)}
            className="btn-quiet px-2 py-0.5 rounded text-[11px] border border-[var(--border)] text-[var(--muted)] hover:text-[var(--fg)]"
          >
            {showDrag ? 'Hide Drag' : 'Compare Drag'}
          </button>
          {onExport && (
            <button
              onClick={onExport}
              className="btn-quiet flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border border-[var(--border)] text-[var(--fg-2)] hover:text-[var(--fg)]"
            >
              <Download className="w-3 h-3" />
              <span>Export</span>
            </button>
          )}
        </div>
      </div>

      <div className="shell-inner p-4 space-y-4">
        {/* Metrics strip */}
        <div className="grid grid-cols-3 gap-2 text-[11.5px]">
          <div className="px-3 py-2 rounded-md border border-[var(--border-soft)] bg-[var(--bg)]">
            <div className="text-[var(--meta)] text-[10.5px]">Range (R)</div>
            <div className="mono text-[13px] text-[var(--fg)] mt-0.5">{range.toFixed(1)} m</div>
          </div>
          <div className="px-3 py-2 rounded-md border border-[var(--border-soft)] bg-[var(--bg)]">
            <div className="text-[var(--meta)] text-[10.5px]">Max Height (H)</div>
            <div className="mono text-[13px] text-[var(--fg)] mt-0.5">{maxH.toFixed(1)} m</div>
          </div>
          <div className="px-3 py-2 rounded-md border border-[var(--border-soft)] bg-[var(--bg)]">
            <div className="text-[var(--meta)] text-[10.5px]">Flight Time (T)</div>
            <div className="mono text-[13px] text-[var(--fg)] mt-0.5">{flightTime.toFixed(2)} s</div>
          </div>
        </div>

        {/* SVG Trajectory Canvas */}
        <div className="rounded-md border border-[var(--border-soft)] bg-[var(--bg)] p-2">
          <svg viewBox="0 0 520 180" className="w-full h-44">
            {/* Baseline & Subtle Grid */}
            {[45, 90, 135].map((y) => (
              <line
                key={y}
                x1="24"
                y1={y}
                x2="496"
                y2={y}
                stroke="var(--border-soft)"
                strokeWidth="1"
              />
            ))}
            <line x1="24" y1="162" x2="496" y2="162" stroke="var(--border)" strokeWidth="1" />
            <line x1="28" y1="16" x2="28" y2="162" stroke="var(--border)" strokeWidth="1" />

            {/* Vacuum Curve */}
            <path d={vacuumPath} fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" />

            {/* Air Drag Curve */}
            {showDrag && (
              <path
                d={dragPath}
                fill="none"
                stroke="var(--muted)"
                strokeWidth="1.6"
                strokeDasharray="4 4"
                strokeLinecap="round"
              />
            )}
          </svg>
        </div>

        {/* Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-[11.5px]">
          <label className="space-y-1.5">
            <div className="flex justify-between">
              <span className="text-[var(--muted)]">Velocity v₀</span>
              <span className="mono text-[var(--fg)]">{v0} m/s</span>
            </div>
            <input
              type="range"
              min={10}
              max={40}
              value={v0}
              onChange={(e) => setV0(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </label>
          <label className="space-y-1.5">
            <div className="flex justify-between">
              <span className="text-[var(--muted)]">Launch Angle θ</span>
              <span className="mono text-[var(--fg)]">{angle}°</span>
            </div>
            <input
              type="range"
              min={10}
              max={80}
              value={angle}
              onChange={(e) => setAngle(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </label>
          <label className="space-y-1.5">
            <div className="flex justify-between">
              <span className="text-[var(--muted)]">Gravity g</span>
              <span className="mono text-[var(--fg)]">{gravity.toFixed(2)} m/s²</span>
            </div>
            <input
              type="range"
              min={1.62}
              max={24.79}
              step={0.1}
              value={gravity}
              onChange={(e) => setGravity(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </label>
        </div>
      </div>
    </div>
  );
};

const SPECTRUM_VALUES = [94, 72, 54, 39, 26, 17, 11, 7, 4, 2];

export const SvdArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [rank, setRank] = useState(4);
  const total = SPECTRUM_VALUES.reduce((a, b) => a + b, 0);
  const kept = SPECTRUM_VALUES.slice(0, rank).reduce((a, b) => a + b, 0);
  const energyPct = ((kept / total) * 100).toFixed(1);

  return (
    <div className="shell-outer my-5">
      <div className="flex items-center justify-between px-3 py-2 text-[12px]">
        <div className="flex items-center gap-2">
          <span className="fw-510 text-[var(--fg)]">Eckart–Young Low-Rank Spectrum</span>
          <span className="mono text-[10.5px] px-1.5 py-0.5 rounded border border-[var(--border)] text-[var(--muted)]">
            Interactive Artifact
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="mono text-[11px] text-[var(--fg-2)]">
            k = {rank} · {energyPct}% energy
          </span>
          {onExport && (
            <button
              onClick={onExport}
              className="btn-quiet flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border border-[var(--border)] text-[var(--fg-2)] hover:text-[var(--fg)]"
            >
              <Download className="w-3 h-3" />
              <span>Export</span>
            </button>
          )}
        </div>
      </div>

      <div className="shell-inner p-4 space-y-4">
        <div className="h-28 flex items-end gap-2 px-2 pt-2 rounded-md border border-[var(--border-soft)] bg-[var(--bg)] pb-2">
          {SPECTRUM_VALUES.map((v, i) => {
            const active = i < rank;
            return (
              <div key={i} className="flex-1 flex flex-col items-center justify-end h-full gap-1.5">
                <div
                  className="w-full rounded-[3px] transition-all duration-150"
                  style={{
                    height: `${v}%`,
                    backgroundColor: active ? 'var(--accent)' : 'var(--border)',
                    opacity: active ? 0.92 : 0.65,
                  }}
                />
                <span className="mono text-[10px] text-[var(--meta)]">σ{i + 1}</span>
              </div>
            );
          })}
        </div>

        <label className="flex items-center gap-3 text-[11.5px]">
          <span className="text-[var(--muted)] shrink-0">Retained Singular Values (k)</span>
          <input
            type="range"
            min={1}
            max={10}
            value={rank}
            onChange={(e) => setRank(Number(e.target.value))}
            className="flex-1 accent-[var(--accent)]"
          />
          <span className="mono text-[var(--fg)] w-5 text-right">{rank}</span>
        </label>
      </div>
    </div>
  );
};

const PLOT_PRESETS = [
  { label: 'Damped Wave', f1: 'sin(2*x) * exp(-0.18 * abs(x))', f2: 'exp(-0.18 * abs(x))' },
  { label: 'Cubic & Deriv', f1: '0.15*x^3 - x', f2: '0.45*x^2 - 1' },
  { label: 'Gaussian', f1: 'exp(-x^2 / 2)', f2: '-x * exp(-x^2 / 2)' },
  { label: 'Sinc', f1: 'sin(2*x) / (2*x)', f2: 'cos(x) * 0.5' },
];

export const FunctionPlotArtifact: React.FC<ArtifactProps> = ({ onExport, initialExpr }) => {
  const cleanInitial = initialExpr?.trim() || '';
  const [expr1, setExpr1] = useState(cleanInitial || PLOT_PRESETS[0].f1);
  const [expr2, setExpr2] = useState(cleanInitial ? '' : PLOT_PRESETS[0].f2);
  const [domain, setDomain] = useState(cleanInitial ? 5 : 8);
  const [hoverX, setHoverX] = useState<number | null>(null);

  const w = 520;
  const h = 210;

  const compiled1 = useMemo(() => compileMathFn(expr1), [expr1]);
  const compiled2 = useMemo(() => (expr2.trim() ? compileMathFn(expr2) : { fn: null }), [expr2]);

  // Auto-scale Y range so polynomials like 3x^2 + 2 frame cleanly instead of clipping off-screen
  const yMax = useMemo(() => {
    let peak = Math.max(1.8, domain * 0.35);
    const fns = [compiled1.fn, compiled2.fn].filter((f): f is (x: number) => number => Boolean(f));
    if (fns.length > 0) {
      const samples: number[] = [];
      for (const fn of fns) {
        for (let i = 0; i <= 60; i++) {
          const x = -domain + (2 * domain * i) / 60;
          const y = Math.abs(fn(x));
          if (Number.isFinite(y) && y < 1e5) samples.push(y);
        }
      }
      if (samples.length > 0) {
        samples.sort((a, b) => a - b);
        const p92 = samples[Math.min(samples.length - 1, Math.floor(samples.length * 0.92))];
        peak = Math.max(1.8, Math.min(1e5, p92 * 1.18));
      }
    }
    return peak;
  }, [compiled1.fn, compiled2.fn, domain]);

  const buildPath = React.useCallback(
    (fn: ((x: number) => number) | null) => {
      if (!fn) return '';
      const steps = 220;
      const segments: string[] = [];
      let current: string[] = [];
      for (let i = 0; i <= steps; i++) {
        const x = -domain + (2 * domain * i) / steps;
        const y = fn(x);
        if (!Number.isFinite(y) || Math.abs(y) > yMax * 4) {
          if (current.length > 1) segments.push(`M ${current.join(' L ')}`);
          current = [];
          continue;
        }
        const px = ((x + domain) / (2 * domain)) * w;
        const py = h / 2 - (y / yMax) * (h / 2 - 14);
        current.push(`${px.toFixed(1)},${py.toFixed(1)}`);
      }
      if (current.length > 1) segments.push(`M ${current.join(' L ')}`);
      return segments.join(' ');
    },
    [domain, yMax]
  );

  const path1 = useMemo(() => buildPath(compiled1.fn), [buildPath, compiled1.fn]);
  const path2 = useMemo(() => buildPath(compiled2.fn), [buildPath, compiled2.fn]);

  const hoverY1 = hoverX !== null && compiled1.fn ? compiled1.fn(hoverX) : null;
  const hoverY2 = hoverX !== null && compiled2.fn ? compiled2.fn(hoverX) : null;
  const hoverPx = hoverX !== null ? ((hoverX + domain) / (2 * domain)) * w : null;

  return (
    <div className="shell-outer my-5">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[12px]">
        <div className="flex items-center gap-2">
          <span className="fw-510 text-[var(--fg)]">Interactive Function Plotter</span>
          <span className="mono text-[10.5px] px-1.5 py-0.5 rounded border border-[var(--border)] text-[var(--muted)]">
            Interactive Artifact
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {PLOT_PRESETS.map((p) => (
            <button
              key={p.label}
              onClick={() => {
                setExpr1(p.f1);
                setExpr2(p.f2);
              }}
              className="btn-quiet px-2 py-0.5 rounded text-[11px] border border-[var(--border-soft)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--fg)]"
            >
              {p.label}
            </button>
          ))}
          {onExport && (
            <button
              onClick={onExport}
              className="btn-quiet flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border border-[var(--border)] text-[var(--fg-2)] hover:text-[var(--fg)]"
            >
              <Download className="w-3 h-3" />
              <span>Export</span>
            </button>
          )}
        </div>
      </div>

      <div className="shell-inner p-4 space-y-3.5">
        {/* Equation Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[12px]">
          <div className="flex items-center gap-2 px-2.5 h-8 rounded-md border border-[var(--border)] bg-[var(--bg)]">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: 'var(--accent)' }} />
            <span className="mono text-[11px] text-[var(--muted)] shrink-0">f(x) =</span>
            <input
              value={expr1}
              onChange={(e) => setExpr1(e.target.value)}
              spellCheck={false}
              className="w-full bg-transparent mono text-[12px] text-[var(--fg)] outline-none"
            />
          </div>
          <div className="flex items-center gap-2 px-2.5 h-8 rounded-md border border-[var(--border)] bg-[var(--bg)]">
            <span className="w-2 h-2 rounded-full shrink-0 bg-[var(--muted)]" />
            <span className="mono text-[11px] text-[var(--muted)] shrink-0">g(x) =</span>
            <input
              value={expr2}
              onChange={(e) => setExpr2(e.target.value)}
              placeholder="optional second curve"
              spellCheck={false}
              className="w-full bg-transparent mono text-[12px] text-[var(--fg)] placeholder:text-[var(--meta)] outline-none"
            />
          </div>
        </div>

        {(compiled1.error || (expr2.trim() && compiled2.error)) && (
          <div className="text-[11px] text-red-400 mono">
            {compiled1.error || compiled2.error}
          </div>
        )}

        {/* Interactive SVG Plot */}
        <div className="rounded-md border border-[var(--border-soft)] bg-[var(--bg)] p-2 relative">
          <svg
            viewBox={`0 0 ${w} ${h}`}
            className="w-full h-52 cursor-crosshair"
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = (e.clientX - rect.left) / Math.max(1, rect.width);
              setHoverX(-domain + ratio * 2 * domain);
            }}
            onMouseLeave={() => setHoverX(null)}
          >
            {/* Coordinate Axes */}
            <line x1="0" y1={h / 2} x2={w} y2={h / 2} stroke="var(--border)" strokeWidth="1" />
            <line x1={w / 2} y1="0" x2={w / 2} y2={h} stroke="var(--border)" strokeWidth="1" />

            {/* Subtle Quarter Gridlines */}
            {[0.25, 0.75].map((f) => (
              <React.Fragment key={f}>
                <line x1={w * f} y1="0" x2={w * f} y2={h} stroke="var(--border-soft)" strokeWidth="1" />
                <line x1="0" y1={h * f} x2={w} y2={h * f} stroke="var(--border-soft)" strokeWidth="1" />
              </React.Fragment>
            ))}

            {/* Secondary Curve g(x) */}
            {path2 && (
              <path
                d={path2}
                fill="none"
                stroke="var(--muted)"
                strokeWidth="1.5"
                strokeDasharray="4 4"
                strokeLinecap="round"
              />
            )}

            {/* Primary Curve f(x) */}
            {path1 && (
              <path
                d={path1}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
            )}

            {/* Interactive Hover Crosshair */}
            {hoverPx !== null && (
              <>
                <line
                  x1={hoverPx}
                  y1="0"
                  x2={hoverPx}
                  y2={h}
                  stroke="var(--border)"
                  strokeDasharray="2 3"
                  strokeWidth="1"
                />
                {hoverY1 !== null && Number.isFinite(hoverY1) && Math.abs(hoverY1) <= yMax * 1.1 && (
                  <circle
                    cx={hoverPx}
                    cy={h / 2 - (hoverY1 / yMax) * (h / 2 - 14)}
                    r="4"
                    fill="var(--accent)"
                  />
                )}
              </>
            )}
          </svg>

          {/* Hover Coordinate Readout */}
          <div className="mt-1.5 flex items-center justify-between text-[11px] mono text-[var(--muted)] px-1">
            <span>
              {hoverX !== null
                ? `x = ${hoverX.toFixed(2)}  ·  f(x) = ${
                    hoverY1 !== null && Number.isFinite(hoverY1) ? hoverY1.toFixed(3) : '—'
                  }${
                    hoverY2 !== null && Number.isFinite(hoverY2) ? `  ·  g(x) = ${hoverY2.toFixed(3)}` : ''
                  }`
                : 'Hover curve to inspect exact (x, f(x)) coordinates'}
            </span>
            <span>x ∈ [-{domain}, {domain}]</span>
          </div>
        </div>

        {/* Domain Zoom Slider */}
        <label className="flex items-center gap-3 text-[11.5px]">
          <span className="text-[var(--muted)] shrink-0">Domain Span</span>
          <input
            type="range"
            min={2}
            max={20}
            step={1}
            value={domain}
            onChange={(e) => setDomain(Number(e.target.value))}
            className="flex-1 accent-[var(--accent)]"
          />
          <span className="mono text-[var(--fg)] w-14 text-right">±{domain}</span>
        </label>
      </div>
    </div>
  );
};

const DIAGRAM_PRESETS = [
  {
    label: 'Audio Pipeline',
    dsl: `Mic Capture -> DeepFilterNet -> Silero VAD -> whisper.cpp\nwhisper.cpp -[timestamps]-> Structured Notes\nStructured Notes -> Knowledge Graph`,
  },
  {
    label: 'SVD & ML',
    dsl: `Matrix A -[factorize]-> U Sigma V^T\nU Sigma V^T -> Low-Rank A_k\nLow-Rank A_k -> PCA\nLow-Rank A_k -> LoRA Weights`,
  },
  {
    label: 'Training Loop',
    dsl: `Input Batch -> Forward Pass -> Loss L\nLoss L -[grad]-> Backprop -> Optimizer Step`,
  },
];

export const DiagramArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [dsl, setDsl] = useState(DIAGRAM_PRESETS[0].dsl);
  const [editingDsl, setEditingDsl] = useState(false);

  const parsed = useMemo(() => parseDiagramDsl(dsl), [dsl]);

  const maxCol = Math.max(0, ...parsed.nodes.map((n) => n.col));
  const maxRow = Math.max(0, ...parsed.nodes.map((n) => n.row));
  const nodeW = 132;
  const nodeH = 38;
  const gapX = 56;
  const gapY = 26;
  const pad = 20;
  const svgW = Math.max(460, pad * 2 + (maxCol + 1) * nodeW + maxCol * gapX);
  const svgH = Math.max(150, pad * 2 + (maxRow + 1) * nodeH + maxRow * gapY);

  const posMap = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    parsed.nodes.forEach((n) => {
      map.set(n.id, {
        x: pad + n.col * (nodeW + gapX),
        y: pad + n.row * (nodeH + gapY),
      });
    });
    return map;
  }, [parsed.nodes]);

  return (
    <div className="shell-outer my-5">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[12px]">
        <div className="flex items-center gap-2">
          <span className="fw-510 text-[var(--fg)]">Flowchart &amp; Concept Diagram</span>
          <span className="mono text-[10.5px] px-1.5 py-0.5 rounded border border-[var(--border)] text-[var(--muted)]">
            {parsed.nodes.length} nodes · {parsed.edges.length} edges
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {DIAGRAM_PRESETS.map((p) => (
            <button
              key={p.label}
              onClick={() => setDsl(p.dsl)}
              className="btn-quiet px-2 py-0.5 rounded text-[11px] border border-[var(--border-soft)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--fg)]"
            >
              {p.label}
            </button>
          ))}
          <button
            onClick={() => setEditingDsl((e) => !e)}
            className="btn-quiet px-2 py-0.5 rounded text-[11px] border border-[var(--border)] bg-[var(--bg)] text-[var(--fg-2)] hover:text-[var(--fg)]"
          >
            {editingDsl ? 'Hide DSL' : 'Edit DSL'}
          </button>
          {onExport && (
            <button
              onClick={onExport}
              className="btn-quiet flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border border-[var(--border)] text-[var(--fg-2)] hover:text-[var(--fg)]"
            >
              <Download className="w-3 h-3" />
              <span>Export</span>
            </button>
          )}
        </div>
      </div>

      <div className="shell-inner p-4 space-y-3">
        <div className="rounded-md border border-[var(--border-soft)] bg-[var(--bg)] p-2 overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full min-w-[440px]" style={{ height: Math.min(280, svgH) }}>
            <defs>
              <marker id="mushin-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent)" />
              </marker>
            </defs>

            {parsed.edges.map((e, idx) => {
              const a = posMap.get(e.from);
              const b = posMap.get(e.to);
              if (!a || !b) return null;
              const x1 = a.x + nodeW;
              const y1 = a.y + nodeH / 2;
              const x2 = b.x - 4;
              const y2 = b.y + nodeH / 2;
              const cx = (x1 + x2) / 2;
              return (
                <g key={idx}>
                  <path
                    d={`M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="1.5"
                    strokeOpacity="0.8"
                    markerEnd="url(#mushin-arrow)"
                  />
                  {e.label && (
                    <text
                      x={cx}
                      y={(y1 + y2) / 2 - 5}
                      textAnchor="middle"
                      fill="var(--muted)"
                      fontSize="10"
                      fontFamily="ui-monospace, monospace"
                    >
                      {e.label}
                    </text>
                  )}
                </g>
              );
            })}

            {parsed.nodes.map((n) => {
              const p = posMap.get(n.id);
              if (!p) return null;
              return (
                <g key={n.id} transform={`translate(${p.x}, ${p.y})`}>
                  <rect
                    width={nodeW}
                    height={nodeH}
                    rx="7"
                    fill="var(--surface)"
                    stroke="var(--border)"
                    strokeWidth="1"
                  />
                  <text
                    x={nodeW / 2}
                    y={nodeH / 2 + 4}
                    textAnchor="middle"
                    fill="var(--fg)"
                    fontSize="11.5"
                    fontWeight="500"
                    fontFamily="-apple-system, Inter, sans-serif"
                  >
                    {n.label.length > 17 ? `${n.label.slice(0, 16)}…` : n.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {editingDsl && (
          <textarea
            value={dsl}
            onChange={(e) => setDsl(e.target.value)}
            rows={4}
            spellCheck={false}
            placeholder="A -> B -[label]-> C"
            className="w-full p-2.5 rounded-[7px] border border-[var(--border)] bg-[var(--bg)] mono text-[12px] text-[var(--fg)] outline-none resize-y select-text"
          />
        )}
      </div>
    </div>
  );
};


export const ComputeCellArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [script, setScript] = useState(DEFAULT_COMPUTE_SCRIPT);
  const result = useMemo(() => evaluateComputeCell(script), [script]);

  return (
    <div className="shell-outer my-5">
      <div className="flex items-center justify-between px-3 py-2 text-[12px]">
        <div className="flex items-center gap-2">
          <span className="fw-510 text-[var(--fg)]">STEM Compute Cell</span>
          <span className="mono text-[10.5px] px-1.5 py-0.5 rounded border border-[var(--border)] text-[var(--muted)]">
            Offline Live Eval
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setScript(DEFAULT_COMPUTE_SCRIPT)}
            className="btn-quiet px-2 py-0.5 rounded text-[11px] border border-[var(--border)] text-[var(--muted)] hover:text-[var(--fg)]"
          >
            Reset
          </button>
          {onExport && (
            <button
              onClick={onExport}
              className="btn-quiet flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border border-[var(--border)] text-[var(--fg-2)] hover:text-[var(--fg)]"
            >
              <Download className="w-3 h-3" />
              <span>Export</span>
            </button>
          )}
        </div>
      </div>

      <div className="shell-inner p-3 grid grid-cols-1 md:grid-cols-2 gap-3">
        <textarea
          value={script}
          onChange={(e) => setScript(e.target.value)}
          rows={7}
          spellCheck={false}
          className="w-full p-2.5 rounded-[7px] border border-[var(--border)] bg-[var(--bg)] mono text-[12px] leading-[1.6] text-[var(--fg)] outline-none focus:border-[var(--accent)] resize-y select-text"
        />
        <div className="rounded-[7px] border border-[var(--border-soft)] bg-[var(--bg)] p-2.5 space-y-1.5 overflow-auto max-h-[210px]">
          <div className="text-[10px] uppercase tracking-[0.06em] text-[var(--meta)] fw-510">
            Live Output
          </div>
          {result.lines.filter((l) => !l.isComment).map((line) => (
            <div
              key={line.lineNumber}
              className="flex items-center justify-between gap-2 mono text-[11.5px] py-0.5 border-b border-[var(--border-soft)] last:border-b-0"
            >
              <span className="text-[var(--muted)] truncate">
                {line.variable || `L${line.lineNumber}`}
              </span>
              {line.error ? (
                <span className="text-red-400 text-[10.5px] truncate" title={line.error}>
                  {line.error}
                </span>
              ) : (
                <span className="text-[var(--accent)] fw-510 shrink-0">{line.formatted}</span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

type FourierWaveKind = 'square' | 'sawtooth' | 'triangle';

export const FourierArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [wave, setWave] = useState<FourierWaveKind>('square');
  const [harmonics, setHarmonics] = useState(5);
  const [freq, setFreq] = useState(1);

  const { targetPath, approxPath, rmsError, equationSummary } = useMemo(() => {
    const w = 520;
    const h = 176;
    const padX = 24;
    const midY = h / 2;
    const ampY = 56;
    const steps = 160;
    const tPts: string[] = [];
    const aPts: string[] = [];
    let sqErr = 0;

    for (let i = 0; i <= steps; i++) {
      const xNorm = (i / steps) * 2 * Math.PI * freq;
      const sx = padX + (i / steps) * (w - padX * 2);

      // Ideal target waveform
      const phase = ((xNorm % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      const ideal =
        wave === 'square'
          ? phase < Math.PI
            ? 1
            : -1
          : wave === 'sawtooth'
            ? 1 - phase / Math.PI
            : phase < Math.PI
              ? -1 + (2 * phase) / Math.PI
              : 3 - (2 * phase) / Math.PI;

      // Partial Fourier sum up to N harmonics
      let sum = 0;
      for (let k = 1; k <= harmonics; k++) {
        if (wave === 'square') {
          const n = 2 * k - 1;
          sum += (4 / (Math.PI * n)) * Math.sin(n * xNorm);
        } else if (wave === 'sawtooth') {
          sum += (2 / (Math.PI * k)) * Math.sin(k * xNorm);
        } else {
          const n = 2 * k - 1;
          const sign = k % 2 === 1 ? -1 : 1;
          sum += (sign * 8 * Math.cos(n * xNorm)) / (Math.PI * Math.PI * n * n);
        }
      }

      sqErr += (ideal - sum) * (ideal - sum);
      tPts.push(`${sx.toFixed(1)},${(midY - ideal * ampY).toFixed(1)}`);
      aPts.push(`${sx.toFixed(1)},${(midY - sum * ampY).toFixed(1)}`);
    }

    const eq =
      wave === 'square'
        ? `f_${harmonics}(x) = (4/π) Σ_{k=1..${harmonics}} sin((2k-1)·${freq}x)/(2k-1)`
        : wave === 'sawtooth'
          ? `f_${harmonics}(x) = (2/π) Σ_{k=1..${harmonics}} sin(k·${freq}x)/k`
          : `f_${harmonics}(x) = -(8/π²) Σ_{k=1..${harmonics}} (-1)^{k-1} cos((2k-1)·${freq}x)/(2k-1)²`;

    return {
      targetPath: `M ${tPts.join(' L ')}`,
      approxPath: `M ${aPts.join(' L ')}`,
      rmsError: Math.sqrt(sqErr / (steps + 1)),
      equationSummary: eq,
    };
  }, [wave, harmonics, freq]);

  return (
    <div className="shell-outer my-5">
      <div className="flex items-center justify-between px-3 py-2 text-[12px]">
        <div className="flex items-center gap-2">
          <span className="fw-510 text-[var(--fg)]">Fourier Series Synthesizer</span>
          <span className="mono text-[10.5px] px-1.5 py-0.5 rounded border border-[var(--border)] text-[var(--muted)]">
            Interactive Artifact
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {(['square', 'sawtooth', 'triangle'] as FourierWaveKind[]).map((kind) => (
            <button
              key={kind}
              onClick={() => setWave(kind)}
              className={`btn-quiet px-2 py-0.5 rounded text-[11px] border capitalize ${
                wave === kind
                  ? 'border-[var(--accent)] bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                  : 'border-[var(--border)] text-[var(--muted)] hover:text-[var(--fg)]'
              }`}
            >
              {kind}
            </button>
          ))}
          {onExport && (
            <button
              onClick={onExport}
              className="btn-quiet flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border border-[var(--border)] text-[var(--fg-2)] hover:text-[var(--fg)]"
            >
              <Download className="w-3 h-3" />
              <span>Export</span>
            </button>
          )}
        </div>
      </div>

      <div className="shell-inner p-3 space-y-3">
        <svg viewBox="0 0 520 176" className="w-full h-[176px] rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
          <line x1="24" y1="88" x2="496" y2="88" stroke="var(--border)" strokeDasharray="3 4" />
          <path d={targetPath} fill="none" stroke="var(--border)" strokeWidth="1.5" strokeDasharray="4 4" />
          <path d={approxPath} fill="none" stroke="var(--accent)" strokeWidth="2.2" />
        </svg>

        <div className="grid grid-cols-2 gap-3 text-[11.5px]">
          <label className="space-y-1">
            <div className="flex justify-between text-[var(--muted)]">
              <span>Harmonics (N)</span>
              <span className="mono text-[var(--fg)]">{harmonics}</span>
            </div>
            <input
              type="range"
              min={1}
              max={15}
              value={harmonics}
              onChange={(e) => setHarmonics(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between text-[var(--muted)]">
              <span>Frequency (ω)</span>
              <span className="mono text-[var(--fg)]">{freq}×</span>
            </div>
            <input
              type="range"
              min={1}
              max={4}
              value={freq}
              onChange={(e) => setFreq(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-soft)] mono text-[10.5px] text-[var(--muted)]">
          <span className="truncate">{equationSummary}</span>
          <span className="shrink-0 text-[var(--fg)]">RMS Error: {rmsError.toFixed(3)}</span>
        </div>
      </div>
    </div>
  );
};


type ProbDistKind = 'normal' | 'exponential' | 'binomial';

function erfApprox(x: number): number {
  // Abramowitz & Stegun 7.1.26 (max error 1.5e-7)
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t) *
      Math.exp(-ax * ax);
  return sign * y;
}

function normalCdf(x: number, mu: number, sigma: number): number {
  return 0.5 * (1 + erfApprox((x - mu) / (sigma * Math.SQRT2)));
}

function logFactorial(n: number): number {
  let s = 0;
  for (let i = 2; i <= n; i++) s += Math.log(i);
  return s;
}

function binomialPmf(k: number, n: number, p: number): number {
  if (k < 0 || k > n) return 0;
  if (p <= 0) return k === 0 ? 1 : 0;
  if (p >= 1) return k === n ? 1 : 0;
  const logP = logFactorial(n) - logFactorial(k) - logFactorial(n - k) + k * Math.log(p) + (n - k) * Math.log(1 - p);
  return Math.exp(logP);
}

export const ProbabilityArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [dist, setDist] = useState<ProbDistKind>('normal');
  const [mu, setMu] = useState(0);
  const [sigma, setSigma] = useState(1.2);
  const [lambda, setLambda] = useState(1.0);
  const [binN, setBinN] = useState(14);
  const [binP, setBinP] = useState(0.5);
  const [boundA, setBoundA] = useState(-1);
  const [boundB, setBoundB] = useState(1.5);

  const computed = useMemo(() => {
    const w = 520;
    const padX = 28;
    const baseY = 152;
    const plotH = 122;

    if (dist === 'binomial') {
      const lo = Math.max(0, Math.min(binN, Math.round(boundA)));
      const hi = Math.max(lo, Math.min(binN, Math.round(boundB)));
      const probs = Array.from({ length: binN + 1 }, (_, k) => binomialPmf(k, binN, binP));
      const maxP = Math.max(0.05, ...probs);
      const barW = Math.max(6, (w - padX * 2) / (binN + 1) - 4);
      const bars = probs.map((pr, k) => {
        const x = padX + (k / Math.max(1, binN + 1)) * (w - padX * 2) + 2;
        const bh = (pr / maxP) * plotH;
        return { k, x, y: baseY - bh, w: barW, h: bh, inRange: k >= lo && k <= hi };
      });
      const intervalProb = probs.slice(lo, hi + 1).reduce((a, b) => a + b, 0);
      const mean = binN * binP;
      const variance = binN * binP * (1 - binP);
      return {
        bars,
        curvePath: '',
        shadePath: '',
        intervalProb,
        mean,
        std: Math.sqrt(variance),
        rangeLabel: `P(${lo} ≤ X ≤ ${hi})`,
      };
    }

    const xMin = dist === 'normal' ? -6 : 0;
    const xMax = dist === 'normal' ? 6 : 8;
    const a = Math.max(xMin, Math.min(xMax, Math.min(boundA, boundB)));
    const b = Math.max(a, Math.min(xMax, Math.max(boundA, boundB)));
    const pdf = (x: number) => {
      if (dist === 'normal') {
        const z = (x - mu) / sigma;
        return Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI));
      }
      return x < 0 ? 0 : lambda * Math.exp(-lambda * x);
    };

    const steps = 140;
    let maxY = 0.05;
    const samples: Array<{ x: number; y: number }> = [];
    for (let i = 0; i <= steps; i++) {
      const x = xMin + (i / steps) * (xMax - xMin);
      const y = pdf(x);
      if (y > maxY) maxY = y;
      samples.push({ x, y });
    }

    const toSvgX = (x: number) => padX + ((x - xMin) / (xMax - xMin)) * (w - padX * 2);
    const toSvgY = (y: number) => baseY - (y / (maxY * 1.08)) * plotH;

    const curvePath = `M ${samples.map((p) => `${toSvgX(p.x).toFixed(1)},${toSvgY(p.y).toFixed(1)}`).join(' L ')}`;
    const shaded = samples.filter((p) => p.x >= a && p.x <= b);
    const shadePath =
      shaded.length > 1
        ? `M ${toSvgX(shaded[0].x).toFixed(1)},${baseY} L ${shaded
            .map((p) => `${toSvgX(p.x).toFixed(1)},${toSvgY(p.y).toFixed(1)}`)
            .join(' L ')} L ${toSvgX(shaded[shaded.length - 1].x).toFixed(1)},${baseY} Z`
        : '';

    const intervalProb =
      dist === 'normal'
        ? Math.max(0, normalCdf(b, mu, sigma) - normalCdf(a, mu, sigma))
        : Math.max(0, Math.exp(-lambda * a) - Math.exp(-lambda * b));

    return {
      bars: [],
      curvePath,
      shadePath,
      intervalProb,
      mean: dist === 'normal' ? mu : 1 / lambda,
      std: dist === 'normal' ? sigma : 1 / lambda,
      rangeLabel: `P(${a.toFixed(1)} ≤ X ≤ ${b.toFixed(1)})`,
    };
  }, [dist, mu, sigma, lambda, binN, binP, boundA, boundB]);

  return (
    <div className="shell-outer my-5">
      <div className="flex items-center justify-between px-3 py-2 text-[12px]">
        <div className="flex items-center gap-2">
          <span className="fw-510 text-[var(--fg)]">Probability Distribution Explorer</span>
          <span className="mono text-[10.5px] px-1.5 py-0.5 rounded border border-[var(--border)] text-[var(--muted)]">
            Interactive Artifact
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {(['normal', 'exponential', 'binomial'] as ProbDistKind[]).map((k) => (
            <button
              key={k}
              onClick={() => {
                setDist(k);
                if (k === 'binomial') {
                  setBoundA(4);
                  setBoundB(10);
                } else if (k === 'exponential') {
                  setBoundA(0);
                  setBoundB(2);
                } else {
                  setBoundA(-1);
                  setBoundB(1.5);
                }
              }}
              className={`btn-quiet px-2 py-0.5 rounded text-[11px] border capitalize ${
                dist === k
                  ? 'border-[var(--accent)] bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                  : 'border-[var(--border)] text-[var(--muted)] hover:text-[var(--fg)]'
              }`}
            >
              {k}
            </button>
          ))}
          {onExport && (
            <button
              onClick={onExport}
              className="btn-quiet flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border border-[var(--border)] text-[var(--fg-2)] hover:text-[var(--fg)]"
            >
              <Download className="w-3 h-3" />
              <span>Export</span>
            </button>
          )}
        </div>
      </div>

      <div className="shell-inner p-3 space-y-3">
        <svg viewBox="0 0 520 176" className="w-full h-[176px] rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
          <line x1="28" y1="152" x2="492" y2="152" stroke="var(--border)" />
          {dist === 'binomial' ? (
            computed.bars.map((bar) => (
              <rect
                key={bar.k}
                x={bar.x}
                y={bar.y}
                width={bar.w}
                height={Math.max(1, bar.h)}
                rx="2"
                fill={bar.inRange ? 'var(--accent)' : 'var(--border)'}
                fillOpacity={bar.inRange ? 0.88 : 0.65}
              />
            ))
          ) : (
            <>
              {computed.shadePath && (
                <path d={computed.shadePath} fill="var(--accent)" fillOpacity="0.24" />
              )}
              <path d={computed.curvePath} fill="none" stroke="var(--accent)" strokeWidth="2.2" />
            </>
          )}
        </svg>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11.5px]">
          {dist === 'normal' && (
            <>
              <label className="space-y-1">
                <div className="flex justify-between text-[var(--muted)]">
                  <span>Mean μ</span>
                  <span className="mono text-[var(--fg)]">{mu.toFixed(1)}</span>
                </div>
                <input type="range" min={-3} max={3} step={0.1} value={mu} onChange={(e) => setMu(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between text-[var(--muted)]">
                  <span>Std σ</span>
                  <span className="mono text-[var(--fg)]">{sigma.toFixed(1)}</span>
                </div>
                <input type="range" min={0.4} max={2.5} step={0.1} value={sigma} onChange={(e) => setSigma(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
              </label>
            </>
          )}
          {dist === 'exponential' && (
            <label className="space-y-1 sm:col-span-2">
              <div className="flex justify-between text-[var(--muted)]">
                <span>Rate λ</span>
                <span className="mono text-[var(--fg)]">{lambda.toFixed(2)}</span>
              </div>
              <input type="range" min={0.2} max={3} step={0.1} value={lambda} onChange={(e) => setLambda(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
            </label>
          )}
          {dist === 'binomial' && (
            <>
              <label className="space-y-1">
                <div className="flex justify-between text-[var(--muted)]">
                  <span>Trials n</span>
                  <span className="mono text-[var(--fg)]">{binN}</span>
                </div>
                <input type="range" min={4} max={24} step={1} value={binN} onChange={(e) => setBinN(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between text-[var(--muted)]">
                  <span>Prob p</span>
                  <span className="mono text-[var(--fg)]">{binP.toFixed(2)}</span>
                </div>
                <input type="range" min={0.05} max={0.95} step={0.05} value={binP} onChange={(e) => setBinP(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
              </label>
            </>
          )}
          <label className="space-y-1">
            <div className="flex justify-between text-[var(--muted)]">
              <span>Lower a</span>
              <span className="mono text-[var(--fg)]">{boundA.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={dist === 'normal' ? -5 : 0}
              max={dist === 'binomial' ? binN : 6}
              step={dist === 'binomial' ? 1 : 0.2}
              value={boundA}
              onChange={(e) => setBoundA(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between text-[var(--muted)]">
              <span>Upper b</span>
              <span className="mono text-[var(--fg)]">{boundB.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={dist === 'normal' ? -5 : 0}
              max={dist === 'binomial' ? binN : 6}
              step={dist === 'binomial' ? 1 : 0.2}
              value={boundB}
              onChange={(e) => setBoundB(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-soft)] mono text-[11px]">
          <span className="text-[var(--accent)] fw-510">
            {computed.rangeLabel} = {(computed.intervalProb * 100).toFixed(2)}%
          </span>
          <span className="text-[var(--muted)]">
            E[X] = {computed.mean.toFixed(2)} · σ = {computed.std.toFixed(2)}
          </span>
        </div>
      </div>
    </div>
  );
};


export const MatrixArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [m, setM] = useState<[[number, number], [number, number]]>([
    [1.6, 0.5],
    [0.2, 1.1],
  ]);

  const analysis = useMemo(() => analyzeMatrix2x2(m), [m]);

  const { circlePath, mappedPath, e1, e2 } = useMemo(() => {
    const cx = 110;
    const cy = 92;
    const scale = 34;
    const origPts: string[] = [];
    const mapPts: string[] = [];
    const steps = 64;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * 2 * Math.PI;
      const x = Math.cos(t);
      const y = Math.sin(t);
      const mx = m[0][0] * x + m[0][1] * y;
      const my = m[1][0] * x + m[1][1] * y;
      origPts.push(`${(cx + x * scale).toFixed(1)},${(cy - y * scale).toFixed(1)}`);
      mapPts.push(`${(cx + mx * scale).toFixed(1)},${(cy - my * scale).toFixed(1)}`);
    }
    return {
      circlePath: `M ${origPts.join(' L ')} Z`,
      mappedPath: `M ${mapPts.join(' L ')} Z`,
      e1: { x: cx + m[0][0] * scale, y: cy - m[1][0] * scale },
      e2: { x: cx + m[0][1] * scale, y: cy - m[1][1] * scale },
    };
  }, [m]);

  const updateCell = (r: 0 | 1, c: 0 | 1, raw: string) => {
    const val = Number(raw);
    if (Number.isNaN(val)) return;
    setM((prev) => {
      const next: [[number, number], [number, number]] = [
        [prev[0][0], prev[0][1]],
        [prev[1][0], prev[1][1]],
      ];
      next[r][c] = val;
      return next;
    });
  };

  return (
    <div className="shell-outer my-5">
      <div className="flex items-center justify-between px-3 py-2 text-[12px]">
        <div className="flex items-center gap-2">
          <span className="fw-510 text-[var(--fg)]">2×2 Matrix &amp; Eigenvalue Playground</span>
          <span className="mono text-[10.5px] px-1.5 py-0.5 rounded border border-[var(--border)] text-[var(--muted)]">
            Interactive Artifact
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setM([[0, -1], [1, 0]])}
            className="btn-quiet px-2 py-0.5 rounded text-[11px] border border-[var(--border)] text-[var(--muted)] hover:text-[var(--fg)]"
          >
            90° Rot
          </button>
          <button
            onClick={() => setM([[1.5, 0.8], [0, 1]])}
            className="btn-quiet px-2 py-0.5 rounded text-[11px] border border-[var(--border)] text-[var(--muted)] hover:text-[var(--fg)]"
          >
            Shear
          </button>
          {onExport && (
            <button
              onClick={onExport}
              className="btn-quiet flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border border-[var(--border)] text-[var(--fg-2)] hover:text-[var(--fg)]"
            >
              <Download className="w-3 h-3" />
              <span>Export</span>
            </button>
          )}
        </div>
      </div>

      <div className="shell-inner p-3 grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2 max-w-[180px]">
            {([0, 1] as const).map((r) =>
              ([0, 1] as const).map((c) => (
                <input
                  key={`${r}-${c}`}
                  type="number"
                  step="0.1"
                  value={m[r][c]}
                  onChange={(e) => updateCell(r, c, e.target.value)}
                  className="h-9 px-2 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] mono text-[13px] text-center text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                />
              ))
            )}
          </div>
          <div className="space-y-1 mono text-[11.5px] text-[var(--muted)]">
            <div>
              det(A) = <span className="text-[var(--fg)] fw-510">{analysis.det.toFixed(3)}</span> · tr(A) ={' '}
              <span className="text-[var(--fg)] fw-510">{analysis.trace.toFixed(3)}</span> · rank ={' '}
              <span className="text-[var(--fg)] fw-510">{analysis.rank}</span>
            </div>
            <div>
              λ = <span className="text-[var(--accent)] fw-510">{analysis.eigenvalues.join(', ')}</span>
            </div>
            {analysis.inverse ? (
              <div className="text-[10.5px]">
                A⁻¹ = [[{analysis.inverse[0][0].toFixed(2)}, {analysis.inverse[0][1].toFixed(2)}], [
                {analysis.inverse[1][0].toFixed(2)}, {analysis.inverse[1][1].toFixed(2)}]]
              </div>
            ) : (
              <div className="text-[10.5px] text-red-400">Singular matrix (not invertible)</div>
            )}
          </div>
        </div>

        <svg viewBox="0 0 220 184" className="w-full h-[184px] rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
          <line x1="12" y1="92" x2="208" y2="92" stroke="var(--border-soft)" />
          <line x1="110" y1="12" x2="110" y2="172" stroke="var(--border-soft)" />
          <path d={circlePath} fill="none" stroke="var(--border)" strokeDasharray="3 3" />
          <path d={mappedPath} fill="var(--accent)" fillOpacity="0.14" stroke="var(--accent)" strokeWidth="2" />
          <line x1="110" y1="92" x2={e1.x} y2={e1.y} stroke="#10b981" strokeWidth="2" />
          <line x1="110" y1="92" x2={e2.x} y2={e2.y} stroke="#f59e0b" strokeWidth="2" />
          <circle cx={e1.x} cy={e1.y} r="3" fill="#10b981" />
          <circle cx={e2.x} cy={e2.y} r="3" fill="#f59e0b" />
        </svg>
      </div>
    </div>
  );
};


export const CalculusArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [expr, setExpr] = useState('sin(x) + 0.25*x');
  const [x0, setX0] = useState(1.0);
  const [boundA, setBoundA] = useState(-1.5);
  const [boundB, setBoundB] = useState(2.5);

  const analysis = useMemo(() => analyzeCalculusFn(expr, x0, boundA, boundB, -6, 6, 120), [expr, x0, boundA, boundB]);

  const { curvePath, shadePath, tangentLine, pointCoords, zeroY } = useMemo(() => {
    const w = 520;
    const h = 180;
    const padX = 26;
    const padY = 18;
    const xMin = -6;
    const xMax = 6;
    const yVals = analysis.samples.map((p) => p.y);
    const maxAbsY = Math.max(2, ...yVals.map((v) => Math.abs(v)));
    const yMin = -maxAbsY * 1.15;
    const yMax = maxAbsY * 1.15;

    const sx = (x: number) => padX + ((x - xMin) / (xMax - xMin)) * (w - padX * 2);
    const sy = (y: number) => h - padY - ((y - yMin) / (yMax - yMin)) * (h - padY * 2);

    const curve = analysis.samples.length
      ? `M ${analysis.samples.map((p) => `${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' L ')}`
      : '';

    const lo = Math.min(boundA, boundB);
    const hi = Math.max(boundA, boundB);
    const zY = sy(0);
    const inBand = analysis.samples.filter((p) => p.x >= lo && p.x <= hi);
    const shade =
      inBand.length > 1
        ? `M ${sx(inBand[0].x).toFixed(1)},${zY.toFixed(1)} L ${inBand
            .map((p) => `${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`)
            .join(' L ')} L ${sx(inBand[inBand.length - 1].x).toFixed(1)},${zY.toFixed(1)} Z`
        : '';

    const tx1 = x0 - 1.4;
    const tx2 = x0 + 1.4;
    const ty1 = analysis.fx0 + analysis.slope * (tx1 - x0);
    const ty2 = analysis.fx0 + analysis.slope * (tx2 - x0);

    return {
      curvePath: curve,
      shadePath: shade,
      tangentLine: Number.isFinite(ty1) && Number.isFinite(ty2)
        ? { x1: sx(tx1), y1: sy(ty1), x2: sx(tx2), y2: sy(ty2) }
        : null,
      pointCoords: Number.isFinite(analysis.fx0) ? { x: sx(x0), y: sy(analysis.fx0) } : null,
      zeroY: zY,
    };
  }, [analysis, x0, boundA, boundB]);

  return (
    <div className="shell-outer my-5">
      <div className="flex items-center justify-between px-3 py-2 text-[12px]">
        <div className="flex items-center gap-2">
          <span className="fw-510 text-[var(--fg)]">Calculus Tangent &amp; Integral Lab</span>
          <span className="mono text-[10.5px] px-1.5 py-0.5 rounded border border-[var(--border)] text-[var(--muted)]">
            Interactive Artifact
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {['sin(x) + 0.25*x', 'x^2 - 2', 'exp(-x^2/2)'].map((preset) => (
            <button
              key={preset}
              onClick={() => setExpr(preset)}
              className="btn-quiet px-2 py-0.5 rounded text-[10.5px] mono border border-[var(--border)] text-[var(--muted)] hover:text-[var(--fg)]"
            >
              {preset}
            </button>
          ))}
          {onExport && (
            <button
              onClick={onExport}
              className="btn-quiet flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border border-[var(--border)] text-[var(--fg-2)] hover:text-[var(--fg)]"
            >
              <Download className="w-3 h-3" />
              <span>Export</span>
            </button>
          )}
        </div>
      </div>

      <div className="shell-inner p-3 space-y-3">
        <div className="flex items-center gap-2">
          <span className="mono text-[12px] text-[var(--muted)] shrink-0">f(x) =</span>
          <input
            value={expr}
            onChange={(e) => setExpr(e.target.value)}
            spellCheck={false}
            className="flex-1 h-8 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] mono text-[12.5px] text-[var(--fg)] outline-none focus:border-[var(--accent)]"
          />
        </div>

        <svg viewBox="0 0 520 180" className="w-full h-[180px] rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
          <line x1="26" y1={zeroY} x2="494" y2={zeroY} stroke="var(--border)" strokeDasharray="3 4" />
          <line x1="260" y1="18" x2="260" y2="162" stroke="var(--border-soft)" />
          {shadePath && <path d={shadePath} fill="var(--accent)" fillOpacity="0.22" />}
          {curvePath && <path d={curvePath} fill="none" stroke="var(--accent)" strokeWidth="2.2" />}
          {tangentLine && (
            <line
              x1={tangentLine.x1}
              y1={tangentLine.y1}
              x2={tangentLine.x2}
              y2={tangentLine.y2}
              stroke="#10b981"
              strokeWidth="2"
              strokeDasharray="4 3"
            />
          )}
          {pointCoords && <circle cx={pointCoords.x} cy={pointCoords.y} r="4.5" fill="#10b981" />}
        </svg>

        <div className="grid grid-cols-3 gap-2.5 text-[11.5px]">
          <label className="space-y-1">
            <div className="flex justify-between text-[var(--muted)]">
              <span>Tangent x₀</span>
              <span className="mono text-[var(--fg)]">{x0.toFixed(1)}</span>
            </div>
            <input type="range" min={-5} max={5} step={0.1} value={x0} onChange={(e) => setX0(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between text-[var(--muted)]">
              <span>Lower a</span>
              <span className="mono text-[var(--fg)]">{boundA.toFixed(1)}</span>
            </div>
            <input type="range" min={-5} max={5} step={0.1} value={boundA} onChange={(e) => setBoundA(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between text-[var(--muted)]">
              <span>Upper b</span>
              <span className="mono text-[var(--fg)]">{boundB.toFixed(1)}</span>
            </div>
            <input type="range" min={-5} max={5} step={0.1} value={boundB} onChange={(e) => setBoundB(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-soft)] mono text-[11px]">
          {analysis.ok ? (
            <>
              <span className="text-emerald-400 fw-510">
                f({x0.toFixed(1)}) = {analysis.fx0.toFixed(3)} · f&apos;({x0.toFixed(1)}) = {analysis.slope.toFixed(3)}
              </span>
              <span className="text-[var(--accent)] fw-510">
                ∫[{boundA.toFixed(1)}, {boundB.toFixed(1)}] f(x)dx = {analysis.integral.toFixed(4)}
              </span>
            </>
          ) : (
            <span className="text-red-400">{analysis.error}</span>
          )}
        </div>
      </div>
    </div>
  );
};


export const CircuitArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [resOhm, setResOhm] = useState(1000);
  const [capUf, setCapUf] = useState(22);
  const [volts, setVolts] = useState(5);

  const rc = useMemo(() => analyzeRcCircuit(resOhm, capUf, volts, 80), [resOhm, capUf, volts]);

  const { chargePath, dischargePath, tauX } = useMemo(() => {
    const w = 520;
    const h = 172;
    const padX = 28;
    const padY = 18;
    const tMax = rc.chargingCurve[rc.chargingCurve.length - 1]?.tMs || 1;
    const sx = (t: number) => padX + (t / tMax) * (w - padX * 2);
    const sy = (v: number) => h - padY - (v / Math.max(0.1, volts * 1.08)) * (h - padY * 2);

    return {
      chargePath: `M ${rc.chargingCurve.map((p) => `${sx(p.tMs).toFixed(1)},${sy(p.vCap).toFixed(1)}`).join(' L ')}`,
      dischargePath: `M ${rc.dischargingCurve.map((p) => `${sx(p.tMs).toFixed(1)},${sy(p.vCap).toFixed(1)}`).join(' L ')}`,
      tauX: sx(rc.tauSec * 1000),
    };
  }, [rc, volts]);

  return (
    <div className="shell-outer my-5">
      <div className="flex items-center justify-between px-3 py-2 text-[12px]">
        <div className="flex items-center gap-2">
          <span className="fw-510 text-[var(--fg)]">RC Circuit Step &amp; Filter Lab</span>
          <span className="mono text-[10.5px] px-1.5 py-0.5 rounded border border-[var(--border)] text-[var(--muted)]">
            Interactive Artifact
          </span>
        </div>
        {onExport && (
          <button
            onClick={onExport}
            className="btn-quiet flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border border-[var(--border)] text-[var(--fg-2)] hover:text-[var(--fg)]"
          >
            <Download className="w-3 h-3" />
            <span>Export</span>
          </button>
        )}
      </div>

      <div className="shell-inner p-3 space-y-3">
        <svg viewBox="0 0 520 172" className="w-full h-[172px] rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
          <line x1="28" y1="154" x2="492" y2="154" stroke="var(--border)" />
          <line x1={tauX} y1="18" x2={tauX} y2="154" stroke="var(--border)" strokeDasharray="3 3" />
          <text x={tauX + 5} y="30" fill="var(--meta)" fontSize="10" fontFamily="ui-monospace, monospace">
            τ = {(rc.tauSec * 1000).toFixed(1)} ms
          </text>
          <path d={dischargePath} fill="none" stroke="var(--muted)" strokeWidth="1.6" strokeDasharray="4 4" />
          <path d={chargePath} fill="none" stroke="var(--accent)" strokeWidth="2.2" />
        </svg>

        <div className="grid grid-cols-3 gap-2.5 text-[11.5px]">
          <label className="space-y-1">
            <div className="flex justify-between text-[var(--muted)]">
              <span>R (Ω)</span>
              <span className="mono text-[var(--fg)]">{resOhm} Ω</span>
            </div>
            <input type="range" min={100} max={10000} step={100} value={resOhm} onChange={(e) => setResOhm(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between text-[var(--muted)]">
              <span>C (µF)</span>
              <span className="mono text-[var(--fg)]">{capUf} µF</span>
            </div>
            <input type="range" min={1} max={100} step={1} value={capUf} onChange={(e) => setCapUf(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between text-[var(--muted)]">
              <span>Vₛ (V)</span>
              <span className="mono text-[var(--fg)]">{volts} V</span>
            </div>
            <input type="range" min={1} max={24} step={1} value={volts} onChange={(e) => setVolts(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-soft)] mono text-[11px] text-[var(--muted)]">
          <span>
            τ = <strong className="text-[var(--accent)]">{(rc.tauSec * 1000).toFixed(2)} ms</strong> · f꜀ ={' '}
            <strong className="text-[var(--fg)]">{rc.cutoffHz.toFixed(2)} Hz</strong>
          </span>
          <span>
            Iₘₐₓ = {rc.maxCurrentMa.toFixed(2)} mA · E = {rc.storedEnergyMj.toFixed(3)} mJ
          </span>
        </div>
      </div>
    </div>
  );
};


export const ChemArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [formula, setFormula] = useState('C6H12O6');
  const [grams, setGrams] = useState(18.0);

  const res = useMemo(() => analyzeStoichiometry(formula, grams), [formula, grams]);

  return (
    <div className="shell-outer my-5">
      <div className="flex items-center justify-between px-3 py-2 text-[12px]">
        <div className="flex items-center gap-2">
          <span className="fw-510 text-[var(--fg)]">Chemistry Molar Mass &amp; Stoichiometry Lab</span>
          <span className="mono text-[10.5px] px-1.5 py-0.5 rounded border border-[var(--border)] text-[var(--muted)]">
            Interactive Artifact
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {['H2O', 'H2SO4', 'Ca(OH)2', 'C6H12O6'].map((preset) => (
            <button
              key={preset}
              onClick={() => setFormula(preset)}
              className="btn-quiet px-2 py-0.5 rounded text-[10.5px] mono border border-[var(--border)] text-[var(--muted)] hover:text-[var(--fg)]"
            >
              {preset}
            </button>
          ))}
          {onExport && (
            <button
              onClick={onExport}
              className="btn-quiet flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border border-[var(--border)] text-[var(--fg-2)] hover:text-[var(--fg)]"
            >
              <Download className="w-3 h-3" />
              <span>Export</span>
            </button>
          )}
        </div>
      </div>

      <div className="shell-inner p-3 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <label className="space-y-1 text-[11.5px]">
            <span className="text-[var(--muted)]">Chemical Formula</span>
            <input
              value={formula}
              onChange={(e) => setFormula(e.target.value)}
              spellCheck={false}
              placeholder="e.g. Fe2(SO4)3"
              className="w-full h-8 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] mono text-[12.5px] text-[var(--fg)] outline-none focus:border-[var(--accent)]"
            />
          </label>
          <label className="space-y-1 text-[11.5px]">
            <span className="text-[var(--muted)]">Sample Mass (g)</span>
            <input
              type="number"
              min={0}
              step="0.5"
              value={grams}
              onChange={(e) => setGrams(Number(e.target.value))}
              className="w-full h-8 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] mono text-[12.5px] text-[var(--fg)] outline-none focus:border-[var(--accent)]"
            />
          </label>
        </div>

        {res.ok ? (
          <>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2 rounded-[6px] border border-[var(--border-soft)] bg-[var(--bg)]">
                <div className="text-[10px] text-[var(--meta)]">Molar Mass</div>
                <div className="mono text-[13px] fw-510 text-[var(--accent)]">{res.molarMass.toFixed(3)} g/mol</div>
              </div>
              <div className="p-2 rounded-[6px] border border-[var(--border-soft)] bg-[var(--bg)]">
                <div className="text-[10px] text-[var(--meta)]">Moles (n)</div>
                <div className="mono text-[13px] fw-510 text-[var(--fg)]">{res.moles.toFixed(4)} mol</div>
              </div>
              <div className="p-2 rounded-[6px] border border-[var(--border-soft)] bg-[var(--bg)]">
                <div className="text-[10px] text-[var(--meta)]">Molecules</div>
                <div className="mono text-[13px] fw-510 text-[var(--fg)]">{res.molecules.toExponential(3)}</div>
              </div>
            </div>

            <div className="space-y-1.5">
              {res.breakdown.map((el) => (
                <div key={el.symbol} className="space-y-0.5 text-[11px] mono">
                  <div className="flex justify-between text-[var(--muted)]">
                    <span>
                      <strong className="text-[var(--fg)]">{el.symbol}</strong> × {el.count} ({el.massContribution.toFixed(2)} g/mol)
                    </span>
                    <span className="text-[var(--accent)]">{el.massPercent.toFixed(1)}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--bg)] overflow-hidden border border-[var(--border-soft)]">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${Math.min(100, el.massPercent)}%`, backgroundColor: 'var(--accent)' }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="text-[12px] text-red-400">{res.error}</div>
        )}
      </div>
    </div>
  );
};


export const RegressionArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [raw, setRaw] = useState(DEFAULT_LAB_DATA);
  const fit = useMemo(() => computeLinearRegression(raw), [raw]);

  const { plotPts, fitLine } = useMemo(() => {
    if (!fit.ok || fit.points.length < 2) return { plotPts: [], fitLine: null };
    const w = 320;
    const h = 172;
    const pad = 22;
    const xs = fit.points.map((p) => p.x);
    const ys = fit.points.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanX = Math.max(1e-6, maxX - minX);
    const spanY = Math.max(1e-6, maxY - minY);
    const sx = (x: number) => pad + ((x - minX) / spanX) * (w - pad * 2);
    const sy = (y: number) => h - pad - ((y - minY) / spanY) * (h - pad * 2);

    return {
      plotPts: fit.points.map((p) => ({ cx: sx(p.x), cy: sy(p.y), x: p.x, y: p.y })),
      fitLine: {
        x1: sx(minX),
        y1: sy(fit.slope * minX + fit.intercept),
        x2: sx(maxX),
        y2: sy(fit.slope * maxX + fit.intercept),
      },
    };
  }, [fit]);

  return (
    <div className="shell-outer my-5">
      <div className="flex items-center justify-between px-3 py-2 text-[12px]">
        <div className="flex items-center gap-2">
          <span className="fw-510 text-[var(--fg)]">Lab Data &amp; Linear Regression Fit</span>
          <span className="mono text-[10.5px] px-1.5 py-0.5 rounded border border-[var(--border)] text-[var(--muted)]">
            Interactive Artifact
          </span>
        </div>
        {onExport && (
          <button
            onClick={onExport}
            className="btn-quiet flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border border-[var(--border)] text-[var(--fg-2)] hover:text-[var(--fg)]"
          >
            <Download className="w-3 h-3" />
            <span>Export</span>
          </button>
        )}
      </div>

      <div className="shell-inner p-3 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
          <textarea
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            rows={7}
            spellCheck={false}
            placeholder="x, y (one pair per line)"
            className="w-full p-2.5 rounded-[7px] border border-[var(--border)] bg-[var(--bg)] mono text-[12px] leading-[1.55] text-[var(--fg)] outline-none focus:border-[var(--accent)] resize-y select-text"
          />
          <svg viewBox="0 0 320 172" className="w-full h-[172px] rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
            {fitLine && (
              <line
                x1={fitLine.x1}
                y1={fitLine.y1}
                x2={fitLine.x2}
                y2={fitLine.y2}
                stroke="var(--accent)"
                strokeWidth="2"
              />
            )}
            {plotPts.map((pt, idx) => (
              <circle key={idx} cx={pt.cx} cy={pt.cy} r="4" fill="var(--fg)" stroke="var(--accent)" strokeWidth="1.5" />
            ))}
          </svg>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-soft)] mono text-[11px]">
          {fit.ok ? (
            <>
              <span className="text-[var(--accent)] fw-510">
                y = {fit.slope.toFixed(4)}x {fit.intercept >= 0 ? '+' : '−'} {Math.abs(fit.intercept).toFixed(4)}
              </span>
              <span className="text-[var(--muted)]">
                R² = <strong className="text-[var(--fg)]">{fit.rSquared.toFixed(4)}</strong> · r = {fit.pearsonR.toFixed(4)} · RMSE = {fit.rmse.toFixed(4)}
              </span>
            </>
          ) : (
            <span className="text-red-400">{fit.error}</span>
          )}
        </div>
      </div>
    </div>
  );
};


export const ComplexArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [z1, setZ1] = useState({ re: 2, im: 1.5 });
  const [z2, setZ2] = useState({ re: -1, im: 2 });

  const res = useMemo(() => analyzeComplexPair(z1, z2), [z1, z2]);

  const { maxR, toSvg } = useMemo(() => {
    const vals = [z1, z2, res.sum, res.product];
    const maxMag = Math.max(3, ...vals.map((v) => Math.max(Math.abs(v.re), Math.abs(v.im)))) * 1.15;
    return {
      maxR: maxMag,
      toSvg: (re: number, im: number) => ({
        x: 110 + (re / maxMag) * 90,
        y: 92 - (im / maxMag) * 76,
      }),
    };
  }, [z1, z2, res]);

  const p1 = toSvg(z1.re, z1.im);
  const p2 = toSvg(z2.re, z2.im);
  const pSum = toSvg(res.sum.re, res.sum.im);
  const pProd = toSvg(res.product.re, res.product.im);

  return (
    <div className="shell-outer my-5">
      <div className="flex items-center justify-between px-3 py-2 text-[12px]">
        <div className="flex items-center gap-2">
          <span className="fw-510 text-[var(--fg)]">Complex Plane &amp; Phasor Lab</span>
          <span className="mono text-[10.5px] px-1.5 py-0.5 rounded border border-[var(--border)] text-[var(--muted)]">
            Interactive Artifact
          </span>
        </div>
        {onExport && (
          <button
            onClick={onExport}
            className="btn-quiet flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border border-[var(--border)] text-[var(--fg-2)] hover:text-[var(--fg)]"
          >
            <Download className="w-3 h-3" />
            <span>Export</span>
          </button>
        )}
      </div>

      <div className="shell-inner p-3 grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
        <div className="space-y-2.5 text-[11.5px] mono">
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-0.5">
              <span className="text-[10.5px] text-emerald-400">z₁ Re</span>
              <input type="number" step="0.5" value={z1.re} onChange={(e) => setZ1((p) => ({ ...p, re: Number(e.target.value) || 0 }))} className="w-full h-8 px-2 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] outline-none focus:border-[var(--accent)]" />
            </label>
            <label className="space-y-0.5">
              <span className="text-[10.5px] text-emerald-400">z₁ Im</span>
              <input type="number" step="0.5" value={z1.im} onChange={(e) => setZ1((p) => ({ ...p, im: Number(e.target.value) || 0 }))} className="w-full h-8 px-2 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] outline-none focus:border-[var(--accent)]" />
            </label>
            <label className="space-y-0.5">
              <span className="text-[10.5px] text-amber-400">z₂ Re</span>
              <input type="number" step="0.5" value={z2.re} onChange={(e) => setZ2((p) => ({ ...p, re: Number(e.target.value) || 0 }))} className="w-full h-8 px-2 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] outline-none focus:border-[var(--accent)]" />
            </label>
            <label className="space-y-0.5">
              <span className="text-[10.5px] text-amber-400">z₂ Im</span>
              <input type="number" step="0.5" value={z2.im} onChange={(e) => setZ2((p) => ({ ...p, im: Number(e.target.value) || 0 }))} className="w-full h-8 px-2 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] outline-none focus:border-[var(--accent)]" />
            </label>
          </div>
          <div className="space-y-1 text-[11px] text-[var(--muted)] pt-1 border-t border-[var(--border-soft)]">
            <div>z₁ = <span className="text-emerald-400">{res.z1Polar.r.toFixed(2)} ∠ {res.z1Polar.deg.toFixed(1)}°</span></div>
            <div>z₂ = <span className="text-amber-400">{res.z2Polar.r.toFixed(2)} ∠ {res.z2Polar.deg.toFixed(1)}°</span></div>
            <div>z₁ + z₂ = <span className="text-[var(--fg)]">{formatComplex(res.sum)}</span></div>
            <div>z₁ · z₂ = <span className="text-[var(--accent)]">{formatComplex(res.product)}</span></div>
            {res.quotient && <div>z₁ / z₂ = <span className="text-[var(--fg-2)]">{formatComplex(res.quotient)}</span></div>}
          </div>
        </div>

        <svg viewBox="0 0 220 184" className="w-full h-[184px] rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
          <line x1="12" y1="92" x2="208" y2="92" stroke="var(--border-soft)" />
          <line x1="110" y1="12" x2="110" y2="172" stroke="var(--border-soft)" />
          <text x="196" y="88" fill="var(--meta)" fontSize="9" fontFamily="ui-monospace, monospace">Re</text>
          <text x="114" y="22" fill="var(--meta)" fontSize="9" fontFamily="ui-monospace, monospace">Im (±{maxR.toFixed(0)})</text>
          <line x1="110" y1="92" x2={p1.x} y2={p1.y} stroke="#10b981" strokeWidth="2" />
          <circle cx={p1.x} cy={p1.y} r="3.5" fill="#10b981" />
          <line x1="110" y1="92" x2={p2.x} y2={p2.y} stroke="#f59e0b" strokeWidth="2" />
          <circle cx={p2.x} cy={p2.y} r="3.5" fill="#f59e0b" />
          <line x1="110" y1="92" x2={pSum.x} y2={pSum.y} stroke="var(--fg)" strokeWidth="1.5" strokeDasharray="3 3" />
          <circle cx={pSum.x} cy={pSum.y} r="3" fill="var(--fg)" />
          <line x1="110" y1="92" x2={pProd.x} y2={pProd.y} stroke="var(--accent)" strokeWidth="2" />
          <circle cx={pProd.x} cy={pProd.y} r="4" fill="var(--accent)" />
        </svg>
      </div>
    </div>
  );
};


const SURFACE_LABELS: Record<SurfacePresetId, { name: string; eq: string }> = {
  ripple: { name: 'Sinc Ripple', eq: 'z = sin(2.2r) / (0.9r + 0.5)' },
  saddle: { name: 'Saddle', eq: 'z = (x² − y²) / 6' },
  gaussian: { name: '2D Gaussian', eq: 'z = 1.6 · exp(−(x² + y²) / 3.5)' },
  wave: { name: 'Standing Wave', eq: 'z = 0.85 · sin(1.1x) cos(1.1y)' },
};

export const Surface3DArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [preset, setPreset] = useState<SurfacePresetId>('ripple');
  const [yaw, setYaw] = useState(38);
  const [pitch, setPitch] = useState(54);

  const quads = useMemo(
    () => buildProjectedSurfaceQuads(preset, yaw, pitch, 16, 520, 232),
    [preset, yaw, pitch]
  );

  return (
    <div className="shell-outer my-5">
      <div className="flex items-center justify-between px-3 py-2 text-[12px]">
        <div className="flex items-center gap-2">
          <span className="fw-510 text-[var(--fg)]">3D Multivariable Surface Plotter</span>
          <span className="mono text-[10.5px] px-1.5 py-0.5 rounded border border-[var(--border)] text-[var(--muted)]">
            Interactive 3D
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {(['ripple', 'saddle', 'gaussian', 'wave'] as SurfacePresetId[]).map((p) => (
            <button
              key={p}
              onClick={() => setPreset(p)}
              className={`btn-quiet px-2 py-0.5 rounded text-[10.5px] border ${
                preset === p
                  ? 'border-[var(--accent)] bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                  : 'border-[var(--border)] text-[var(--muted)] hover:text-[var(--fg)]'
              }`}
            >
              {SURFACE_LABELS[p].name}
            </button>
          ))}
          {onExport && (
            <button
              onClick={onExport}
              className="btn-quiet flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border border-[var(--border)] text-[var(--fg-2)] hover:text-[var(--fg)]"
            >
              <Download className="w-3 h-3" />
              <span>Export</span>
            </button>
          )}
        </div>
      </div>

      <div className="shell-inner p-3 space-y-3">
        <svg viewBox="0 0 520 232" className="w-full h-[232px] rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
          {quads.map((q, idx) => {
            const alpha = (0.14 + q.normZ * 0.56).toFixed(2);
            return (
              <polygon
                key={idx}
                points={q.points}
                fill="var(--accent)"
                fillOpacity={alpha}
                stroke="var(--border)"
                strokeWidth="0.65"
              />
            );
          })}
        </svg>

        <div className="grid grid-cols-2 gap-3 text-[11.5px]">
          <label className="space-y-1">
            <div className="flex justify-between text-[var(--muted)]">
              <span>Azimuth Rotation (Yaw)</span>
              <span className="mono text-[var(--fg)]">{yaw}°</span>
            </div>
            <input type="range" min={-180} max={180} step={2} value={yaw} onChange={(e) => setYaw(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between text-[var(--muted)]">
              <span>Elevation Tilt (Pitch)</span>
              <span className="mono text-[var(--fg)]">{pitch}°</span>
            </div>
            <input type="range" min={15} max={85} step={1} value={pitch} onChange={(e) => setPitch(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
          </label>
        </div>

        <div className="mono text-[11px] text-[var(--muted)] pt-2 border-t border-[var(--border-soft)]">
          {SURFACE_LABELS[preset].eq}
        </div>
      </div>
    </div>
  );
};

const VF_LABELS: Record<VectorFieldPresetId, { name: string; eq: string }> = {
  harmonic: { name: 'Harmonic', eq: 'ẋ = y,  ẏ = −x' },
  damped: { name: 'Damped', eq: 'ẋ = y,  ẏ = −x − 0.35y' },
  saddle: { name: 'Saddle', eq: 'ẋ = x,  ẏ = −y' },
  vanderpol: { name: 'Van der Pol', eq: 'ẋ = y,  ẏ = (1 − x²)y − x' },
};

export const VectorFieldArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [preset, setPreset] = useState<VectorFieldPresetId>('damped');
  const [x0, setX0] = useState(2.2);
  const [y0, setY0] = useState(0.8);

  const { arrows, trajPath, startSvg } = useMemo(() => {
    const w = 520;
    const h = 216;
    const range = 3.2;
    const sx = (x: number) => w / 2 + (x / range) * (w / 2 - 28);
    const sy = (y: number) => h / 2 - (y / range) * (h / 2 - 20);

    const vecs: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
    for (let gx = -3; gx <= 3; gx += 0.75) {
      for (let gy = -3; gy <= 3; gy += 0.75) {
        const { dx, dy } = evalVectorField(preset, gx, gy);
        const mag = Math.hypot(dx, dy);
        if (mag < 1e-4) continue;
        const len = 11;
        const x1 = sx(gx);
        const y1 = sy(gy);
        vecs.push({
          x1,
          y1,
          x2: x1 + (dx / mag) * len,
          y2: y1 - (dy / mag) * len,
        });
      }
    }

    const pts = integratePhaseTrajectory(preset, x0, y0, 0.05, 160);
    const path = pts.length > 1 ? `M ${pts.map((p) => `${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' L ')}` : '';
    return { arrows: vecs, trajPath: path, startSvg: { x: sx(x0), y: sy(y0) } };
  }, [preset, x0, y0]);

  return (
    <div className="shell-outer my-5">
      <div className="flex items-center justify-between px-3 py-2 text-[12px]">
        <div className="flex items-center gap-2">
          <span className="fw-510 text-[var(--fg)]">ODE Vector Field &amp; RK4 Phase Portrait</span>
          <span className="mono text-[10.5px] px-1.5 py-0.5 rounded border border-[var(--border)] text-[var(--muted)]">
            Interactive ODE
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {(['harmonic', 'damped', 'saddle', 'vanderpol'] as VectorFieldPresetId[]).map((p) => (
            <button
              key={p}
              onClick={() => setPreset(p)}
              className={`btn-quiet px-2 py-0.5 rounded text-[10.5px] border ${
                preset === p
                  ? 'border-[var(--accent)] bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                  : 'border-[var(--border)] text-[var(--muted)] hover:text-[var(--fg)]'
              }`}
            >
              {VF_LABELS[p].name}
            </button>
          ))}
          {onExport && (
            <button
              onClick={onExport}
              className="btn-quiet flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border border-[var(--border)] text-[var(--fg-2)] hover:text-[var(--fg)]"
            >
              <Download className="w-3 h-3" />
              <span>Export</span>
            </button>
          )}
        </div>
      </div>

      <div className="shell-inner p-3 space-y-3">
        <svg viewBox="0 0 520 216" className="w-full h-[216px] rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
          <line x1="28" y1="108" x2="492" y2="108" stroke="var(--border-soft)" />
          <line x1="260" y1="20" x2="260" y2="196" stroke="var(--border-soft)" />
          {arrows.map((a, idx) => (
            <line key={idx} x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2} stroke="var(--border)" strokeWidth="1.2" strokeLinecap="round" />
          ))}
          {trajPath && <path d={trajPath} fill="none" stroke="var(--accent)" strokeWidth="2.2" />}
          <circle cx={startSvg.x} cy={startSvg.y} r="4.5" fill="#10b981" />
        </svg>

        <div className="grid grid-cols-2 gap-3 text-[11.5px]">
          <label className="space-y-1">
            <div className="flex justify-between text-[var(--muted)]">
              <span>Initial x₀</span>
              <span className="mono text-[var(--fg)]">{x0.toFixed(1)}</span>
            </div>
            <input type="range" min={-2.8} max={2.8} step={0.2} value={x0} onChange={(e) => setX0(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between text-[var(--muted)]">
              <span>Initial y₀</span>
              <span className="mono text-[var(--fg)]">{y0.toFixed(1)}</span>
            </div>
            <input type="range" min={-2.8} max={2.8} step={0.2} value={y0} onChange={(e) => setY0(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
          </label>
        </div>

        <div className="mono text-[11px] text-[var(--muted)] pt-2 border-t border-[var(--border-soft)]">
          System: <strong className="text-[var(--fg)]">{VF_LABELS[preset].eq}</strong> · RK4 trajectory from ({x0.toFixed(1)}, {y0.toFixed(1)})
        </div>
      </div>
    </div>
  );
};

export const QuantumArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [potential, setPotential] = useState<QuantumPotential>('box');
  const [n1, setN1] = useState(2);
  const [superpose, setSuperpose] = useState(false);
  const [n2, setN2] = useState(3);
  const [phase, setPhase] = useState(0);
  const [lengthL, setLengthL] = useState(4);

  const state = useMemo(
    () => computeQuantumState(potential, n1, superpose ? n2 : null, lengthL, phase, 120),
    [potential, n1, superpose, n2, lengthL, phase]
  );

  const { psiPath, probPath, expXSvg } = useMemo(() => {
    const xMin = potential === 'box' ? 0 : -4.2;
    const xMax = potential === 'box' ? lengthL : 4.2;
    const maxAbsPsi = Math.max(0.5, ...state.samples.map((s) => Math.abs(s.psi)));
    const maxProb = Math.max(0.25, ...state.samples.map((s) => s.prob));
    const toX = (x: number) => 36 + ((x - xMin) / (xMax - xMin)) * 448;
    const toPsiY = (v: number) => 112 - (v / maxAbsPsi) * 62;
    const toProbY = (v: number) => 186 - (v / maxProb) * 120;

    const psiPts = state.samples.map((s, i) => `${i === 0 ? 'M' : 'L'} ${toX(s.x).toFixed(1)} ${toPsiY(s.psi).toFixed(1)}`).join(' ');
    const probPts =
      `M ${toX(xMin).toFixed(1)} 186 ` +
      state.samples.map((s) => `L ${toX(s.x).toFixed(1)} ${toProbY(s.prob).toFixed(1)}`).join(' ') +
      ` L ${toX(xMax).toFixed(1)} 186 Z`;

    return { psiPath: psiPts, probPath: probPts, expXSvg: toX(state.expectationX) };
  }, [state, potential, lengthL]);

  return (
    <div className="my-5 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden select-none">
      <div className="px-4 py-2.5 border-b border-[var(--border)] bg-[var(--rail)] flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="text-[11px] uppercase tracking-[0.07em] fw-510 text-[var(--fg)]">1D Quantum Wavefunction Lab</span>
          <div className="flex items-center gap-1">
            {(['box', 'harmonic'] as QuantumPotential[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPotential(p)}
                className={`px-2 py-0.5 rounded-[5px] text-[10.5px] cursor-pointer ${
                  potential === p ? 'bg-[var(--accent)] text-[var(--accent-on)]' : 'bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--fg)]'
                }`}
              >
                {p === 'box' ? 'Infinite Well' : 'Harmonic Osc.'}
              </button>
            ))}
          </div>
        </div>
        {onExport && (
          <button
            type="button"
            onClick={onExport}
            className="text-[11px] text-[var(--muted)] hover:text-[var(--fg)] flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3 h-3" /> Export
          </button>
        )}
      </div>

      <div className="p-4 space-y-3">
        <svg viewBox="0 0 520 204" className="w-full h-[196px] rounded-[8px] bg-[var(--bg)] border border-[var(--border-soft)]">
          <line x1="36" y1="186" x2="484" y2="186" stroke="var(--border)" />
          <line x1="36" y1="112" x2="484" y2="112" stroke="var(--border-soft)" strokeDasharray="3 3" />
          <path d={probPath} fill="var(--accent)" fillOpacity="0.18" stroke="none" />
          <path d={psiPath} fill="none" stroke="var(--accent)" strokeWidth="2.2" />
          <line x1={expXSvg} y1="24" x2={expXSvg} y2="186" stroke="#10b981" strokeWidth="1.5" strokeDasharray="4 3" />
          <text x={Math.min(435, expXSvg + 6)} y="36" fill="#10b981" fontSize="10" className="mono">
            ⟨x⟩ = {state.expectationX.toFixed(2)}
          </text>
          <text x="42" y="24" fill="var(--muted)" fontSize="10" className="mono">
            ψ(x) curve · |ψ(x)|² shaded
          </text>
        </svg>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11.5px]">
          <label className="space-y-1">
            <div className="flex justify-between text-[var(--muted)]">
              <span>Quantum n₁</span>
              <span className="mono text-[var(--fg)]">{n1}</span>
            </div>
            <input type="range" min={1} max={7} step={1} value={n1} onChange={(e) => setN1(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
          </label>
          {potential === 'box' && (
            <label className="space-y-1">
              <div className="flex justify-between text-[var(--muted)]">
                <span>Box width L</span>
                <span className="mono text-[var(--fg)]">{lengthL.toFixed(1)}</span>
              </div>
              <input type="range" min={1} max={8} step={0.5} value={lengthL} onChange={(e) => setLengthL(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
            </label>
          )}
          <label className="flex items-center gap-2 text-[var(--fg-2)] cursor-pointer">
            <input type="checkbox" checked={superpose} onChange={(e) => setSuperpose(e.target.checked)} className="accent-[var(--accent)]" />
            <span>Superpose n₂={n2}</span>
          </label>
          {superpose && (
            <label className="space-y-1">
              <div className="flex justify-between text-[var(--muted)]">
                <span>Phase φ (rad)</span>
                <span className="mono text-[var(--fg)]">{phase.toFixed(2)}</span>
              </div>
              <input type="range" min={0} max={6.28} step={0.1} value={phase} onChange={(e) => setPhase(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
            </label>
          )}
          {superpose && (
            <label className="space-y-1">
              <div className="flex justify-between text-[var(--muted)]">
                <span>State n₂</span>
                <span className="mono text-[var(--fg)]">{n2}</span>
              </div>
              <input type="range" min={1} max={7} step={1} value={n2} onChange={(e) => setN2(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
            </label>
          )}
        </div>

        <div className="mono text-[11px] text-[var(--muted)] pt-2 border-t border-[var(--border-soft)] flex flex-wrap gap-x-4 gap-y-1">
          <span>Energy: <strong className="text-[var(--fg)]">{potential === 'box' ? `${state.energyRatio} E₁` : `${state.energyRatio.toFixed(1)} ℏω`}</strong></span>
          <span>Nodes: <strong className="text-[var(--fg)]">{state.nodes}</strong></span>
          <span>⟨x⟩: <strong className="text-[var(--fg)]">{state.expectationX.toFixed(3)}</strong></span>
        </div>
      </div>
    </div>
  );
};

export const OpticsArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [kind, setKind] = useState<LensKind>('converging');
  const [fMag, setFMag] = useState(6);
  const [dO, setDO] = useState(11);
  const [hO, setHO] = useState(3);

  const res = useMemo(() => solveThinLens(kind, fMag, dO, hO), [kind, fMag, dO, hO]);

  const cx = 260;
  const cy = 110;
  const scaleX = 11;
  const scaleY = 14;
  const objX = cx - dO * scaleX;
  const objTopY = cy - hO * scaleY;
  const fRightX = cx + res.focalLength * scaleX;
  const fLeftX = cx - res.focalLength * scaleX;
  const imgX = res.imageDistance !== null ? Math.max(16, Math.min(504, cx + res.imageDistance * scaleX)) : null;
  const imgTopY = res.imageHeight !== null ? Math.max(14, Math.min(206, cy - res.imageHeight * scaleY)) : null;

  return (
    <div className="my-5 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden select-none">
      <div className="px-4 py-2.5 border-b border-[var(--border)] bg-[var(--rail)] flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="text-[11px] uppercase tracking-[0.07em] fw-510 text-[var(--fg)]">Thin Lens &amp; Ray Optics Bench</span>
          <div className="flex items-center gap-1">
            {(['converging', 'diverging'] as LensKind[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={`px-2 py-0.5 rounded-[5px] text-[10.5px] cursor-pointer capitalize ${
                  kind === k ? 'bg-[var(--accent)] text-[var(--accent-on)]' : 'bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--fg)]'
                }`}
              >
                {k}
              </button>
            ))}
          </div>
        </div>
        {onExport && (
          <button type="button" onClick={onExport} className="text-[11px] text-[var(--muted)] hover:text-[var(--fg)] flex items-center gap-1 cursor-pointer">
            <Download className="w-3 h-3" /> Export
          </button>
        )}
      </div>

      <div className="p-4 space-y-3">
        <svg viewBox="0 0 520 220" className="w-full h-[200px] rounded-[8px] bg-[var(--bg)] border border-[var(--border-soft)]">
          {/* Optical axis */}
          <line x1="12" y1={cy} x2="508" y2={cy} stroke="var(--border)" strokeDasharray="4 4" />
          {/* Lens */}
          <line x1={cx} y1="22" x2={cx} y2="198" stroke="#60a5fa" strokeWidth="3" />
          {/* Focal points */}
          <circle cx={fLeftX} cy={cy} r="3.5" fill="#f59e0b" />
          <circle cx={fRightX} cy={cy} r="3.5" fill="#f59e0b" />
          <text x={fLeftX - 5} y={cy + 15} fill="#f59e0b" fontSize="10" className="mono">F</text>
          <text x={fRightX - 5} y={cy + 15} fill="#f59e0b" fontSize="10" className="mono">F′</text>
          {/* Object arrow */}
          <line x1={objX} y1={cy} x2={objX} y2={objTopY} stroke="#10b981" strokeWidth="2.8" />
          <circle cx={objX} cy={objTopY} r="3.5" fill="#10b981" />
          {/* Principal rays */}
          <line x1={objX} y1={objTopY} x2={cx} y2={objTopY} stroke="#f59e0b" strokeWidth="1.4" />
          {imgX !== null && imgTopY !== null && (
            <>
              <line x1={cx} y1={objTopY} x2={imgX} y2={imgTopY} stroke="#f59e0b" strokeWidth="1.4" strokeDasharray={res.isReal ? undefined : '4 3'} />
              <line x1={objX} y1={objTopY} x2={imgX} y2={imgTopY} stroke="var(--accent)" strokeWidth="1.4" strokeDasharray={res.isReal ? undefined : '4 3'} />
              {/* Image arrow */}
              <line x1={imgX} y1={cy} x2={imgX} y2={imgTopY} stroke="#ec4899" strokeWidth="2.8" strokeDasharray={res.isReal ? undefined : '3 2'} />
              <circle cx={imgX} cy={imgTopY} r="3.5" fill="#ec4899" />
            </>
          )}
        </svg>

        <div className="grid grid-cols-3 gap-3 text-[11.5px]">
          <label className="space-y-1">
            <div className="flex justify-between text-[var(--muted)]">
              <span>Focal |f|</span>
              <span className="mono text-[var(--fg)]">{fMag.toFixed(1)} cm</span>
            </div>
            <input type="range" min={2} max={12} step={0.5} value={fMag} onChange={(e) => setFMag(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between text-[var(--muted)]">
              <span>Object dₒ</span>
              <span className="mono text-[var(--fg)]">{dO.toFixed(1)} cm</span>
            </div>
            <input type="range" min={1.5} max={20} step={0.5} value={dO} onChange={(e) => setDO(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between text-[var(--muted)]">
              <span>Height hₒ</span>
              <span className="mono text-[var(--fg)]">{hO.toFixed(1)} cm</span>
            </div>
            <input type="range" min={1} max={5} step={0.5} value={hO} onChange={(e) => setHO(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
          </label>
        </div>

        <div className="mono text-[11px] text-[var(--muted)] pt-2 border-t border-[var(--border-soft)] flex flex-wrap gap-x-4 gap-y-1">
          <span>dᵢ: <strong className="text-[var(--fg)]">{res.imageDistance !== null ? `${res.imageDistance.toFixed(2)} cm` : '∞'}</strong></span>
          <span>M: <strong className="text-[var(--fg)]">{res.magnification !== null ? `${res.magnification.toFixed(2)}×` : '∞'}</strong></span>
          <span className="text-[var(--fg)]">{res.summary}</span>
        </div>
      </div>
    </div>
  );
};

export const GraphAlgoArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [presetId, setPresetId] = useState<GraphPresetId>('diamond');
  const [algo, setAlgo] = useState<GraphAlgoKind>('dijkstra');
  const [stepIdx, setStepIdx] = useState(0);

  const preset = useMemo(
    () => GRAPH_ALGO_PRESETS.find((p) => p.id === presetId) ?? GRAPH_ALGO_PRESETS[0],
    [presetId]
  );

  const trace = useMemo(() => runGraphAlgorithm(preset, algo), [preset, algo]);
  const clampedIdx = Math.min(stepIdx, Math.max(0, trace.steps.length - 1));
  const curStep = trace.steps[clampedIdx];
  const isFinal = clampedIdx === trace.steps.length - 1;

  const nodeMap = useMemo(() => new Map(preset.nodes.map((n) => [n.id, n])), [preset]);
  const pathEdgeSet = useMemo(() => {
    const set = new Set<string>();
    for (let i = 0; i < trace.shortestPath.length - 1; i++) {
      const a = trace.shortestPath[i];
      const b = trace.shortestPath[i + 1];
      set.add(`${a}-${b}`);
      set.add(`${b}-${a}`);
    }
    return set;
  }, [trace.shortestPath]);

  return (
    <div className="my-5 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden select-none">
      <div className="px-4 py-2.5 border-b border-[var(--border)] bg-[var(--rail)] flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[11px] uppercase tracking-[0.07em] fw-510 text-[var(--fg)]">Graph Algorithm Visualizer</span>
          <div className="flex items-center gap-1">
            {(['bfs', 'dfs', 'dijkstra', 'astar'] as GraphAlgoKind[]).map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => {
                  setAlgo(a);
                  setStepIdx(0);
                }}
                className={`px-2 py-0.5 rounded-[5px] text-[10.5px] uppercase cursor-pointer ${
                  algo === a ? 'bg-[var(--accent)] text-[var(--accent-on)]' : 'bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--fg)]'
                }`}
              >
                {a === 'astar' ? 'A*' : a}
              </button>
            ))}
          </div>
          <select
            value={presetId}
            onChange={(e) => {
              setPresetId(e.target.value as GraphPresetId);
              setStepIdx(0);
            }}
            className="text-[11px] bg-[var(--surface)] border border-[var(--border)] rounded-[5px] px-1.5 py-0.5 text-[var(--fg)]"
          >
            {GRAPH_ALGO_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </div>
        {onExport && (
          <button type="button" onClick={onExport} className="text-[11px] text-[var(--muted)] hover:text-[var(--fg)] flex items-center gap-1 cursor-pointer">
            <Download className="w-3 h-3" /> Export
          </button>
        )}
      </div>

      <div className="p-4 space-y-3">
        <svg viewBox="0 0 465 215" className="w-full h-[196px] rounded-[8px] bg-[var(--bg)] border border-[var(--border-soft)]">
          {preset.edges.map((e, i) => {
            const a = nodeMap.get(e.from);
            const b = nodeMap.get(e.to);
            if (!a || !b) return null;
            const onPath = isFinal && pathEdgeSet.has(`${e.from}-${e.to}`);
            const mx = (a.x + b.x) / 2;
            const my = (a.y + b.y) / 2;
            return (
              <g key={i}>
                <line
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={onPath ? '#10b981' : 'var(--border)'}
                  strokeWidth={onPath ? 3 : 1.5}
                />
                <rect x={mx - 9} y={my - 8} width="18" height="15" rx="4" fill="var(--bg)" />
                <text x={mx} y={my + 3} textAnchor="middle" fontSize="10" fill="var(--muted)" className="mono">
                  {e.weight}
                </text>
              </g>
            );
          })}

          {preset.nodes.map((n) => {
            const isCurr = curStep?.current === n.id;
            const isVisited = curStep?.visited.includes(n.id);
            const isFrontier = curStep?.frontier.includes(n.id);
            const dist = curStep?.distances[n.id];
            const fill = isCurr
              ? 'var(--accent)'
              : isVisited
                ? '#10b981'
                : isFrontier
                  ? '#f59e0b'
                  : 'var(--surface-elevated)';
            return (
              <g key={n.id}>
                <circle cx={n.x} cy={n.y} r="17" fill={fill} stroke="var(--border)" strokeWidth="1.5" />
                <text
                  x={n.x}
                  y={n.y + 4}
                  textAnchor="middle"
                  fontSize="11.5"
                  fontWeight="600"
                  fill={isCurr || isVisited || isFrontier ? '#0b0b0c' : 'var(--fg)'}
                  className="mono"
                >
                  {n.id}
                </text>
                <text x={n.x} y={n.y + 29} textAnchor="middle" fontSize="9.5" fill="var(--muted)" className="mono">
                  {dist !== undefined && Number.isFinite(dist) ? `d=${dist}` : '∞'}
                </text>
              </g>
            );
          })}
        </svg>

        <div className="flex items-center gap-3 text-[11.5px]">
          <span className="text-[var(--muted)] shrink-0">Step {clampedIdx + 1}/{trace.steps.length}</span>
          <input
            type="range"
            min={0}
            max={Math.max(0, trace.steps.length - 1)}
            value={clampedIdx}
            onChange={(e) => setStepIdx(Number(e.target.value))}
            className="flex-1 accent-[var(--accent)]"
          />
          <button
            type="button"
            onClick={() => setStepIdx((s) => (s + 1) % trace.steps.length)}
            className="px-2.5 py-1 rounded-[6px] border border-[var(--border)] bg-[var(--rail)] text-[var(--fg)] hover:bg-[var(--surface-elevated)] cursor-pointer text-[11px]"
          >
            Next →
          </button>
        </div>

        <div className="mono text-[11px] text-[var(--muted)] pt-2 border-t border-[var(--border-soft)] flex flex-wrap justify-between gap-2">
          <span>{curStep?.note}</span>
          <span>
            Path: <strong className="text-[var(--fg)]">{trace.shortestPath.join(' → ') || '—'}</strong>
            {trace.totalCost !== null ? ` (cost ${trace.totalCost})` : ''}
          </span>
        </div>
      </div>
    </div>
  );
};

export const SolverArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [tab, setTab] = useState<'linear' | 'algebra'>('linear');
  const [size, setSize] = useState<2 | 3>(3);
  const [mat, setMat] = useState<number[][]>([
    [2, 1, -1, 8],
    [-3, -1, 2, -11],
    [-2, 1, 2, -3],
  ]);
  const [algInput, setAlgInput] = useState('2x^2 - 5x + 2 = 0');

  const activeA = useMemo(
    () => mat.slice(0, size).map((row) => row.slice(0, size)),
    [mat, size]
  );
  const activeB = useMemo(
    () => mat.slice(0, size).map((row) => row[size]),
    [mat, size]
  );
  const linRes = useMemo(() => solveLinearSystem(activeA, activeB), [activeA, activeB]);

  const algSolve = useMemo(() => solveAlgebraicEquation(algInput), [algInput]);
  const algDiff = useMemo(
    () => (!algInput.includes('=') ? symbolicDifferentiate(algInput) : null),
    [algInput]
  );

  const updateCell = (r: number, c: number, val: number) => {
    setMat((prev) =>
      prev.map((row, ri) => (ri === r ? row.map((v, ci) => (ci === c ? val : v)) : row))
    );
  };

  return (
    <div className="my-5 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden select-none">
      <div className="px-4 py-2.5 border-b border-[var(--border)] bg-[var(--rail)] flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="text-[11px] uppercase tracking-[0.07em] fw-510 text-[var(--fg)]">
            Step-by-Step STEM Solver
          </span>
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'linear', label: 'Linear Ax = b' },
                { id: 'algebra', label: 'Algebra / d/dx' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-2 py-0.5 rounded-[5px] text-[10.5px] cursor-pointer ${
                  tab === t.id
                    ? 'bg-[var(--accent)] text-[var(--accent-on)]'
                    : 'bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--fg)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          {tab === 'linear' && (
            <div className="flex items-center gap-1">
              {([2, 3] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setSize(n)}
                  className={`px-1.5 py-0.5 rounded-[4px] mono text-[10px] cursor-pointer ${
                    size === n
                      ? 'bg-[var(--surface-elevated)] text-[var(--fg)] border border-[var(--border)]'
                      : 'text-[var(--muted)]'
                  }`}
                >
                  {n}×{n}
                </button>
              ))}
            </div>
          )}
        </div>
        {onExport && (
          <button
            type="button"
            onClick={onExport}
            className="text-[11px] text-[var(--muted)] hover:text-[var(--fg)] flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3 h-3" /> Export
          </button>
        )}
      </div>

      <div className="p-4 space-y-3 text-[12px]">
        {tab === 'linear' ? (
          <>
            <div className="overflow-x-auto">
              <div className="inline-grid gap-1.5" style={{ gridTemplateColumns: `repeat(${size + 1}, minmax(56px, 68px))` }}>
                {Array.from({ length: size }, (_, c) => (
                  <div key={`h-${c}`} className="text-center mono text-[10px] text-[var(--meta)]">
                    x{c + 1}
                  </div>
                ))}
                <div className="text-center mono text-[10px] text-[var(--accent)]">b</div>
                {Array.from({ length: size }, (_, r) =>
                  Array.from({ length: size + 1 }, (_, c) => (
                    <input
                      key={`${r}-${c}`}
                      type="number"
                      step="any"
                      value={mat[r][c]}
                      onChange={(e) => updateCell(r, c, Number(e.target.value) || 0)}
                      className={`h-7 px-2 rounded-[5px] border bg-[var(--bg)] mono text-[11.5px] text-center outline-none focus:border-[var(--accent)] ${
                        c === size
                          ? 'border-[var(--accent)]/40 text-[var(--accent)]'
                          : 'border-[var(--border)] text-[var(--fg)]'
                      }`}
                    />
                  ))
                )}
              </div>
            </div>

            <div className="p-2.5 rounded-[8px] border border-[var(--border-soft)] bg-[var(--bg)] space-y-1.5">
              {linRes.status === 'unique' && linRes.solution ? (
                <div className="mono text-[12px] text-[var(--fg)] fw-510">
                  Solution:{' '}
                  {linRes.solution.map((v, i) => `x${i + 1} = ${Number(v.toFixed(4))}`).join(', ')}
                  <span className="ml-2 text-[10.5px] text-[var(--meta)]">
                    (‖Ax − b‖₂ = {(linRes.residualNorm ?? 0).toExponential(1)})
                  </span>
                </div>
              ) : (
                <div className="mono text-[12px] text-amber-400">
                  Singular matrix (no unique solution — det A = 0)
                </div>
              )}
              <div className="space-y-0.5 max-h-36 overflow-y-auto pt-1 border-t border-[var(--border-soft)]">
                {linRes.steps.map((s, idx) => (
                  <div key={idx} className="mono text-[10.5px] text-[var(--muted)]">
                    {idx + 1}. {s.description}
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-2.5">
            <input
              type="text"
              value={algInput}
              onChange={(e) => setAlgInput(e.target.value)}
              placeholder="e.g. 2x^2 - 5x + 2 = 0  or  3x^3 - 2x^2 + 5x"
              className="w-full h-8 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] mono text-[12px] text-[var(--fg)] outline-none focus:border-[var(--accent)]"
            />
            <div className="p-2.5 rounded-[8px] border border-[var(--border-soft)] bg-[var(--bg)] space-y-1">
              {algSolve ? (
                <>
                  <div className="mono text-[12px] text-[var(--accent)] fw-510">{algSolve.summary}</div>
                  {algSolve.steps.map((s, idx) => (
                    <div key={idx} className="text-[11.5px] text-[var(--fg-2)]">
                      {idx + 1}. {s.replace(/\$/g, '')}
                    </div>
                  ))}
                </>
              ) : algDiff ? (
                <>
                  <div className="mono text-[12px] text-[var(--accent)] fw-510">
                    d/dx = {algDiff.derivative}
                  </div>
                  {algDiff.steps.map((s, idx) => (
                    <div key={idx} className="text-[11.5px] text-[var(--fg-2)]">
                      {idx + 1}. {s.replace(/\$/g, '')}
                    </div>
                  ))}
                </>
              ) : (
                <div className="text-[11.5px] text-[var(--muted)]">
                  Enter a linear/quadratic equation (with `=`) or a polynomial/trig/exp function to differentiate.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const UnitsArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [eq, setEq] = useState('E = m * c^2');
  const res = useMemo(() => checkDimensionalConsistency(eq), [eq]);

  return (
    <div className="my-5 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden select-none">
      <div className="px-4 py-2.5 border-b border-[var(--border)] bg-[var(--rail)] flex items-center justify-between gap-2 flex-wrap">
        <span className="text-[11px] uppercase tracking-[0.07em] fw-510 text-[var(--fg)]">
          SI Dimensional Analysis Checker
        </span>
        <div className="flex items-center gap-1 flex-wrap">
          {['E = m * c^2', 'v = sqrt(2 * g * h)', 'P = F / A', 'F = m * v^2 / r'].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setEq(preset)}
              className="px-2 py-0.5 rounded-[5px] bg-[var(--surface)] border border-[var(--border-soft)] mono text-[10px] text-[var(--muted)] hover:text-[var(--fg)] cursor-pointer"
            >
              {preset}
            </button>
          ))}
          {onExport && (
            <button type="button" onClick={onExport} className="text-[11px] text-[var(--muted)] hover:text-[var(--fg)] flex items-center gap-1 ml-1 cursor-pointer">
              <Download className="w-3 h-3" /> Export
            </button>
          )}
        </div>
      </div>

      <div className="p-4 space-y-3 text-[12px]">
        <input
          type="text"
          value={eq}
          onChange={(e) => setEq(e.target.value)}
          placeholder="e.g. E = m * c^2 or v = sqrt(2 * g * h)"
          className="w-full h-8 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] mono text-[12px] text-[var(--fg)] outline-none focus:border-[var(--accent)]"
        />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div className="p-2.5 rounded-[7px] border border-[var(--border-soft)] bg-[var(--bg)]">
            <div className="text-[10px] uppercase text-[var(--meta)]">LHS ({res.lhs || '—'})</div>
            <div className="mono text-[12.5px] text-[var(--fg)] mt-0.5">{res.lhsDim}</div>
          </div>
          <div className="p-2.5 rounded-[7px] border border-[var(--border-soft)] bg-[var(--bg)]">
            <div className="text-[10px] uppercase text-[var(--meta)]">RHS ({res.rhs || '—'})</div>
            <div className="mono text-[12.5px] text-[var(--fg)] mt-0.5">{res.rhsDim}</div>
          </div>
          <div className="p-2.5 rounded-[7px] border border-[var(--border-soft)] bg-[var(--bg)]">
            <div className="text-[10px] uppercase text-[var(--meta)]">Verdict</div>
            <div className={`mono text-[12.5px] fw-510 mt-0.5 ${res.error ? 'text-amber-400' : res.consistent ? 'text-emerald-400' : 'text-rose-400'}`}>
              {res.error ? 'Syntax / Symbol' : res.consistent ? '✓ Consistent' : '✗ Mismatch'}
            </div>
          </div>
        </div>
        {res.error && <div className="mono text-[11px] text-amber-400">{res.error}</div>}
      </div>
    </div>
  );
};

export const TruthTableArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [expr, setExpr] = useState('(A -> B) <-> (!A || B)');
  const res = useMemo(() => generateTruthTable(expr), [expr]);

  return (
    <div className="my-5 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden select-none">
      <div className="px-4 py-2.5 border-b border-[var(--border)] bg-[var(--rail)] flex items-center justify-between gap-2 flex-wrap">
        <span className="text-[11px] uppercase tracking-[0.07em] fw-510 text-[var(--fg)]">
          Boolean Logic &amp; Truth Table Lab
        </span>
        <div className="flex items-center gap-1 flex-wrap">
          {['(A -> B) <-> (!A || B)', '(A && B) || !C', 'A ^ B', 'A && !A'].map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setExpr(p)}
              className="px-2 py-0.5 rounded-[5px] bg-[var(--surface)] border border-[var(--border-soft)] mono text-[10px] text-[var(--muted)] hover:text-[var(--fg)] cursor-pointer"
            >
              {p}
            </button>
          ))}
          {onExport && (
            <button type="button" onClick={onExport} className="text-[11px] text-[var(--muted)] hover:text-[var(--fg)] flex items-center gap-1 ml-1 cursor-pointer">
              <Download className="w-3 h-3" /> Export
            </button>
          )}
        </div>
      </div>

      <div className="p-4 space-y-3 text-[12px]">
        <input
          type="text"
          value={expr}
          onChange={(e) => setExpr(e.target.value)}
          placeholder="Operators: !, &&, ||, ^, ->, <-> (up to 5 vars)"
          className="w-full h-8 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] mono text-[12px] text-[var(--fg)] outline-none focus:border-[var(--accent)]"
        />

        {res.error ? (
          <div className="mono text-[11px] text-amber-400">{res.error}</div>
        ) : (
          <>
            <div className="max-h-52 overflow-y-auto rounded-[8px] border border-[var(--border-soft)] bg-[var(--bg)]">
              <table className="w-full border-collapse mono text-[11.5px]">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--rail)] text-[var(--muted)]">
                    {res.variables.map((v) => (
                      <th key={v} className="py-1.5 px-2.5 text-center">{v}</th>
                    ))}
                    <th className="py-1.5 px-2.5 text-center text-[var(--accent)]">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-soft)]">
                  {res.rows.map((row, idx) => (
                    <tr key={idx}>
                      {row.inputs.map((b, bi) => (
                        <td key={bi} className="py-1 px-2.5 text-center text-[var(--fg-2)]">
                          {b ? 'T' : 'F'}
                        </td>
                      ))}
                      <td className={`py-1 px-2.5 text-center fw-510 ${row.output ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {row.output ? 'T' : 'F'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mono text-[11px] text-[var(--muted)] flex flex-wrap justify-between gap-2 pt-1 border-t border-[var(--border-soft)]">
              <span>Type: <strong className="text-[var(--fg)]">{res.classification}</strong></span>
              <span className="truncate max-w-[360px]">DNF: <strong className="text-[var(--fg)]">{res.dnf}</strong></span>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export const StatsArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [rawData, setRawData] = useState('9.78, 9.81, 9.85, 9.76, 9.83, 9.80, 9.84, 9.79, 9.82, 9.77');
  const [nullMean, setNullMean] = useState(9.81);

  const values = useMemo(() => parseNumericDataset(rawData), [rawData]);
  const stats = useMemo(() => computeDescriptiveStats(values, nullMean), [values, nullMean]);
  const maxBin = Math.max(1, ...(stats?.bins.map((b) => b.count) ?? [1]));

  return (
    <div className="my-5 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden select-none">
      <div className="px-4 py-2.5 border-b border-[var(--border)] bg-[var(--rail)] flex items-center justify-between gap-2 flex-wrap">
        <span className="text-[11px] uppercase tracking-[0.07em] fw-510 text-[var(--fg)]">
          Lab Statistics &amp; t-Test Analyzer
        </span>
        {onExport && (
          <button type="button" onClick={onExport} className="text-[11px] text-[var(--muted)] hover:text-[var(--fg)] flex items-center gap-1 cursor-pointer">
            <Download className="w-3 h-3" /> Export
          </button>
        )}
      </div>

      <div className="p-4 space-y-3 text-[12px]">
        <div className="flex items-center gap-2 flex-wrap">
          <input
            type="text"
            value={rawData}
            onChange={(e) => setRawData(e.target.value)}
            placeholder="Paste lab measurements separated by commas or spaces…"
            className="flex-1 min-w-[200px] h-8 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] mono text-[11.5px] text-[var(--fg)] outline-none focus:border-[var(--accent)]"
          />
          <label className="flex items-center gap-1.5 text-[11px] text-[var(--muted)]">
            <span>H₀ μ₀ =</span>
            <input
              type="number"
              step="any"
              value={nullMean}
              onChange={(e) => setNullMean(Number(e.target.value) || 0)}
              className="w-16 h-8 px-2 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] mono text-[11.5px] text-[var(--fg)] outline-none"
            />
          </label>
        </div>

        {stats ? (
          <>
            <svg viewBox="0 0 460 110" className="w-full h-[104px] rounded-[8px] bg-[var(--bg)] border border-[var(--border-soft)]">
              {stats.bins.map((b, i) => {
                const bw = 54;
                const x = 36 + i * 66;
                const h = (b.count / maxBin) * 68;
                const y = 84 - h;
                return (
                  <g key={i}>
                    <rect x={x} y={y} width={bw} height={Math.max(2, h)} rx="4" fill="var(--accent)" fillOpacity="0.72" />
                    <text x={x + bw / 2} y="99" textAnchor="middle" fontSize="9.5" fill="var(--muted)" className="mono">
                      {b.label}
                    </text>
                    <text x={x + bw / 2} y={Math.max(12, y - 4)} textAnchor="middle" fontSize="9.5" fill="var(--fg)" className="mono">
                      {b.count}
                    </text>
                  </g>
                );
              })}
            </svg>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mono text-[11px]">
              <div className="p-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
                <div className="text-[9.5px] text-[var(--meta)]">MEAN ± 95% CI</div>
                <div className="text-[var(--fg)] fw-510">{stats.mean.toFixed(4)} ± {stats.ci95Half.toFixed(4)}</div>
              </div>
              <div className="p-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
                <div className="text-[9.5px] text-[var(--meta)]">SAMPLE STD (s)</div>
                <div className="text-[var(--fg)] fw-510">{stats.stdSample.toFixed(4)}</div>
              </div>
              <div className="p-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
                <div className="text-[9.5px] text-[var(--meta)]">MEDIAN / IQR</div>
                <div className="text-[var(--fg)] fw-510">{stats.median.toFixed(3)} / {stats.iqr.toFixed(3)}</div>
              </div>
              <div className="p-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
                <div className="text-[9.5px] text-[var(--meta)]">t-STAT (n={stats.count})</div>
                <div className="text-[var(--accent)] fw-510">{stats.tStat !== null ? stats.tStat.toFixed(3) : '—'}</div>
              </div>
            </div>
          </>
        ) : (
          <div className="text-[11.5px] text-[var(--muted)]">Enter at least one numeric measurement.</div>
        )}
      </div>
    </div>
  );
};

export const OdeArtifact: React.FC<ArtifactProps> = ({ onExport, initialExpr }) => {
  const [expr, setExpr] = useState(initialExpr || ODE_PRESETS[0].expr);
  const [x0, setX0] = useState(ODE_PRESETS[0].x0);
  const [y0, setY0] = useState(ODE_PRESETS[0].y0);
  const bounds = useMemo(() => ({ xMin: -4, xMax: 4, yMin: -4, yMax: 4 }), []);

  const W = 480;
  const H = 220;
  const pad = 26;
  const toSvgX = (x: number) => pad + ((x - bounds.xMin) / (bounds.xMax - bounds.xMin)) * (W - pad * 2);
  const toSvgY = (y: number) => H - pad - ((y - bounds.yMin) / (bounds.yMax - bounds.yMin)) * (H - pad * 2);

  const { valid, segments, curvePath, slopeAtIc } = useMemo(() => {
    const fn = compileOdeFn(expr);
    if (!fn) {
      return { valid: false, segments: [], curvePath: '', slopeAtIc: null as number | null };
    }
    const mapX = (x: number) => pad + ((x - bounds.xMin) / (bounds.xMax - bounds.xMin)) * (W - pad * 2);
    const mapY = (y: number) => H - pad - ((y - bounds.yMin) / (bounds.yMax - bounds.yMin)) * (H - pad * 2);
    const segs = computeSlopeField(fn, bounds, 17, 11);
    const pts = integrateRk4Bidirectional(fn, x0, y0, bounds, 0.05, 220);
    const path = pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${mapX(p.x).toFixed(1)},${mapY(p.y).toFixed(1)}`)
      .join(' ');
    const s0 = fn(x0, y0);
    return {
      valid: true,
      segments: segs,
      curvePath: path,
      slopeAtIc: Number.isFinite(s0) ? s0 : null,
    };
  }, [expr, x0, y0, bounds]);

  const handleCanvasClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const py = ((e.clientY - rect.top) / rect.height) * H;
    const nx = bounds.xMin + ((px - pad) / (W - pad * 2)) * (bounds.xMax - bounds.xMin);
    const ny = bounds.yMin + ((H - pad - py) / (H - pad * 2)) * (bounds.yMax - bounds.yMin);
    setX0(Math.max(bounds.xMin, Math.min(bounds.xMax, Number(nx.toFixed(2)))));
    setY0(Math.max(bounds.yMin, Math.min(bounds.yMax, Number(ny.toFixed(2)))));
  };

  return (
    <div className="shell-outer">
      <div className="shell-inner p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] uppercase tracking-[0.06em] fw-510 text-[var(--fg)]">
              ODE Slope Field &amp; RK4 Lab
            </span>
            <div className="flex items-center gap-1 flex-wrap">
              {ODE_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setExpr(p.expr);
                    setX0(p.x0);
                    setY0(p.y0);
                  }}
                  className={`px-2 py-0.5 rounded-[5px] text-[10.5px] cursor-pointer transition-colors ${
                    expr === p.expr
                      ? 'bg-[var(--accent)] text-[var(--accent-on)]'
                      : 'bg-[var(--bg)] border border-[var(--border-soft)] text-[var(--muted)] hover:text-[var(--fg)]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          {onExport && (
            <button
              type="button"
              onClick={onExport}
              className="btn-quiet text-[11px] text-[var(--muted)] hover:text-[var(--fg)] flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3" /> Export
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="mono text-[12px] text-[var(--muted)]">dy/dx =</span>
          <input
            type="text"
            value={expr}
            onChange={(e) => setExpr(e.target.value)}
            placeholder="e.g. y * (1 - y / 3)"
            className="flex-1 min-w-[180px] h-7 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[12.5px] mono text-[var(--fg)] outline-none focus:border-[var(--accent)]"
          />
          <span className="mono text-[11px] text-[var(--meta)]">
            IC ({x0.toFixed(1)}, {y0.toFixed(1)})
            {slopeAtIc !== null ? ` · slope ${slopeAtIc.toFixed(2)}` : ''}
          </span>
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          onClick={handleCanvasClick}
          className="w-full h-[210px] rounded-[8px] bg-[var(--bg)] border border-[var(--border-soft)] cursor-crosshair select-none"
        >
          {/* Axes */}
          <line x1={pad} y1={toSvgY(0)} x2={W - pad} y2={toSvgY(0)} stroke="var(--border)" strokeWidth="1" />
          <line x1={toSvgX(0)} y1={pad} x2={toSvgX(0)} y2={H - pad} stroke="var(--border)" strokeWidth="1" />
          {/* Tangent slope field segments */}
          {segments.map((seg, idx) => {
            const cx = toSvgX(seg.x);
            const cy = toSvgY(seg.y);
            const halfLen = 7.5;
            const scaleX = (W - pad * 2) / (bounds.xMax - bounds.xMin);
            const scaleY = (H - pad * 2) / (bounds.yMax - bounds.yMin);
            const vx = seg.dx * scaleX;
            const vy = -seg.dy * scaleY;
            const vn = Math.hypot(vx, vy) || 1;
            const ux = (vx / vn) * halfLen;
            const uy = (vy / vn) * halfLen;
            return (
              <line
                key={idx}
                x1={cx - ux}
                y1={cy - uy}
                x2={cx + ux}
                y2={cy + uy}
                stroke="var(--muted)"
                strokeOpacity="0.55"
                strokeWidth="1.25"
                strokeLinecap="round"
              />
            );
          })}
          {/* RK4 solution trajectory */}
          {curvePath && (
            <path
              d={curvePath}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {/* Initial condition handle */}
          <circle
            cx={toSvgX(x0)}
            cy={toSvgY(y0)}
            r="5"
            fill="var(--accent)"
            stroke="var(--bg)"
            strokeWidth="2"
          />
          <text x={W - pad - 2} y={toSvgY(0) - 5} textAnchor="end" fontSize="9.5" fill="var(--meta)" className="mono">
            x
          </text>
          <text x={toSvgX(0) + 6} y={pad + 8} fontSize="9.5" fill="var(--meta)" className="mono">
            y
          </text>
        </svg>

        <div className="flex items-center justify-between text-[11px] text-[var(--meta)]">
          <span>
            {valid
              ? 'Click anywhere on the slope field to set a new initial condition (x₀, y₀).'
              : 'Enter a valid expression in x and y (e.g. x - y, cos(x) - 0.5*y).'}
          </span>
          <span className="mono">RK4 h = 0.05</span>
        </div>
      </div>
    </div>
  );
};

export const ThermoArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [gasId, setGasId] = useState<VanDerWaalsGas['id']>('co2');
  const [tempHotK, setTempHotK] = useState(320);
  const [tempColdK, setTempColdK] = useState(250);
  const [moles, setMoles] = useState(1.0);

  const analysis = useMemo(
    () => computeThermoAnalysis({ gasId, tempHotK, tempColdK, moles }),
    [gasId, tempHotK, tempColdK, moles]
  );

  const W = 480;
  const H = 190;
  const pad = 28;
  const vMin = analysis.points[0]?.v ?? 0.1;
  const vMax = analysis.points[analysis.points.length - 1]?.v ?? 1.6;
  const pMax = Math.max(10, analysis.maxPressure);

  const mapX = (v: number) => pad + ((v - vMin) / Math.max(0.001, vMax - vMin)) * (W - pad * 2);
  const mapY = (p: number) => H - pad - (Math.min(p, pMax) / pMax) * (H - pad * 2);

  const idealPath = analysis.points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'}${mapX(pt.v).toFixed(1)},${mapY(pt.pIdeal).toFixed(1)}`)
    .join(' ');
  const vdwPath = analysis.points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'}${mapX(pt.v).toFixed(1)},${mapY(pt.pVdw).toFixed(1)}`)
    .join(' ');

  return (
    <div className="shell-outer">
      <div className="shell-inner p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] uppercase tracking-[0.06em] fw-510 text-[var(--fg)]">
              Thermodynamics P–V Isotherm &amp; Carnot Lab
            </span>
            <div className="flex items-center gap-1">
              {VDW_GASES.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGasId(g.id)}
                  className={`px-2 py-0.5 rounded-[5px] text-[10.5px] mono cursor-pointer ${
                    gasId === g.id
                      ? 'bg-[var(--accent)] text-[var(--accent-on)]'
                      : 'bg-[var(--bg)] border border-[var(--border-soft)] text-[var(--muted)] hover:text-[var(--fg)]'
                  }`}
                >
                  {g.formula}
                </button>
              ))}
            </div>
          </div>
          {onExport && (
            <button
              type="button"
              onClick={onExport}
              className="btn-quiet text-[11px] text-[var(--muted)] hover:text-[var(--fg)] flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3" /> Export
            </button>
          )}
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[184px] rounded-[8px] bg-[var(--bg)] border border-[var(--border-soft)]">
          <line x1={pad} y1={H - pad} x2={W - pad} y2={H - pad} stroke="var(--border)" strokeWidth="1" />
          <line x1={pad} y1={pad} x2={pad} y2={H - pad} stroke="var(--border)" strokeWidth="1" />
          <path d={idealPath} fill="none" stroke="var(--muted)" strokeDasharray="4 4" strokeWidth="1.6" />
          <path d={vdwPath} fill="none" stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round" />
          <text x={W - pad} y={H - 8} textAnchor="end" fontSize="9.5" fill="var(--meta)" className="mono">
            Volume V ({vMin.toFixed(2)}–{vMax.toFixed(2)} L)
          </text>
          <text x={pad + 6} y={pad + 8} fontSize="9.5" fill="var(--meta)" className="mono">
            P (0–{pMax.toFixed(0)} atm)
          </text>
        </svg>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
          <label className="space-y-1">
            <div className="flex justify-between mono text-[var(--muted)]">
              <span>Hot Reservoir Tₕ</span>
              <span className="text-[var(--fg)]">{tempHotK} K</span>
            </div>
            <input
              type="range"
              min={150}
              max={800}
              step={5}
              value={tempHotK}
              onChange={(e) => setTempHotK(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between mono text-[var(--muted)]">
              <span>Cold Sink Tᶜ</span>
              <span className="text-[var(--fg)]">{tempColdK} K</span>
            </div>
            <input
              type="range"
              min={50}
              max={Math.max(60, tempHotK - 10)}
              step={5}
              value={Math.min(tempColdK, tempHotK - 10)}
              onChange={(e) => setTempColdK(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between mono text-[var(--muted)]">
              <span>Moles n</span>
              <span className="text-[var(--fg)]">{moles.toFixed(1)} mol</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={3.0}
              step={0.1}
              value={moles}
              onChange={(e) => setMoles(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-2 mono text-[11px]">
          <div className="p-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
            <div className="text-[9.5px] text-[var(--meta)]">CARNOT η = 1 − Tᶜ/Tₕ</div>
            <div className="text-[var(--accent)] fw-510">{(analysis.carnotEfficiency * 100).toFixed(1)}%</div>
          </div>
          <div className="p-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
            <div className="text-[9.5px] text-[var(--meta)]">ISOTHERMAL WORK W</div>
            <div className="text-[var(--fg)] fw-510">{(analysis.isothermalWorkJ / 1000).toFixed(2)} kJ</div>
          </div>
          <div className="p-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
            <div className="text-[9.5px] text-[var(--meta)]">REGIME (T_c = {analysis.gas.tc} K)</div>
            <div className="text-[var(--fg)] fw-510">{analysis.subcritical ? 'Subcritical' : 'Supercritical'}</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const BodeArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [kind, setKind] = useState<BodeFilterKind>('lowpass2');
  const [cutoffHz, setCutoffHz] = useState(100);
  const [damping, setDamping] = useState(0.35);

  const bode = useMemo(
    () => computeBodeResponse({ kind, cutoffHz, damping }),
    [kind, cutoffHz, damping]
  );

  const W = 480;
  const H = 128;
  const pad = 26;
  const logMin = bode.points[0]?.logFreq ?? 0;
  const logMax = bode.points[bode.points.length - 1]?.logFreq ?? 4;
  const mapX = (lf: number) => pad + ((lf - logMin) / Math.max(0.01, logMax - logMin)) * (W - pad * 2);
  const mapMagY = (db: number) => {
    const clamped = Math.max(-60, Math.min(20, db));
    return H - pad - ((clamped + 60) / 80) * (H - pad * 2);
  };
  const mapPhaseY = (deg: number) => {
    const clamped = Math.max(-180, Math.min(90, deg));
    return H - pad - ((clamped + 180) / 270) * (H - pad * 2);
  };

  const magPath = bode.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${mapX(p.logFreq).toFixed(1)},${mapMagY(p.magDb).toFixed(1)}`)
    .join(' ');
  const phasePath = bode.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${mapX(p.logFreq).toFixed(1)},${mapPhaseY(p.phaseDeg).toFixed(1)}`)
    .join(' ');

  return (
    <div className="shell-outer">
      <div className="shell-inner p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] uppercase tracking-[0.06em] fw-510 text-[var(--fg)]">
              Signals &amp; Control Bode Plot Lab
            </span>
            <div className="flex items-center gap-1 flex-wrap">
              {(
                [
                  ['lowpass1', '1st LP'],
                  ['highpass1', '1st HP'],
                  ['lowpass2', '2nd RLC LP'],
                  ['bandpass2', '2nd Bandpass'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setKind(id)}
                  className={`px-2 py-0.5 rounded-[5px] text-[10.5px] cursor-pointer ${
                    kind === id
                      ? 'bg-[var(--accent)] text-[var(--accent-on)]'
                      : 'bg-[var(--bg)] border border-[var(--border-soft)] text-[var(--muted)] hover:text-[var(--fg)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {onExport && (
            <button
              type="button"
              onClick={onExport}
              className="btn-quiet text-[11px] text-[var(--muted)] hover:text-[var(--fg)] flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3" /> Export
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[126px] rounded-[8px] bg-[var(--bg)] border border-[var(--border-soft)]">
            <line x1={pad} y1={mapMagY(0)} x2={W - pad} y2={mapMagY(0)} stroke="var(--border)" strokeDasharray="3 3" strokeWidth="1" />
            <line x1={mapX(Math.log10(cutoffHz))} y1={pad} x2={mapX(Math.log10(cutoffHz))} y2={H - pad} stroke="var(--border-soft)" strokeWidth="1" />
            <path d={magPath} fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" />
            <text x={pad + 4} y={pad + 8} fontSize="9.5" fill="var(--meta)" className="mono">
              Magnitude |H(jω)| (dB)
            </text>
            <text x={W - pad} y={H - 7} textAnchor="end" fontSize="9.5" fill="var(--meta)" className="mono">
              f_c = {cutoffHz} Hz
            </text>
          </svg>

          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[126px] rounded-[8px] bg-[var(--bg)] border border-[var(--border-soft)]">
            <line x1={pad} y1={mapPhaseY(0)} x2={W - pad} y2={mapPhaseY(0)} stroke="var(--border)" strokeDasharray="3 3" strokeWidth="1" />
            <line x1={mapX(Math.log10(cutoffHz))} y1={pad} x2={mapX(Math.log10(cutoffHz))} y2={H - pad} stroke="var(--border-soft)" strokeWidth="1" />
            <path d={phasePath} fill="none" stroke="#10b981" strokeWidth="2.2" strokeLinecap="round" />
            <text x={pad + 4} y={pad + 8} fontSize="9.5" fill="var(--meta)" className="mono">
              Phase ∠H(jω) (deg)
            </text>
            <text x={W - pad} y={H - 7} textAnchor="end" fontSize="9.5" fill="var(--meta)" className="mono">
              Q = {bode.qFactor.toFixed(2)} · Peak {bode.resonantPeakDb.toFixed(1)} dB
            </text>
          </svg>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
          <label className="space-y-1">
            <div className="flex justify-between mono text-[var(--muted)]">
              <span>Cutoff / Natural Freq f_c</span>
              <span className="text-[var(--fg)]">{cutoffHz} Hz</span>
            </div>
            <input
              type="range"
              min={10}
              max={1000}
              step={10}
              value={cutoffHz}
              onChange={(e) => setCutoffHz(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between mono text-[var(--muted)]">
              <span>Damping Ratio ζ</span>
              <span className="text-[var(--fg)]">{damping.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1.5}
              step={0.05}
              value={damping}
              onChange={(e) => setDamping(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </label>
        </div>
      </div>
    </div>
  );
};

export const BioArtifact: React.FC<ArtifactProps> = ({ onExport, initialExpr }) => {
  const [seq, setSeq] = useState(initialExpr || DEFAULT_DNA_SEQUENCE);
  const analysis = useMemo(() => analyzeDnaSequence(seq), [seq]);

  return (
    <div className="shell-outer">
      <div className="shell-inner p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-[11px] uppercase tracking-[0.06em] fw-510 text-[var(--fg)]">
              Molecular Biology DNA → mRNA → Protein Lab
            </span>
          </div>
          {onExport && (
            <button
              type="button"
              onClick={onExport}
              className="btn-quiet text-[11px] text-[var(--muted)] hover:text-[var(--fg)] flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3" /> Export
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="mono text-[11px] text-[var(--meta)] shrink-0">5&apos;→3&apos; DNA</span>
          <input
            type="text"
            value={seq}
            onChange={(e) => setSeq(e.target.value)}
            placeholder="Enter DNA/RNA sequence (e.g. ATGGCCATTGTA...)"
            className="flex-1 h-7 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[12px] mono uppercase text-[var(--fg)] outline-none focus:border-[var(--accent)]"
          />
        </div>

        {analysis ? (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mono text-[11px]">
              <div className="p-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
                <div className="text-[9.5px] text-[var(--meta)]">LENGTH</div>
                <div className="text-[var(--fg)] fw-510">{analysis.lengthBp} bp ({analysis.codons.length} aa)</div>
              </div>
              <div className="p-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
                <div className="text-[9.5px] text-[var(--meta)]">GC CONTENT</div>
                <div className="text-[var(--accent)] fw-510">{analysis.gcPercent.toFixed(1)}%</div>
              </div>
              <div className="p-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
                <div className="text-[9.5px] text-[var(--meta)]">MELTING Tₘ</div>
                <div className="text-[var(--fg)] fw-510">{analysis.meltingTempC.toFixed(1)} °C</div>
              </div>
              <div className="p-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
                <div className="text-[9.5px] text-[var(--meta)]">A / T / C / G</div>
                <div className="text-[var(--fg)] fw-510">
                  {analysis.counts.A}/{analysis.counts.T}/{analysis.counts.C}/{analysis.counts.G}
                </div>
              </div>
            </div>

            <div className="space-y-1.5 text-[11.5px] mono bg-[var(--bg)] border border-[var(--border-soft)] rounded-[8px] p-2.5 overflow-x-auto">
              <div>
                <span className="text-[var(--meta)] mr-2">3&apos;→5&apos; RevComp:</span>
                <span className="text-[var(--fg-2)] break-all">{analysis.reverseComplement}</span>
              </div>
              <div>
                <span className="text-[var(--meta)] mr-2">5&apos;→3&apos; mRNA:   </span>
                <span className="text-[var(--fg)] break-all">{analysis.mrna}</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {analysis.codons.map((c, idx) => (
                <div
                  key={`${c.codon}-${idx}`}
                  className={`px-2 py-1 rounded-[6px] border text-center mono text-[10.5px] ${
                    c.isStart
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : c.isStop
                        ? 'border-red-500/40 bg-red-500/15 text-red-300'
                        : 'border-[var(--border-soft)] bg-[var(--bg)] text-[var(--fg-2)]'
                  }`}
                >
                  <div className="text-[9.5px] opacity-75">{c.codon}</div>
                  <div className="fw-510">{c.aa3}</div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="text-[11.5px] text-[var(--muted)]">Enter at least 3 valid nucleotides (A, T, C, G, U).</div>
        )}
      </div>
    </div>
  );
};

export const PidArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [kp, setKp] = useState(2.4);
  const [ki, setKi] = useState(1.2);
  const [kd, setKd] = useState(0.5);

  const sim = useMemo(() => simulatePidStepResponse({ kp, ki, kd }), [kp, ki, kd]);
  const W = 480;
  const H = 180;
  const pad = 26;
  const maxY = Math.max(1.4, ...sim.samples.map((s) => s.y));
  const mapX = (t: number) => pad + (t / 8) * (W - pad * 2);
  const mapY = (y: number) => H - pad - (Math.max(0, Math.min(y, maxY)) / maxY) * (H - pad * 2);
  const path = sim.samples
    .map((s, i) => `${i === 0 ? 'M' : 'L'}${mapX(s.t).toFixed(1)},${mapY(s.y).toFixed(1)}`)
    .join(' ');

  return (
    <div className="shell-outer">
      <div className="shell-inner p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] uppercase tracking-[0.06em] fw-510 text-[var(--fg)]">
            PID Control Step-Response Tuner
          </span>
          {onExport && (
            <button
              type="button"
              onClick={onExport}
              className="btn-quiet text-[11px] text-[var(--muted)] hover:text-[var(--fg)] flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3" /> Export
            </button>
          )}
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[174px] rounded-[8px] bg-[var(--bg)] border border-[var(--border-soft)]">
          <line x1={pad} y1={mapY(1)} x2={W - pad} y2={mapY(1)} stroke="var(--muted)" strokeDasharray="4 4" strokeWidth="1.1" />
          <line x1={pad} y1={H - pad} x2={W - pad} y2={H - pad} stroke="var(--border)" strokeWidth="1" />
          <path d={path} fill="none" stroke="var(--accent)" strokeWidth="2.3" strokeLinecap="round" />
          <text x={W - pad} y={mapY(1) - 5} textAnchor="end" fontSize="9.5" fill="var(--meta)" className="mono">
            Setpoint r(t) = 1.0
          </text>
          <text x={W - pad} y={H - 7} textAnchor="end" fontSize="9.5" fill="var(--meta)" className="mono">
            t (0–8 s)
          </text>
        </svg>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
          {(
            [
              ['Kp (Proportional)', kp, setKp, 0, 8, 0.1],
              ['Ki (Integral)', ki, setKi, 0, 6, 0.1],
              ['Kd (Derivative)', kd, setKd, 0, 3, 0.05],
            ] as const
          ).map(([label, val, setter, min, max, step]) => (
            <label key={label} className="space-y-1">
              <div className="flex justify-between mono text-[var(--muted)]">
                <span>{label}</span>
                <span className="text-[var(--fg)]">{val.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={val}
                onChange={(e) => setter(Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </label>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mono text-[11px]">
          <div className="p-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
            <div className="text-[9.5px] text-[var(--meta)]">OVERSHOOT</div>
            <div className="text-[var(--accent)] fw-510">{sim.overshootPct.toFixed(1)}%</div>
          </div>
          <div className="p-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
            <div className="text-[9.5px] text-[var(--meta)]">RISE TIME</div>
            <div className="text-[var(--fg)] fw-510">{sim.riseTimeSec !== null ? `${sim.riseTimeSec.toFixed(2)}s` : '—'}</div>
          </div>
          <div className="p-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
            <div className="text-[9.5px] text-[var(--meta)]">SETTLING (2%)</div>
            <div className="text-[var(--fg)] fw-510">{sim.settlingTimeSec !== null ? `${sim.settlingTimeSec.toFixed(2)}s` : '> 8s'}</div>
          </div>
          <div className="p-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
            <div className="text-[9.5px] text-[var(--meta)]">SS ERROR</div>
            <div className="text-[var(--fg)] fw-510">{sim.steadyStateError.toFixed(4)}</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const TitrationArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [acidId, setAcidId] = useState<AcidPreset['id']>('acetic');
  const [acidConcM, setAcidConcM] = useState(0.1);
  const [baseConcM, setBaseConcM] = useState(0.1);

  const curve = useMemo(
    () => computeTitrationCurve({ acidId, acidConcM, acidVolMl: 25, baseConcM }),
    [acidId, acidConcM, baseConcM]
  );

  const W = 480;
  const H = 184;
  const pad = 26;
  const maxV = curve.points[curve.points.length - 1]?.volMl ?? 50;
  const mapX = (v: number) => pad + (v / Math.max(1, maxV)) * (W - pad * 2);
  const mapY = (ph: number) => H - pad - (ph / 14) * (H - pad * 2);
  const path = curve.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${mapX(p.volMl).toFixed(1)},${mapY(p.pH).toFixed(1)}`)
    .join(' ');

  return (
    <div className="shell-outer">
      <div className="shell-inner p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] uppercase tracking-[0.06em] fw-510 text-[var(--fg)]">
              Acid–Base Titration &amp; Buffer pH Lab
            </span>
            <div className="flex items-center gap-1">
              {ACID_PRESETS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setAcidId(a.id)}
                  className={`px-2 py-0.5 rounded-[5px] text-[10.5px] mono cursor-pointer ${
                    acidId === a.id
                      ? 'bg-[var(--accent)] text-[var(--accent-on)]'
                      : 'bg-[var(--bg)] border border-[var(--border-soft)] text-[var(--muted)] hover:text-[var(--fg)]'
                  }`}
                >
                  {a.formula}
                </button>
              ))}
            </div>
          </div>
          {onExport && (
            <button
              type="button"
              onClick={onExport}
              className="btn-quiet text-[11px] text-[var(--muted)] hover:text-[var(--fg)] flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3" /> Export
            </button>
          )}
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[176px] rounded-[8px] bg-[var(--bg)] border border-[var(--border-soft)]">
          <line x1={pad} y1={mapY(7)} x2={W - pad} y2={mapY(7)} stroke="var(--border)" strokeDasharray="3 3" strokeWidth="1" />
          <line x1={mapX(curve.equivalenceVolMl)} y1={pad} x2={mapX(curve.equivalenceVolMl)} y2={H - pad} stroke="var(--border-soft)" strokeDasharray="3 3" strokeWidth="1" />
          <path d={path} fill="none" stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx={mapX(curve.equivalenceVolMl)} cy={mapY(curve.equivalencePh)} r="4.5" fill="var(--accent)" stroke="var(--bg)" strokeWidth="1.5" />
          <text x={W - pad} y={H - 7} textAnchor="end" fontSize="9.5" fill="var(--meta)" className="mono">
            NaOH Added (0–{maxV.toFixed(0)} mL)
          </text>
          <text x={pad + 5} y={pad + 8} fontSize="9.5" fill="var(--meta)" className="mono">
            pH (0–14)
          </text>
        </svg>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
          <label className="space-y-1">
            <div className="flex justify-between mono text-[var(--muted)]">
              <span>Acid Molarity (25 mL)</span>
              <span className="text-[var(--fg)]">{acidConcM.toFixed(2)} M</span>
            </div>
            <input type="range" min={0.05} max={0.3} step={0.01} value={acidConcM} onChange={(e) => setAcidConcM(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between mono text-[var(--muted)]">
              <span>NaOH Titrant Molarity</span>
              <span className="text-[var(--fg)]">{baseConcM.toFixed(2)} M</span>
            </div>
            <input type="range" min={0.05} max={0.3} step={0.01} value={baseConcM} onChange={(e) => setBaseConcM(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-2 mono text-[11px]">
          <div className="p-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
            <div className="text-[9.5px] text-[var(--meta)]">INITIAL pH</div>
            <div className="text-[var(--fg)] fw-510">{curve.initialPh.toFixed(2)}</div>
          </div>
          <div className="p-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
            <div className="text-[9.5px] text-[var(--meta)]">HALF-EQUIV (pH = pKₐ)</div>
            <div className="text-[var(--fg)] fw-510">{curve.halfEquivPh.toFixed(2)}</div>
          </div>
          <div className="p-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
            <div className="text-[9.5px] text-[var(--meta)]">EQUIVALENCE ({curve.equivalenceVolMl.toFixed(1)} mL)</div>
            <div className="text-[var(--accent)] fw-510">pH {curve.equivalencePh.toFixed(2)}</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const BayesArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [priorPct, setPriorPct] = useState(2.0);
  const [sensPct, setSensPct] = useState(95.0);
  const [specPct, setSpecPct] = useState(92.0);

  const b = useMemo(
    () =>
      computeBayesAnalysis({
        prior: priorPct / 100,
        sensitivity: sensPct / 100,
        specificity: specPct / 100,
      }),
    [priorPct, sensPct, specPct]
  );

  return (
    <div className="shell-outer">
      <div className="shell-inner p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] uppercase tracking-[0.06em] fw-510 text-[var(--fg)]">
            Bayesian Updating &amp; Confusion Matrix Lab
          </span>
          {onExport && (
            <button
              type="button"
              onClick={onExport}
              className="btn-quiet text-[11px] text-[var(--muted)] hover:text-[var(--fg)] flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3" /> Export
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
          {(
            [
              ['Prior P(D)', priorPct, setPriorPct, 0.5, 50, 0.5],
              ['Sensitivity P(+|D)', sensPct, setSensPct, 50, 99.5, 0.5],
              ['Specificity P(−|¬D)', specPct, setSpecPct, 50, 99.5, 0.5],
            ] as const
          ).map(([label, val, setter, min, max, step]) => (
            <label key={label} className="space-y-1">
              <div className="flex justify-between mono text-[var(--muted)]">
                <span>{label}</span>
                <span className="text-[var(--fg)]">{val.toFixed(1)}%</span>
              </div>
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={val}
                onChange={(e) => setter(Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </label>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mono text-[11px]">
          <div className="p-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
            <div className="text-[9.5px] text-[var(--meta)]">POSTERIOR P(D|+)</div>
            <div className="text-[var(--accent)] fw-510">{(b.posteriorPositive * 100).toFixed(2)}%</div>
          </div>
          <div className="p-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
            <div className="text-[9.5px] text-[var(--meta)]">NPV P(¬D|−)</div>
            <div className="text-[var(--fg)] fw-510">{(b.npv * 100).toFixed(2)}%</div>
          </div>
          <div className="p-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
            <div className="text-[9.5px] text-[var(--meta)]">LR+ / LR−</div>
            <div className="text-[var(--fg)] fw-510">{b.lrPositive.toFixed(1)} / {b.lrNegative.toFixed(3)}</div>
          </div>
          <div className="p-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
            <div className="text-[9.5px] text-[var(--meta)]">F1 SCORE</div>
            <div className="text-[var(--fg)] fw-510">{b.f1Score.toFixed(3)}</div>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5 mono text-[10.5px] text-center">
          <div className="p-1.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-300">TP: {b.per10k.tp}</div>
          <div className="p-1.5 rounded bg-amber-500/10 border border-amber-500/25 text-amber-300">FP: {b.per10k.fp}</div>
          <div className="p-1.5 rounded bg-red-500/10 border border-red-500/25 text-red-300">FN: {b.per10k.fn}</div>
          <div className="p-1.5 rounded bg-[var(--bg)] border border-[var(--border-soft)] text-[var(--muted)]">TN: {b.per10k.tn}</div>
        </div>
      </div>
    </div>
  );
};

export const AutomataArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [presetId, setPresetId] = useState(DFA_PRESETS[0].id);
  const [inputStr, setInputStr] = useState('100101');
  const dfa = useMemo(() => DFA_PRESETS.find((d) => d.id === presetId) || DFA_PRESETS[0], [presetId]);
  const res = useMemo(() => runDfa(dfa, inputStr.trim()), [dfa, inputStr]);

  return (
    <div className="shell-outer">
      <div className="shell-inner p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] uppercase tracking-[0.06em] fw-510 text-[var(--fg)]">
              DFA Automaton Simulator
            </span>
            <div className="flex items-center gap-1 flex-wrap">
              {DFA_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPresetId(p.id)}
                  className={`px-2 py-0.5 rounded-[5px] text-[10.5px] cursor-pointer ${
                    presetId === p.id
                      ? 'bg-[var(--accent)] text-[var(--accent-on)]'
                      : 'bg-[var(--bg)] border border-[var(--border-soft)] text-[var(--muted)] hover:text-[var(--fg)]'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>
          {onExport && (
            <button type="button" onClick={onExport} className="btn-quiet text-[11px] text-[var(--muted)] hover:text-[var(--fg)] flex items-center gap-1 cursor-pointer">
              <Download className="w-3 h-3" /> Export
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="mono text-[11px] text-[var(--meta)]">Input w ∈ {'{0,1}*'}</span>
          <input
            type="text"
            value={inputStr}
            onChange={(e) => setInputStr(e.target.value)}
            className="flex-1 h-7 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[12.5px] mono text-[var(--fg)] outline-none focus:border-[var(--accent)]"
          />
          <span
            className={`px-2.5 py-1 rounded-[5px] mono text-[11px] fw-510 ${
              res.accepted
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                : 'bg-red-500/15 text-red-300 border border-red-500/30'
            }`}
          >
            {res.accepted ? 'ACCEPTED' : 'REJECTED'} ({res.finalState})
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap mono text-[11px] bg-[var(--bg)] border border-[var(--border-soft)] rounded-[8px] p-2.5">
          {res.trace.map((st, idx) => (
            <React.Fragment key={st.step}>
              {idx > 0 && <span className="text-[var(--meta)]">—({st.symbol})→</span>}
              <span
                className={`px-2 py-0.5 rounded border ${
                  idx === res.trace.length - 1
                    ? res.accepted
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-red-500/40 bg-red-500/15 text-red-300'
                    : 'border-[var(--border-soft)] bg-[var(--surface)] text-[var(--fg-2)]'
                }`}
              >
                {st.state}
              </span>
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
};

export const MohrArtifact: React.FC<ArtifactProps> = ({ onExport }) => {
  const [sx, setSx] = useState(80);
  const [sy, setSy] = useState(-20);
  const [txy, setTxy] = useState(40);
  const m = useMemo(() => computeMohrsCircle(sx, sy, txy), [sx, sy, txy]);

  const W = 420;
  const H = 180;
  const maxAbs = Math.max(100, Math.abs(m.sigma1), Math.abs(m.sigma2), m.radius) * 1.25;
  const cx = W / 2 + (m.center / maxAbs) * (W * 0.36);
  const cy = H / 2;
  const rPx = (m.radius / maxAbs) * (W * 0.36);

  return (
    <div className="shell-outer">
      <div className="shell-inner p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] uppercase tracking-[0.06em] fw-510 text-[var(--fg)]">
            Mohr&apos;s Circle &amp; Principal Stress Lab
          </span>
          {onExport && (
            <button type="button" onClick={onExport} className="btn-quiet text-[11px] text-[var(--muted)] hover:text-[var(--fg)] flex items-center gap-1 cursor-pointer">
              <Download className="w-3 h-3" /> Export
            </button>
          )}
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[172px] rounded-[8px] bg-[var(--bg)] border border-[var(--border-soft)]">
          <line x1="20" y1={cy} x2={W - 20} y2={cy} stroke="var(--border)" strokeWidth="1" />
          <line x1={W / 2} y1="14" x2={W / 2} y2={H - 14} stroke="var(--border)" strokeWidth="1" />
          <circle cx={cx} cy={cy} r={Math.max(4, rPx)} fill="var(--accent)" fillOpacity="0.1" stroke="var(--accent)" strokeWidth="2.2" />
          <circle cx={cx + rPx} cy={cy} r="4" fill="var(--accent)" />
          <circle cx={cx - rPx} cy={cy} r="4" fill="var(--accent)" />
          <text x={W - 22} y={cy - 6} textAnchor="end" fontSize="9.5" fill="var(--meta)" className="mono">σ (MPa)</text>
          <text x={W / 2 + 6} y="24" fontSize="9.5" fill="var(--meta)" className="mono">τ (MPa)</text>
        </svg>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
          {(
            [
              ['σₓ (MPa)', sx, setSx],
              ['σᵧ (MPa)', sy, setSy],
              ['τₓᵧ (MPa)', txy, setTxy],
            ] as const
          ).map(([label, val, setter]) => (
            <label key={label} className="space-y-1">
              <div className="flex justify-between mono text-[var(--muted)]">
                <span>{label}</span>
                <span className="text-[var(--fg)]">{val}</span>
              </div>
              <input type="range" min={-120} max={120} step={5} value={val} onChange={(e) => setter(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
            </label>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mono text-[11px]">
          <div className="p-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
            <div className="text-[9.5px] text-[var(--meta)]">σ₁ / σ₂</div>
            <div className="text-[var(--accent)] fw-510">{m.sigma1.toFixed(1)} / {m.sigma2.toFixed(1)}</div>
          </div>
          <div className="p-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
            <div className="text-[9.5px] text-[var(--meta)]">τ_max</div>
            <div className="text-[var(--fg)] fw-510">{m.maxShear.toFixed(1)} MPa</div>
          </div>
          <div className="p-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
            <div className="text-[9.5px] text-[var(--meta)]">VON MISES</div>
            <div className="text-[var(--fg)] fw-510">{m.vonMises.toFixed(1)} MPa</div>
          </div>
          <div className="p-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
            <div className="text-[9.5px] text-[var(--meta)]">ANGLE θₚ</div>
            <div className="text-[var(--fg)] fw-510">{m.principalAngleDeg.toFixed(1)}°</div>
          </div>
        </div>
      </div>
    </div>
  );
};
