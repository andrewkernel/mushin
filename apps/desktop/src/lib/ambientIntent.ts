import { solveAlgebraicEquation, symbolicDifferentiate } from './symbolicMath';

export type AmbientIntentKind = 'artifact' | 'math' | 'snippet' | 'structure';

export interface AmbientIntentSuggestion {
  id: string;
  kind: AmbientIntentKind;
  title: string;
  subtitle: string;
  insertMarkdown: string;
  /** Optional artifact id if kind === 'artifact' */
  artifactId?: string;
}

interface ArtifactRule {
  id: string;
  title: string;
  subtitle: string;
  pattern: RegExp;
}

const ARTIFACT_RULES: ArtifactRule[] = [
  {
    id: 'surface3d',
    title: 'Insert 3D Surface Plotter',
    subtitle: 'Interactive z = f(x, y) mesh',
    pattern: /\b(?:3d\s+(?:graph|plot|surface)|surface3d|paraboloid|saddle\s+point|multivariable\s+surface|z\s*=\s*f\s*\(\s*x\s*,\s*y\s*\))\b/i,
  },
  {
    id: 'vectorfield',
    title: 'Insert ODE Vector Field Lab',
    subtitle: 'Slope field & RK4 phase portrait',
    pattern: /\b(?:vector\s+field|vectorfield|phase\s+portrait|slope\s+field|ode\s+trajectory|limit\s+cycle)\b/i,
  },
  {
    id: 'quantum',
    title: 'Insert 1D Quantum Wavefunction Lab',
    subtitle: 'Infinite well & harmonic oscillator',
    pattern: /\b(?:particle\s+in\s+a\s+box|infinite\s+(?:square\s+)?well|wavefunction|quantum|schr[oö]dinger)\b/i,
  },
  {
    id: 'optics',
    title: 'Insert Thin Lens & Optics Bench',
    subtitle: 'Interactive principal ray tracer',
    pattern: /\b(?:thin\s+lens|ray\s+(?:diagram|optics|tracing)|converging\s+lens|diverging\s+lens|optics)\b/i,
  },
  {
    id: 'algo',
    title: 'Insert Graph Algorithm Visualizer',
    subtitle: 'Step-by-step BFS, DFS, Dijkstra, A*',
    pattern: /\b(?:dijkstra|shortest\s+path|bfs|dfs|a\*\s+search|graph\s+traversal)\b/i,
  },
  {
    id: 'fourier',
    title: 'Insert Fourier Series Lab',
    subtitle: 'Interactive harmonic synthesis',
    pattern: /\b(?:fourier|square\s+wave\s+harmonics|sawtooth\s+wave|gibbs\s+phenomenon)\b/i,
  },
  {
    id: 'prob',
    title: 'Insert Normal Probability Lab',
    subtitle: 'Gaussian curve, z-score & p-value',
    pattern: /\b(?:normal\s+distribution|bell\s+curve|gaussian|z-?score)\b/i,
  },
  {
    id: 'matrix',
    title: 'Insert 2×2 Matrix & Eigenvalue Lab',
    subtitle: 'Determinant, trace, inverse & eigenpairs',
    pattern: /\b(?:matrix|eigenvalues?|determinant|characteristic\s+polynomial)\b/i,
  },
  {
    id: 'svd',
    title: 'Insert SVD Geometry Visualizer',
    subtitle: 'Interactive A = UΣVᵀ decomposition',
    pattern: /\b(?:singular\s+value\s+decomposition|svd)\b/i,
  },
  {
    id: 'calc',
    title: 'Insert Calculus Derivative & Integral Lab',
    subtitle: 'Tangent slope & Simpson definite integral',
    pattern: /\b(?:tangent\s+line|area\s+under\s+(?:the\s+)?curve|riemann\s+sum|definite\s+integral)\b/i,
  },
  {
    id: 'circuit',
    title: 'Insert RC Circuit Lab',
    subtitle: 'Time constant τ = RC & transient response',
    pattern: /\b(?:rc\s+circuit|capacitor\s+charging|time\s+constant|low-?pass\s+filter)\b/i,
  },
  {
    id: 'chem',
    title: 'Insert Chemistry Stoichiometry Lab',
    subtitle: 'Molar mass & mole calculator',
    pattern: /\b(?:stoichiometry|molar\s+mass|limiting\s+reagent)\b/i,
  },
  {
    id: 'regress',
    title: 'Insert Linear Regression Lab',
    subtitle: 'OLS line of best fit & R²',
    pattern: /\b(?:linear\s+regression|line\s+of\s+best\s+fit|least\s+squares|scatter\s+plot)\b/i,
  },
  {
    id: 'complex',
    title: 'Insert Complex Plane (Argand) Lab',
    subtitle: 'Polar form, phasors & complex ops',
    pattern: /\b(?:complex\s+plane|argand|phasor)\b/i,
  },
  {
    id: 'projectile',
    title: 'Insert Projectile Motion Lab',
    subtitle: 'Launch angle, drag & trajectory',
    pattern: /\b(?:projectile|launch\s+angle|ballistic\s+trajectory)\b/i,
  },
  {
    id: 'diagram',
    title: 'Insert Concept Flowchart Diagram',
    subtitle: 'Live arrow-chained system diagram',
    pattern: /\b(?:flowchart|block\s+diagram|state\s+diagram|architecture\s+diagram|diagram)\b/i,
  },
  {
    id: 'compute',
    title: 'Insert STEM Compute Cell',
    subtitle: 'Live offline variable & formula sandbox',
    pattern: /\b(?:compute\s+cell|verify\s+numerically|plug\s+in\s+numbers|calculator)\b/i,
  },
  {
    id: 'ode',
    title: 'Insert ODE Slope Field & RK4 Lab',
    subtitle: 'Interactive dy/dx = f(x, y) direction field & solution curves',
    pattern: /\b(?:slope\s+field|direction\s+field|differential\s+equation|dy\/dx|ode|runge[- ]kutta|rk4)\b/i,
  },
  {
    id: 'thermo',
    title: 'Insert Thermodynamics P–V & Carnot Lab',
    subtitle: 'Ideal vs Van der Waals isotherms & Carnot efficiency',
    pattern: /\b(?:isotherm|carnot|van\s+der\s+waals|pv\s+diagram|thermodynamics)\b/i,
  },
  {
    id: 'bode',
    title: 'Insert Signals & Control Bode Plot Lab',
    subtitle: 'Interactive magnitude (dB) & phase (°) frequency response',
    pattern: /\b(?:bode\s+plot|transfer\s+function|low[- ]pass|high[- ]pass|damping\s+ratio|resonant\s+frequency)\b/i,
  },
  {
    id: 'dna',
    title: 'Insert DNA → mRNA → Protein Lab',
    subtitle: 'Reverse complement, codon translation, GC% & Tm',
    pattern: /\b(?:dna|mrna|codon|transcription|reverse\s+complement|gc\s+content|amino\s+acid)\b/i,
  },
  {
    id: 'pid',
    title: 'Insert PID Control Step-Response Tuner',
    subtitle: 'Interactive Kp/Ki/Kd feedback loop & overshoot analyzer',
    pattern: /\b(?:pid\s+controller|step\s+response|overshoot|settling\s+time)\b/i,
  },
  {
    id: 'titration',
    title: 'Insert Acid–Base Titration & Buffer Lab',
    subtitle: 'Exact pH curve, pKa half-equivalence & buffer region',
    pattern: /\b(?:titration|equivalence\s+point|henderson[- ]hasselbalch|buffer\s+ph)\b/i,
  },
  {
    id: 'bayes',
    title: 'Insert Bayesian Updating & Confusion Matrix Lab',
    subtitle: 'Prior/sensitivity/specificity posterior & F1 analyzer',
    pattern: /\b(?:confusion\s+matrix|false\s+positive|sensitivity\s+and\s+specificity|bayesian\s+updating)\b/i,
  },
  {
    id: 'plot',
    title: 'Insert Function Plotter',
    subtitle: 'Interactive 2D f(x) curve plotter',
    pattern: /\b(?:graph|plot|sketch\s+(?:the\s+)?curve)\b/i,
  },
];

interface SnippetRule {
  id: string;
  title: string;
  subtitle: string;
  pattern: RegExp;
  insertMarkdown: string;
  kind: AmbientIntentKind;
}

const SNIPPET_RULES: SnippetRule[] = [
  {
    id: 'snip-maxwell',
    title: "Insert Maxwell's Equations",
    subtitle: 'Differential form LaTeX block',
    kind: 'snippet',
    pattern: /\bmaxwell'?s?\s+equations?\b/i,
    insertMarkdown:
      '$$\\begin{aligned} \\nabla \\cdot \\mathbf{E} &= \\frac{\\rho}{\\varepsilon_0}, & \\nabla \\cdot \\mathbf{B} &= 0 \\\\ \\nabla \\times \\mathbf{E} &= -\\frac{\\partial \\mathbf{B}}{\\partial t}, & \\nabla \\times \\mathbf{B} &= \\mu_0 \\mathbf{J} + \\mu_0\\varepsilon_0\\frac{\\partial \\mathbf{E}}{\\partial t} \\end{aligned}$$',
  },
  {
    id: 'snip-bayes',
    title: "Insert Bayes' Theorem",
    subtitle: 'Posterior probability formula',
    kind: 'snippet',
    pattern: /\bbayes'?\s*(?:theorem|rule|formula)?\b/i,
    insertMarkdown: '$$P(A \\mid B) = \\frac{P(B \\mid A)P(A)}{P(B)}$$',
  },
  {
    id: 'snip-taylor',
    title: 'Insert Taylor Series Expansion',
    subtitle: 'Power series around a',
    kind: 'snippet',
    pattern: /\btaylor\s+(?:series|expansion)\b/i,
    insertMarkdown: '$$f(x) = \\sum_{n=0}^{\\infty} \\frac{f^{(n)}(a)}{n!}(x-a)^n$$',
  },
  {
    id: 'snip-navier',
    title: 'Insert Navier-Stokes Equation',
    subtitle: 'Incompressible momentum form',
    kind: 'snippet',
    pattern: /\bnavier[- ]stokes\b/i,
    insertMarkdown:
      '$$\\rho\\left(\\frac{\\partial \\mathbf{u}}{\\partial t} + (\\mathbf{u}\\cdot\\nabla)\\mathbf{u}\\right) = -\\nabla p + \\mu\\nabla^2\\mathbf{u} + \\mathbf{f}$$',
  },
  {
    id: 'snip-induction',
    title: 'Insert Induction Proof Skeleton',
    subtitle: 'Base case, hypothesis & inductive step',
    kind: 'structure',
    pattern: /\bproof\s+by\s+induction\b/i,
    insertMarkdown:
      '**Proof by Induction.**\n- *Base case ($n=1$):* Verify $P(1)$ holds.\n- *Inductive hypothesis:* Assume $P(k)$ holds for some $k \\ge 1$.\n- *Inductive step:* Show $P(k) \\implies P(k+1)$. $\\blacksquare$',
  },
  {
    id: 'snip-contradiction',
    title: 'Insert Contradiction Proof Skeleton',
    subtitle: 'Assume ¬P and derive contradiction',
    kind: 'structure',
    pattern: /\bproof\s+by\s+contradiction\b/i,
    insertMarkdown:
      '**Proof by Contradiction.** Suppose for the sake of contradiction that $\\neg P$ holds. Then ... which contradicts our premise. Therefore $P$ holds. $\\blacksquare$',
  },
  {
    id: 'snip-epsdelta',
    title: 'Insert ε-δ Limit Definition',
    subtitle: 'Formal analysis limit proof template',
    kind: 'snippet',
    pattern: /\bepsilon[- ]delta\b/i,
    insertMarkdown:
      '$$\\forall \\varepsilon > 0,\\; \\exists \\delta > 0 \\text{ s.t. } 0 < |x - a| < \\delta \\implies |f(x) - L| < \\varepsilon$$',
  },
  {
    id: 'snip-table',
    title: 'Insert Comparison Table',
    subtitle: 'Structured 3-column Markdown table',
    kind: 'structure',
    pattern: /\b(?:comparison\s+table|compare\s+\w+\s+(?:vs|versus)\s+\w+|make\s+a\s+table)\b/i,
    insertMarkdown:
      '| Property | Option A | Option B |\n| --- | --- | --- |\n| Definition | — | — |\n| Complexity / Formula | — | — |\n| Key Trade-off | — | — |',
  },
];

/**
 * Skims the active cursor line (or latest line if omitted) in < 0.1ms and returns
 * a single high-confidence ambient suggestion ready to materialize with ⌘. or 1 click.
 */
export function detectAmbientIntent(
  fullContent: string,
  activeLine?: string
): AmbientIntentSuggestion | null {
  let targetLine = (activeLine ?? '').trim();

  if (!targetLine) {
    const trimmed = fullContent.trimEnd();
    if (!trimmed) return null;
    const lines = trimmed.split('\n');
    for (let i = lines.length - 1; i >= 0; i--) {
      const candidate = lines[i].trim();
      if (candidate && !candidate.startsWith(':::artifact')) {
        targetLine = candidate;
        break;
      }
    }
  }

  if (!targetLine || targetLine.length < 3) return null;
  if (targetLine.startsWith('$$') || targetLine.startsWith('|')) return null;

  // 0a. Instant offline symbolic differentiation: "diff 3x^3 - 2x^2" or "differentiate sin(3x)"
  const symDiffMatch = targetLine.match(/\b(?:diff|differentiate|d\/dx)\s+(?:of\s+)?([A-Za-z0-9+\-*/^(). ]{2,42})$/i);
  if (symDiffMatch) {
    const diffRes = symbolicDifferentiate(symDiffMatch[1]);
    if (diffRes) {
      return {
        id: `sym-diff-${diffRes.input}`,
        kind: 'math',
        title: `d/dx = ${diffRes.derivative}`,
        subtitle: 'Insert symbolic derivative (offline)',
        insertMarkdown: `$$${diffRes.latex}$$`,
      };
    }
  }

  // 0b. Instant offline algebraic solver: "solve 2x^2 - 5x + 2 = 0"
  const symSolveMatch = targetLine.match(/\bsolve\s+([A-Za-z0-9+\-*/^.= ]{3,42})$/i);
  if (symSolveMatch) {
    const solveRes = solveAlgebraicEquation(symSolveMatch[1]);
    if (solveRes) {
      return {
        id: `sym-solve-${solveRes.input}`,
        kind: 'math',
        title: `Solve → ${solveRes.summary}`,
        subtitle: `Insert ${solveRes.steps.length}-step LaTeX derivation`,
        insertMarkdown: `$$${solveRes.latex}$$\n\n${solveRes.steps.map((s) => `- ${s}`).join('\n')}`,
      };
    }
  }

  // 0. Dynamic function plotter with explicit expression:
  //    "graph 3x^2 + 2", "create a graph for 3x^2 + 2", "plot y = sin(x)/x", "sketch f(x) = x^3 - 2x"
  const plotExprMatch = targetLine.match(
    /\b(?:graph|plot|sketch)\s+(?:(?:for|of)\s+)?(?:(?:y|f\s*\(\s*x\s*\))\s*=\s*)?([A-Za-z0-9+\-*/^(). ]{2,42})$/i
  );
  if (plotExprMatch) {
    const rawExpr = plotExprMatch[1].trim().replace(/[?.!,;]+$/, '').trim();
    const looksLikeFormula =
      /[0-9^*/+-]/.test(rawExpr) &&
      !/\b(?:this|the|function|curve|graph|please|now|here)\b/i.test(rawExpr);
    if (looksLikeFormula) {
      return {
        id: `artifact-plot-${rawExpr}`,
        kind: 'artifact',
        artifactId: 'plot',
        title: `Plot y = ${rawExpr}`,
        subtitle: 'Interactive function plotter with auto-scaled axes',
        insertMarkdown: `:::artifact plot ${rawExpr}`,
      };
    }
  }

  // 1. Dynamic natural-language math intents (including standalone `sqrt`, `integral`, `derivative`, `sum`, `limit`)
  const sqrtExprMatch = targetLine.match(/\b(?:sqrt|square\s+root)\s*(?:of\s+)?\(?([A-Za-z0-9+\-*/^ ]{1,28})\)?$/i);
  if (sqrtExprMatch && sqrtExprMatch[1].trim().length >= 1) {
    const inner = sqrtExprMatch[1].trim();
    return {
      id: `math-sqrt-${inner}`,
      kind: 'math',
      title: `Insert √(${inner})`,
      subtitle: 'Inline KaTeX radical',
      insertMarkdown: `$\\sqrt{${inner}}$`,
    };
  }
  if (/\b(?:sqrt|square\s+root)\b$/i.test(targetLine)) {
    return {
      id: 'math-sqrt-template',
      kind: 'math',
      title: 'Insert √(x) Radical',
      subtitle: 'Inline KaTeX square root',
      insertMarkdown: '$\\sqrt{x}$',
    };
  }

  const intMatch = targetLine.match(/\bintegral\s+of\s+([A-Za-z0-9+\-*/^() ]{1,28})$/i);
  if (intMatch && intMatch[1].trim().length >= 1) {
    const inner = intMatch[1].trim();
    return {
      id: `math-int-${inner}`,
      kind: 'math',
      title: `Insert ∫ ${inner} dx`,
      subtitle: 'Display KaTeX integral',
      insertMarkdown: `$$\\int ${inner}\\,dx$$`,
    };
  }
  if (/\bintegral\b$/i.test(targetLine)) {
    return {
      id: 'math-int-template',
      kind: 'math',
      title: 'Insert Definite Integral ∫ₐᵇ f(x) dx',
      subtitle: 'Display KaTeX integral',
      insertMarkdown: '$$\\int_{a}^{b} f(x)\\,dx$$',
    };
  }

  const derivMatch = targetLine.match(/\bderivative\s+of\s+([A-Za-z0-9+\-*/^() ]{1,28})$/i);
  if (derivMatch && derivMatch[1].trim().length >= 1) {
    const inner = derivMatch[1].trim();
    return {
      id: `math-deriv-${inner}`,
      kind: 'math',
      title: `Insert d/dx (${inner})`,
      subtitle: 'Display KaTeX derivative',
      insertMarkdown: `$$\\frac{d}{dx}\\left(${inner}\\right)$$`,
    };
  }
  if (/\bderivative\b$/i.test(targetLine)) {
    return {
      id: 'math-deriv-template',
      kind: 'math',
      title: 'Insert Derivative d/dx f(x)',
      subtitle: 'Display KaTeX derivative',
      insertMarkdown: '$$\\frac{d}{dx} f(x)$$',
    };
  }

  if (/\bsummation\b$/i.test(targetLine)) {
    return {
      id: 'math-sum-template',
      kind: 'math',
      title: 'Insert Summation Σ',
      subtitle: 'Display KaTeX series',
      insertMarkdown: '$$\\sum_{n=1}^{\\infty} a_n$$',
    };
  }

  // 2. Interactive STEM Artifact intents (skip if that exact artifact is already immediately present when scanning bottom)
  const lines = fullContent.trimEnd().split('\n');
  const recentTail = lines.slice(-3).join('\n');
  for (const rule of ARTIFACT_RULES) {
    const alreadyJustInserted = !activeLine && recentTail.includes(`:::artifact ${rule.id}`);
    if (rule.pattern.test(targetLine) && !alreadyJustInserted) {
      return {
        id: `artifact-${rule.id}`,
        kind: 'artifact',
        artifactId: rule.id,
        title: rule.title,
        subtitle: rule.subtitle,
        insertMarkdown: `:::artifact ${rule.id}`,
      };
    }
  }

  // 3. Canonical STEM formula & proof skeleton intents
  for (const rule of SNIPPET_RULES) {
    if (rule.pattern.test(targetLine) && !fullContent.includes(rule.insertMarkdown.slice(0, 28))) {
      return {
        id: rule.id,
        kind: rule.kind,
        title: rule.title,
        subtitle: rule.subtitle,
        insertMarkdown: rule.insertMarkdown,
      };
    }
  }

  return null;
}
