export interface StemNoteTemplate {
  id: string;
  name: string;
  folder: string;
  description: string;
  content: string;
}

export const STEM_NOTE_TEMPLATES: StemNoteTemplate[] = [
  {
    id: 'lecture',
    name: 'STEM Lecture Note',
    folder: 'Lectures',
    description: 'Structured lecture note with key equations, intuition, and exam questions',
    content: `# Lecture Topic

**Course:** \`Course ID\` · **Date:** ${new Date().toLocaleDateString()}

## Core Definitions & Equations

$$f(x) = \\text{write key equation here}$$

## Geometric / Physical Intuition

- What does this represent conceptually?
- Limiting cases & boundary conditions:

## Worked Example

1. State known variables and units.
2. Apply governing equation.
3. Verify dimensional consistency.

## Open Questions for Office Hours

- [ ] Question 1
`,
  },
  {
    id: 'pset',
    name: 'Problem Set (PSet)',
    folder: 'Problem Sets',
    description: 'Problem-set template with live Compute Cell verification',
    content: `# Problem Set #

## Problem 1

**Given:**

- Variable definitions & assumptions

**Derivation:**

$$\\text{Step 1} \\implies \\text{Result}$$

**Numerical Verification:**

:::artifact compute

## Checklist

- [ ] Verified units and significant figures
- [ ] Checked limiting cases
`,
  },
  {
    id: 'lab',
    name: 'Lab Report',
    folder: 'Labs',
    description: 'Experimental apparatus, data table, error analysis, and conclusions',
    content: `# Lab Report — Experiment Title

## Objective & Hypothesis

State the physical quantity measured and theoretical prediction.

## Experimental Data

\`\`\`markdown
| Trial | Input (x) | Measured (y) | Uncertainty (±) |
| --- | --- | --- | --- |
| 1 | 0.0 | 0.00 | 0.05 |
| 2 | 1.0 | 2.04 | 0.05 |
\`\`\`

## Data Analysis & Verification

:::artifact regress

## Error Analysis & Conclusions

- Systematic vs. random error sources
- Agreement with theory within experimental uncertainty
`,
  },
  {
    id: 'cheatsheet',
    name: 'Exam Formula Cheat Sheet',
    folder: 'Exam Prep',
    description: 'High-density 1-page printable formula sheet (use ⌘P for PDF)',
    content: `# Exam Formula Cheat Sheet

## Core Identities

$$A = U \\Sigma V^T$$

## Common Pitfalls & Edge Cases

- Always verify domain assumptions before applying a theorem.
- Check dimensions / matrix shapes ($m \\times n$) at every step.

## Rapid Self-Check

- [ ] Can derive each core formula from first principles
- [ ] Reviewed past exam edge cases
`,
  },
  {
    id: 'orgo',
    name: 'Organic Chemistry Mechanism',
    folder: 'Chemistry',
    description: 'Reaction conditions, stereochemistry, curved-arrow steps, and side products',
    content: `# Organic Reaction Mechanism

**Reaction Type:** \`SN2 / E2 / Addition / Electrophilic Aromatic Substitution\`

## Overall Transformation

$$\\text{Substrate} + \\text{Reagent} \\xrightarrow{\\text{Solvent},\\,\\Delta} \\text{Major Product}$$

## Mechanism Steps

1. **Activation / Protonation:** Identify nucleophile and electrophile.
2. **Rate-Determining Step:** Transition state geometry and activation barrier.
3. **Workup & Stereochemistry:** Retention, inversion, or racemic mixture?

## Stoichiometry & Molar Mass Check

:::artifact chem

## Competing Pathways & Regioselectivity

- Markovnikov vs. Anti-Markovnikov / Zaitsev vs. Hofmann
- Solvent polarity effects (protic vs. aprotic)
`,
  },
  {
    id: 'quantum',
    name: 'Quantum Mechanics Problem Set',
    folder: 'Physics',
    description: 'Hamiltonian, eigenstates, commutators, and live 1D Quantum Wavefunction Lab',
    content: `# Quantum Mechanics — Wavefunctions & Operators

## Time-Independent Schrödinger Equation

$$\\hat{H}\\psi_n(x) = -\\frac{\\hbar^2}{2m}\\frac{d^2\\psi_n}{dx^2} + V(x)\\psi_n(x) = E_n\\psi_n(x)$$

## Interactive Wavefunction Exploration

:::artifact quantum

## Normalization & Expectation Values

$$\\int_{-\\infty}^{\\infty} |\\psi(x)|^2\\,dx = 1, \\qquad \\langle x \\rangle = \\langle \\psi | \\hat{x} | \\psi \\rangle$$

- [ ] Checked boundary conditions $\\psi(0) = \\psi(L) = 0$
- [ ] Verified Heisenberg uncertainty $\\Delta x \\Delta p \\geq \\hbar/2$
`,
  },
  {
    id: 'signals',
    name: 'Signals & Systems / Fourier Lab',
    folder: 'Engineering',
    description: 'Transfer function, frequency response, and interactive Fourier synthesis',
    content: `# Signals & Systems Analysis

## Frequency-Domain Representation

$$X(\\omega) = \\int_{-\\infty}^{\\infty} x(t) e^{-j\\omega t}\\,dt$$

## Interactive Harmonic Synthesis

:::artifact fourier

## Poles, Zeros & Stability

- BIBO stability condition: all poles strictly in the left-half $s$-plane ($\\operatorname{Re}(s) < 0$).
- Cutoff frequency: $\\omega_c = \\frac{1}{RC}$.
`,
  },
  {
    id: 'algorithms',
    name: 'Algorithms & Complexity Proof',
    folder: 'Computer Science',
    description: 'Loop invariant, recurrence relation, Big-O proof, and Graph Algorithm Visualizer',
    content: `# Algorithm Design & Correctness Proof

## Problem Statement

- **Input:** Graph $G = (V, E)$ with weights $w: E \\to \\mathbb{R}_{\\ge 0}$
- **Output:** Shortest path tree from source $s$

## Interactive Graph Algorithm Trace

:::artifact algo

## Time & Space Complexity

$$T(n) = aT\\!\\left(\\frac{n}{b}\\right) + f(n) \\implies O\\big((|V| + |E|)\\log |V|\\big)$$

## Correctness (Loop Invariant)

1. **Initialization:** Holds prior to first iteration.
2. **Maintenance:** If true before iteration $k$, remains true after iteration $k$.
3. **Termination:** Implies final output satisfies postcondition. $\\blacksquare$
`,
  },
  {
    id: 'thermo',
    name: 'Thermodynamics Cycle Analysis',
    folder: 'Physics',
    description: 'State variables, First/Second Law energy balance, and Carnot efficiency',
    content: `# Thermodynamic Cycle Analysis

## Governing Laws

$$\\Delta U = Q - W, \\qquad dS \\ge \\frac{\\delta Q}{T}, \\qquad \\eta_{\\text{Carnot}} = 1 - \\frac{T_C}{T_H}$$

## State Table

| State | $P$ (kPa) | $V$ (m³) | $T$ (K) | Process |
| --- | --- | --- | --- | --- |
| 1 → 2 | — | — | — | Isothermal expansion |
| 2 → 3 | — | — | — | Adiabatic expansion |
| 3 → 4 | — | — | — | Isothermal compression |
| 4 → 1 | — | — | — | Adiabatic compression |

## Work & Efficiency Computation

:::artifact compute
`,
  },
  {
    id: 'stats',
    name: 'Statistics & Hypothesis Test',
    folder: 'Statistics',
    description: 'Null/alternative hypotheses, test statistic, p-value, and Normal distribution lab',
    content: `# Statistical Hypothesis Testing

## Hypotheses

- $H_0: \\mu = \\mu_0$ (Null hypothesis)
- $H_a: \\mu \\neq \\mu_0$ (Two-sided alternative, $\\alpha = 0.05$)

## Test Statistic

$$z = \\frac{\\bar{x} - \\mu_0}{\\sigma / \\sqrt{n}}$$

## Interactive Distribution Explorer

:::artifact prob

## Decision & Interpretation

- Reject $H_0$ if $p < \\alpha$.
- Report 95% confidence interval alongside $p$-value.
`,
  },
  {
    id: 'ode',
    name: 'Differential Equations & Phase Portrait',
    folder: 'Mathematics',
    description: 'Equilibrium classification, Jacobian linearization, and RK4 Vector Field Lab',
    content: `# Ordinary Differential Equations — Phase Space

## Autonomous System

$$\\frac{dx}{dt} = f(x, y), \\qquad \\frac{dy}{dt} = g(x, y)$$

## Interactive Phase Portrait (RK4)

:::artifact vectorfield

## Fixed Points & Stability

$$J(x^*, y^*) = \\begin{pmatrix} f_x & f_y \\\\ g_x & g_y \\end{pmatrix}$$

- $\\operatorname{tr}(J) < 0$ and $\\det(J) > 0 \\implies$ asymptotically stable sink.
- $\\det(J) < 0 \\implies$ unstable saddle point.
`,
  },
  {
    id: 'paper',
    name: 'Research Paper Reading Notes',
    folder: 'Research',
    description: 'Structured 3-pass STEM paper breakdown with key claims, equations, and critique',
    content: `# Paper Title — Reading Notes

**Authors:** · **Venue / Year:** · **Tag:** #paper #research

## 1-Sentence Core Contribution

What single problem does this paper solve, and why does it matter?

## Key Mathematical Formulation

$$\\mathcal{L}(\\theta) = \\mathbb{E}_{(x,y) \\sim \\mathcal{D}}[\\ell(f_\\theta(x), y)]$$

## Experimental Highlights

- Primary benchmark / dataset:
- Key ablation result:

## Limitations & Follow-Up Ideas

- [ ] Re-derive Equation (3) independently
- [ ] Compare against baseline assumptions
`,
  },
];
