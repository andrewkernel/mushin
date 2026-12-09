/**
 * Computer Architecture & Machine Learning Engines:
 * - SPEC-048 · 5-Stage RISC-V Pipeline & Data Hazard Analyzer
 * - SPEC-054 · 2-Layer Neural Network Backpropagation Trainer
 */

/* SPEC-048 · 5-Stage RISC-V Pipeline Hazard Analyzer */
export interface RiscvInstruction {
  op: 'ADD' | 'SUB' | 'LW' | 'SW' | 'ADDI';
  rd: string | null;
  rs1: string | null;
  rs2: string | null;
}

export function analyzeRiscvPipeline(
  instructions: RiscvInstruction[],
  forwardingEnabled = true
): { totalCycles: number; stallCycles: number; hazards: string[] } {
  if (instructions.length === 0) return { totalCycles: 0, stallCycles: 0, hazards: [] };
  let stallCycles = 0;
  const hazards: string[] = [];

  for (let i = 1; i < instructions.length; i++) {
    const cur = instructions[i];
    const prev = instructions[i - 1];
    const usesPrev = prev.rd !== null && (cur.rs1 === prev.rd || cur.rs2 === prev.rd);

    if (usesPrev) {
      if (forwardingEnabled) {
        if (prev.op === 'LW') {
          stallCycles += 1;
          hazards.push(`Load-use RAW hazard on ${prev.rd} between I${i} and I${i + 1} (1 stall)`);
        }
      } else {
        stallCycles += 2;
        hazards.push(`RAW hazard on ${prev.rd} between I${i} and I${i + 1} (2 stalls, no forwarding)`);
      }
    }
  }

  const totalCycles = instructions.length + 4 + stallCycles;
  return { totalCycles, stallCycles, hazards };
}

/* SPEC-054 · 2D Neural Network Backprop Trainer (2 -> 4 -> 1 Sigmoid MLP) */
export function trainSmallMlp2D(
  dataset: Array<{ x1: number; x2: number; y: number }>,
  epochs = 400,
  lr = 0.8
): { finalLoss: number; accuracy: number; lossHistory: number[] } {
  const sigmoid = (z: number) => 1 / (1 + Math.exp(-Math.max(-20, Math.min(20, z))));
  // Deterministic initial weights
  const w1 = [
    [0.6, -0.5],
    [-0.4, 0.8],
    [0.7, 0.7],
    [-0.6, -0.3],
  ];
  const b1 = [0.1, -0.1, -0.2, 0.2];
  const w2 = [0.5, -0.6, 0.8, -0.4];
  let b2 = 0.0;

  const lossHistory: number[] = [];

  for (let ep = 0; ep < epochs; ep++) {
    let epLoss = 0;
    for (const pt of dataset) {
      const h = w1.map((row, j) => sigmoid(row[0] * pt.x1 + row[1] * pt.x2 + b1[j]));
      const out = sigmoid(h.reduce((acc, hj, j) => acc + hj * w2[j], b2));
      const err = out - pt.y;
      epLoss += 0.5 * err * err;

      const dOut = err * out * (1 - out);
      for (let j = 0; j < 4; j++) {
        const dH = dOut * w2[j] * h[j] * (1 - h[j]);
        w2[j] -= lr * dOut * h[j];
        w1[j][0] -= lr * dH * pt.x1;
        w1[j][1] -= lr * dH * pt.x2;
        b1[j] -= lr * dH;
      }
      b2 -= lr * dOut;
    }
    if (ep % 40 === 0 || ep === epochs - 1) {
      lossHistory.push(epLoss / Math.max(1, dataset.length));
    }
  }

  let correct = 0;
  for (const pt of dataset) {
    const h = w1.map((row, j) => sigmoid(row[0] * pt.x1 + row[1] * pt.x2 + b1[j]));
    const pred = sigmoid(h.reduce((acc, hj, j) => acc + hj * w2[j], b2)) >= 0.5 ? 1 : 0;
    if (pred === pt.y) correct++;
  }

  return {
    finalLoss: lossHistory[lossHistory.length - 1] ?? 0,
    accuracy: dataset.length > 0 ? correct / dataset.length : 0,
    lossHistory,
  };
}
