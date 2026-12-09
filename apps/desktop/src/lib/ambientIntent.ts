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
    pattern: /\b(?:3d\s+(?:graph|plot|surface)|paraboloid|saddle\s+point|multivariable\s+surface|z\s*=\s*f\s*\(\s*x\s*,\s*y\s*\))\b/i,
  },
  {
    id: 'vectorfield',
    title: 'Insert ODE Vector Field Lab',
    subtitle: 'Slope field & RK4 phase portrait',
    pattern: /\b(?:vector\s+field|phase\s+portrait|slope\s+field|ode\s+trajectory|autonomous\s+system|limit\s+cycle)\b/i,
  },
  {
    id: 'quantum',
    title: 'Insert 1D Quantum Wavefunction Lab',
    subtitle: 'Infinite well & harmonic oscillator',
    pattern: /\b(?:particle\s+in\s+a\s+box|infinite\s+(?:square\s+)?well|wavefunction|quantum\s+harmonic|schr[oö]dinger\s+(?:well|lab|sim)|superposition\s+state)\b/i,
  },
  {
    id: 'optics',
    title: 'Insert Thin Lens & Optics Bench',
    subtitle: 'Interactive principal ray tracer',
    pattern: /\b(?:thin\s+lens|ray\s+(?:diagram|optics|tracing)|converging\s+lens|diverging\s+lens|focal\s+length\s+diagram)\b/i,
  },
  {
    id: 'algo',
    title: 'Insert Graph Algorithm Visualizer',
    subtitle: 'Step-by-step BFS, DFS, Dijkstra, A*',
    pattern: /\b(?:dijkstra|shortest\s+path\s+(?:graph|algo|visual)|bfs\s+vs\s+dfs|a\*\s+search|graph\s+traversal|visualize\s+(?:bfs|dfs|dijkstra))\b/i,
  },
  {
    id: 'fourier',
    title: 'Insert Fourier Series Lab',
    subtitle: 'Interactive harmonic synthesis',
    pattern: /\b(?:fourier\s+(?:series|harmonics|synthesis)|square\s+wave\s+harmonics|sawtooth\s+wave|gibbs\s+phenomenon)\b/i,
  },
  {
    id: 'prob',
    title: 'Insert Normal Probability Lab',
    subtitle: 'Gaussian curve, z-score & p-value',
    pattern: /\b(?:normal\s+distribution|bell\s+curve|gaussian\s+(?:curve|distribution)|z-?score\s+area|standard\s+normal)\b/i,
  },
  {
    id: 'matrix',
    title: 'Insert 2×2 Matrix & Eigenvalue Lab',
    subtitle: 'Determinant, trace, inverse & eigenpairs',
    pattern: /\b(?:2x2\s+matrix|eigenvalues?\s+(?:calculator|lab|check)|matrix\s+inverse\s+check|characteristic\s+polynomial)\b/i,
  },
  {
    id: 'svd',
    title: 'Insert SVD Geometry Visualizer',
    subtitle: 'Interactive A = UΣVᵀ decomposition',
    pattern: /\b(?:singular\s+value\s+decomposition|svd\s+(?:visual|geometry|plot))\b/i,
  },
  {
    id: 'calc',
    title: 'Insert Calculus Derivative & Integral Lab',
    subtitle: 'Tangent slope & Simpson definite integral',
    pattern: /\b(?:tangent\s+line\s+(?:plot|graph)|area\s+under\s+(?:the\s+)?curve|riemann\s+sum|definite\s+integral\s+(?:plot|visual))\b/i,
  },
  {
    id: 'circuit',
    title: 'Insert RC Circuit Lab',
    subtitle: 'Time constant τ = RC & transient response',
    pattern: /\b(?:rc\s+circuit|capacitor\s+charging|time\s+constant\s+tau|low-?pass\s+filter\s+cutoff)\b/i,
  },
  {
    id: 'chem',
    title: 'Insert Chemistry Stoichiometry Lab',
    subtitle: 'Molar mass & mole calculator',
    pattern: /\b(?:stoichiometry\s+(?:calc|lab|check)|molar\s+mass\s+(?:calc|table)|limiting\s+reagent)\b/i,
  },
  {
    id: 'regress',
    title: 'Insert Linear Regression Lab',
    subtitle: 'OLS line of best fit & R²',
    pattern: /\b(?:linear\s+regression|line\s+of\s+best\s+fit|least\s+squares\s+fit|scatter\s+plot\s+data)\b/i,
  },
  {
    id: 'complex',
    title: 'Insert Complex Plane (Argand) Lab',
    subtitle: 'Polar form, phasors & complex ops',
    pattern: /\b(?:complex\s+plane|argand\s+diagram|phasor\s+diagram)\b/i,
  },
  {
    id: 'projectile',
    title: 'Insert Projectile Motion Lab',
    subtitle: 'Launch angle, drag & trajectory',
    pattern: /\b(?:projectile\s+(?:motion|trajectory)|launch\s+angle\s+(?:sim|plot))\b/i,
  },
  {
    id: 'diagram',
    title: 'Insert Concept Flowchart Diagram',
    subtitle: 'Live arrow-chained system diagram',
    pattern: /\b(?:flowchart|block\s+diagram|state\s+diagram|architecture\s+diagram|draw\s+a\s+diagram)\b/i,
  },
  {
    id: 'compute',
    title: 'Insert STEM Compute Cell',
    subtitle: 'Live offline variable & formula sandbox',
    pattern: /\b(?:compute\s+cell|verify\s+numerically|plug\s+in\s+numbers|numerical\s+check|scratch\s+calc)\b/i,
  },
  {
    id: 'plot',
    title: 'Insert Function Plotter',
    subtitle: 'Interactive 2D f(x) curve plotter',
    pattern: /\b(?:graph\s+(?:this|the\s+function|of|f\(x\))|plot\s+(?:this|the\s+function|f\(x\)|curve)|sketch\s+(?:the\s+)?graph)\b/i,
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
    pattern: /\bbayes'?\s+(?:theorem|rule|formula)\b/i,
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
 * Skims the latest line / sentence of the active note in < 0.1ms and returns
 * a single high-confidence ambient suggestion (interactive lab, formula, or structure)
 * ready to materialize with 1 tap.
 */
export function detectAmbientIntent(fullContent: string): AmbientIntentSuggestion | null {
  const trimmed = fullContent.trimEnd();
  if (!trimmed) return null;

  // Inspect only the last non-empty line (the active thought at the end of the note)
  const lines = trimmed.split('\n');
  let lastLine = '';
  for (let i = lines.length - 1; i >= 0; i--) {
    const candidate = lines[i].trim();
    if (candidate && !candidate.startsWith(':::artifact')) {
      lastLine = candidate;
      break;
    }
  }
  if (!lastLine || lastLine.length < 4) return null;
  // Don't suggest if the last line is already a LaTeX block or table row
  if (lastLine.startsWith('$$') || lastLine.startsWith('|')) return null;

  // 1. Dynamic natural-language math intents ("sqrt of x^2+1", "square root of 2x", "integral of sin(x)")
  const sqrtMatch = lastLine.match(/\b(?:sqrt|square\s+root)\s+(?:of\s+)?([A-Za-z0-9+\-*/^() ]{1,28})$/i);
  if (sqrtMatch && sqrtMatch[1].trim().length >= 1) {
    const inner = sqrtMatch[1].trim();
    return {
      id: `math-sqrt-${inner}`,
      kind: 'math',
      title: `Insert √(${inner})`,
      subtitle: 'Inline KaTeX radical',
      insertMarkdown: `$\\sqrt{${inner}}$`,
    };
  }

  const intMatch = lastLine.match(/\bintegral\s+of\s+([A-Za-z0-9+\-*/^() ]{1,28})$/i);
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

  const derivMatch = lastLine.match(/\bderivative\s+of\s+([A-Za-z0-9+\-*/^() ]{1,28})$/i);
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

  // 2. Interactive STEM Artifact intents (skip if that exact artifact was just inserted in the last 3 lines)
  const recentTail = lines.slice(-4).join('\n');
  for (const rule of ARTIFACT_RULES) {
    if (rule.pattern.test(lastLine) && !recentTail.includes(`:::artifact ${rule.id}`)) {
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
    if (rule.pattern.test(lastLine) && !fullContent.includes(rule.insertMarkdown.slice(0, 28))) {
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
