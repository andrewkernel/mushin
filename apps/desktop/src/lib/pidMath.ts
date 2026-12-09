/**
 * SPEC-049 · Pure, zero-eval PID Control System Step-Response Simulator.
 * Simulates a 2nd-order plant y'' + 2*zeta*wn*y' + wn^2*y = wn^2*u(t)
 * under closed-loop PID feedback u(t) = Kp*e + Ki*∫e dt + Kd*de/dt.
 */

export interface PidSample {
  t: number;
  y: number;
  u: number;
}

export interface PidAnalysis {
  samples: PidSample[];
  overshootPct: number;
  riseTimeSec: number | null;
  settlingTimeSec: number | null;
  steadyStateError: number;
}

export function simulatePidStepResponse(params: {
  kp: number;
  ki: number;
  kd: number;
  setpoint?: number;
  durationSec?: number;
  dt?: number;
}): PidAnalysis {
  const setpoint = params.setpoint ?? 1.0;
  const duration = params.durationSec ?? 8.0;
  const dt = params.dt ?? 0.02;
  const steps = Math.floor(duration / dt);

  // Nominal 2nd-order plant: wn = 2.0 rad/s, damping = 0.5
  const wn = 2.0;
  const plantDamp = 0.5;

  let y = 0;
  let dy = 0;
  let integral = 0;
  let prevErr = setpoint - y;
  let peak = 0;

  const samples: PidSample[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i * dt;
    const err = setpoint - y;
    integral = Math.max(-20, Math.min(20, integral + err * dt));
    const deriv = i === 0 ? 0 : (err - prevErr) / dt;
    const u = Math.max(-25, Math.min(25, params.kp * err + params.ki * integral + params.kd * deriv));

    samples.push({ t, y, u });
    if (y > peak) peak = y;

    // Semi-implicit Euler step for plant dynamics
    const ddy = wn * wn * (u - y) - 2 * plantDamp * wn * dy;
    dy += ddy * dt;
    y += dy * dt;
    prevErr = err;
  }

  const overshootPct = setpoint > 0 ? Math.max(0, ((peak - setpoint) / setpoint) * 100) : 0;
  const t10 = samples.find((s) => s.y >= 0.1 * setpoint)?.t ?? null;
  const t90 = samples.find((s) => s.y >= 0.9 * setpoint)?.t ?? null;
  const riseTimeSec = t10 !== null && t90 !== null ? Math.max(0, t90 - t10) : null;

  let settlingTimeSec: number | null = null;
  for (let i = samples.length - 1; i >= 0; i--) {
    if (Math.abs(samples[i].y - setpoint) > 0.02 * Math.abs(setpoint)) {
      settlingTimeSec = i < samples.length - 1 ? samples[i + 1].t : null;
      break;
    }
  }
  const steadyStateError = Math.abs(setpoint - (samples[samples.length - 1]?.y ?? 0));

  return {
    samples,
    overshootPct,
    riseTimeSec,
    settlingTimeSec,
    steadyStateError,
  };
}
