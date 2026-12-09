export type SnippetCategory =
  | 'calculus'
  | 'linalg'
  | 'physics'
  | 'stats'
  | 'proofs'
  | 'chemistry'
  | 'cs';

export interface LatexSnippet {
  id: string;
  name: string;
  category: SnippetCategory;
  description: string;
  latex: string;
}

export const LATEX_SNIPPETS: LatexSnippet[] = [
  { id: 'mat2', name: '2×2 Matrix', category: 'linalg', description: 'Standard 2x2 parenthesized matrix', latex: '$$\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}$$' },
  { id: 'mat3', name: '3×3 Matrix', category: 'linalg', description: '3x3 matrix block', latex: '$$\\begin{pmatrix} a_{11} & a_{12} & a_{13} \\\\ a_{21} & a_{22} & a_{23} \\\\ a_{31} & a_{32} & a_{33} \\end{pmatrix}$$' },
  { id: 'augmat', name: 'Augmented Matrix', category: 'linalg', description: 'Linear system [A|b] augmented matrix', latex: '$$\\left[\\begin{array}{cc|c} a & b & y_1 \\\\ c & d & y_2 \\end{array}\\right]$$' },
  { id: 'svd', name: 'SVD Decomposition', category: 'linalg', description: 'Singular Value Decomposition', latex: '$$A = U \\Sigma V^T = \\sum_{i=1}^{r} \\sigma_i \\mathbf{u}_i \\mathbf{v}_i^T$$' },
  { id: 'cases', name: 'Piecewise Function', category: 'calculus', description: 'Multi-branch piecewise cases block', latex: '$$f(x) = \\begin{cases} x^2 & x \\ge 0 \\\\ -x & x < 0 \\end{cases}$$' },
  { id: 'aligned', name: 'Aligned Derivation', category: 'calculus', description: 'Multi-line aligned equation steps', latex: '$$\\begin{aligned} f(x) &= (x+1)^2 \\\\ &= x^2 + 2x + 1 \\end{aligned}$$' },
  { id: 'taylor', name: 'Taylor Series', category: 'calculus', description: 'Power series expansion around a', latex: '$$f(x) = \\sum_{n=0}^{\\infty} \\frac{f^{(n)}(a)}{n!}(x-a)^n$$' },
  { id: 'fourier', name: 'Fourier Transform', category: 'calculus', description: 'Continuous Fourier transform pair', latex: '$$\\hat{f}(\\omega) = \\int_{-\\infty}^{\\infty} f(t) e^{-i\\omega t}\\,dt$$' },
  { id: 'laplace', name: 'Laplace Transform', category: 'calculus', description: 'Unilateral Laplace transform', latex: '$$\\mathcal{L}\\{f(t)\\}(s) = \\int_{0}^{\\infty} f(t) e^{-st}\\,dt$$' },
  { id: 'stokes', name: 'Stokes Theorem', category: 'calculus', description: 'Curl surface integral to line integral', latex: '$$\\iint_{\\Sigma} (\\nabla \\times \\mathbf{F}) \\cdot d\\mathbf{S} = \\oint_{\\partial\\Sigma} \\mathbf{F} \\cdot d\\mathbf{r}$$' },
  { id: 'maxwell', name: 'Maxwell Equations', category: 'physics', description: 'Differential form of Maxwell equations', latex: '$$\\begin{aligned} \\nabla \\cdot \\mathbf{E} &= \\frac{\\rho}{\\varepsilon_0}, & \\nabla \\cdot \\mathbf{B} &= 0 \\\\ \\nabla \\times \\mathbf{E} &= -\\frac{\\partial \\mathbf{B}}{\\partial t}, & \\nabla \\times \\mathbf{B} &= \\mu_0 \\mathbf{J} + \\mu_0\\varepsilon_0\\frac{\\partial \\mathbf{E}}{\\partial t} \\end{aligned}$$' },
  { id: 'schrodinger', name: 'Schrödinger Equation', category: 'physics', description: 'Time-dependent quantum wave equation', latex: '$$i\\hbar \\frac{\\partial}{\\partial t}\\Psi(\\mathbf{r},t) = \\left(-\\frac{\\hbar^2}{2m}\\nabla^2 + V(\\mathbf{r},t)\\right)\\Psi(\\mathbf{r},t)$$' },
  { id: 'navier', name: 'Navier-Stokes', category: 'physics', description: 'Incompressible fluid momentum equation', latex: '$$\\rho\\left(\\frac{\\partial \\mathbf{u}}{\\partial t} + (\\mathbf{u}\\cdot\\nabla)\\mathbf{u}\\right) = -\\nabla p + \\mu\\nabla^2\\mathbf{u} + \\mathbf{f}$$' },
  { id: 'braket', name: 'Dirac Bra-Ket', category: 'physics', description: 'Expectation value in bra-ket notation', latex: '$$\\langle \\psi | \\hat{A} | \\psi \\rangle = \\int_{-\\infty}^{\\infty} \\psi^*(x)\\hat{A}\\psi(x)\\,dx$$' },
  { id: 'commutator', name: 'Canonical Commutator', category: 'physics', description: 'Position-momentum commutator', latex: '$$[\\hat{x}, \\hat{p}] = \\hat{x}\\hat{p} - \\hat{p}\\hat{x} = i\\hbar$$' },
  { id: 'thermo1', name: 'Thermodynamic First Law', category: 'physics', description: 'Differential internal energy identity', latex: '$$dU = T\\,dS - P\\,dV + \\sum_i \\mu_i\\,dN_i$$' },
  { id: 'impedance', name: 'RLC Complex Impedance', category: 'physics', description: 'Series RLC impedance in phasor domain', latex: '$$Z(\\omega) = R + j\\left(\\omega L - \\frac{1}{\\omega C}\\right)$$' },
  { id: 'bayes', name: 'Bayes Theorem', category: 'stats', description: 'Posterior probability update rule', latex: '$$P(A \\mid B) = \\frac{P(B \\mid A)P(A)}{P(B)}$$' },
  { id: 'normal', name: 'Gaussian PDF', category: 'stats', description: 'Normal distribution density function', latex: '$$f(x) = \\frac{1}{\\sigma\\sqrt{2\\pi}} \\exp\\!\\left(-\\frac{(x-\\mu)^2}{2\\sigma^2}\\right)$$' },
  { id: 'induction', name: 'Induction Proof Skeleton', category: 'proofs', description: 'Base case, inductive hypothesis, and step', latex: '**Proof by Induction.**\n- *Base case ($n=1$):* Verify $P(1)$ holds.\n- *Inductive hypothesis:* Assume $P(k)$ holds for some $k \\ge 1$.\n- *Inductive step:* Show $P(k) \\implies P(k+1)$. $\\blacksquare$' },
  { id: 'contradiction', name: 'Contradiction Proof Skeleton', category: 'proofs', description: 'Assume negation and derive absurdity', latex: '**Proof by Contradiction.** Suppose for the sake of contradiction that $\\neg P$ holds. Then ... which contradicts our premise. Therefore $P$ holds. $\\blacksquare$' },
  { id: 'epsdelta', name: 'Epsilon-Delta Limit Proof', category: 'proofs', description: 'Formal limit definition template', latex: '$$\\forall \\varepsilon > 0,\\; \\exists \\delta > 0 \\text{ s.t. } 0 < |x - a| < \\delta \\implies |f(x) - L| < \\varepsilon$$' },
  { id: 'keq', name: 'Chemical Equilibrium', category: 'chemistry', description: 'Equilibrium constant expression', latex: '$$K_{\\text{eq}} = \\frac{[\\text{C}]^c[\\text{D}]^d}{[\\text{A}]^a[\\text{B}]^b}, \\qquad \\Delta G^\\circ = -RT\\ln K_{\\text{eq}}$$' },
  { id: 'nernst', name: 'Nernst Equation', category: 'chemistry', description: 'Electrochemical cell potential', latex: '$$E_{\\text{cell}} = E^\\circ_{\\text{cell}} - \\frac{RT}{nF}\\ln Q$$' },
  { id: 'master', name: 'Master Theorem / Big-O', category: 'cs', description: 'Divide-and-conquer recurrence template', latex: '$$T(n) = aT\\!\\left(\\frac{n}{b}\\right) + \\Theta(n^d)$$' },
];

export function searchLatexSnippets(query: string): LatexSnippet[] {
  const q = query.trim().toLowerCase();
  if (!q) return LATEX_SNIPPETS;
  return LATEX_SNIPPETS.filter(
    (s) =>
      s.name.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q)
  );
}
