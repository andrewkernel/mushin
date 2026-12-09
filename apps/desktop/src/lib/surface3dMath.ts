export type SurfacePresetId = 'ripple' | 'saddle' | 'gaussian' | 'wave';

export interface ProjectedQuad {
  points: string;
  depth: number;
  normZ: number; // 0..1 height color scale
}

export function evalSurfacePreset(preset: SurfacePresetId, x: number, y: number): number {
  if (preset === 'ripple') {
    const r = Math.hypot(x, y);
    return r < 1e-4 ? 1 : Math.sin(r * 2.2) / (r * 0.9 + 0.5);
  }
  if (preset === 'saddle') {
    return (x * x - y * y) / 6;
  }
  if (preset === 'gaussian') {
    return 1.6 * Math.exp(-(x * x + y * y) / 3.5);
  }
  return 0.85 * Math.sin(x * 1.1) * Math.cos(y * 1.1);
}

/**
 * Projects a 3D surface z = f(x, y) onto 2D SVG quads sorted back-to-front (painter's algorithm).
 */
export function buildProjectedSurfaceQuads(
  preset: SurfacePresetId,
  yawDeg: number,
  pitchDeg: number,
  gridN = 16,
  width = 520,
  height = 240
): ProjectedQuad[] {
  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (pitchDeg * Math.PI) / 180;
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  const range = 3.0;
  const verts: Array<Array<{ sx: number; sy: number; depth: number; z: number }>> = [];
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i <= gridN; i++) {
    const row: Array<{ sx: number; sy: number; depth: number; z: number }> = [];
    const x = -range + (i / gridN) * (2 * range);
    for (let j = 0; j <= gridN; j++) {
      const y = -range + (j / gridN) * (2 * range);
      const z = evalSurfacePreset(preset, x, y);
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;

      // Rotate around Z (yaw), then tilt around X (pitch)
      const xr = x * cosY - y * sinY;
      const yr = x * sinY + y * cosY;
      const zp = z * cosP - yr * sinP;
      const depth = z * sinP + yr * cosP;

      const scale = 42;
      const sx = width / 2 + xr * scale;
      const sy = height / 2 + 12 - zp * scale * 0.95;
      row.push({ sx, sy, depth, z });
    }
    verts.push(row);
  }

  const spanZ = Math.max(1e-6, maxZ - minZ);
  const quads: ProjectedQuad[] = [];

  for (let i = 0; i < gridN; i++) {
    for (let j = 0; j < gridN; j++) {
      const p00 = verts[i][j];
      const p10 = verts[i + 1][j];
      const p11 = verts[i + 1][j + 1];
      const p01 = verts[i][j + 1];
      const depth = (p00.depth + p10.depth + p11.depth + p01.depth) / 4;
      const avgZ = (p00.z + p10.z + p11.z + p01.z) / 4;
      quads.push({
        points: `${p00.sx.toFixed(1)},${p00.sy.toFixed(1)} ${p10.sx.toFixed(1)},${p10.sy.toFixed(1)} ${p11.sx.toFixed(1)},${p11.sy.toFixed(1)} ${p01.sx.toFixed(1)},${p01.sy.toFixed(1)}`,
        depth,
        normZ: (avgZ - minZ) / spanZ,
      });
    }
  }

  // Painter's algorithm: draw farthest quads first
  return quads.sort((a, b) => a.depth - b.depth);
}

export type VectorFieldPresetId = 'harmonic' | 'damped' | 'saddle' | 'vanderpol';

export function evalVectorField(
  preset: VectorFieldPresetId,
  x: number,
  y: number
): { dx: number; dy: number } {
  if (preset === 'harmonic') return { dx: y, dy: -x };
  if (preset === 'damped') return { dx: y, dy: -x - 0.35 * y };
  if (preset === 'saddle') return { dx: x, dy: -y };
  // Van der Pol oscillator (mu = 1.0)
  return { dx: y, dy: (1 - x * x) * y - x };
}

/**
 * 4th-order Runge-Kutta (RK4) trajectory integrator for 2D autonomous ODE systems.
 */
export function integratePhaseTrajectory(
  preset: VectorFieldPresetId,
  x0: number,
  y0: number,
  dt = 0.05,
  steps = 140
): Array<{ x: number; y: number }> {
  const pts: Array<{ x: number; y: number }> = [{ x: x0, y: y0 }];
  let x = x0;
  let y = y0;

  for (let i = 0; i < steps; i++) {
    const k1 = evalVectorField(preset, x, y);
    const k2 = evalVectorField(preset, x + 0.5 * dt * k1.dx, y + 0.5 * dt * k1.dy);
    const k3 = evalVectorField(preset, x + 0.5 * dt * k2.dx, y + 0.5 * dt * k2.dy);
    const k4 = evalVectorField(preset, x + dt * k3.dx, y + dt * k3.dy);
    x += (dt / 6) * (k1.dx + 2 * k2.dx + 2 * k3.dx + k4.dx);
    y += (dt / 6) * (k1.dy + 2 * k2.dy + 2 * k3.dy + k4.dy);
    if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 8 || Math.abs(y) > 8) break;
    pts.push({ x, y });
  }
  return pts;
}
