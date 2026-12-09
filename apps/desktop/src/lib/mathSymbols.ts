export type MathSymbolCategory =
  | 'greek'
  | 'calculus'
  | 'logic'
  | 'sets'
  | 'relations'
  | 'algebra';

export interface MathSymbolItem {
  label: string;
  latex: string;
  title: string;
  category?: MathSymbolCategory;
}

export const QUICK_MATH_SYMBOLS: MathSymbolItem[] = [
  // Greek
  { label: 'α', latex: '\\alpha', title: 'alpha', category: 'greek' },
  { label: 'β', latex: '\\beta', title: 'beta', category: 'greek' },
  { label: 'γ', latex: '\\gamma', title: 'gamma', category: 'greek' },
  { label: 'δ', latex: '\\delta', title: 'delta', category: 'greek' },
  { label: 'ε', latex: '\\varepsilon', title: 'epsilon', category: 'greek' },
  { label: 'θ', latex: '\\theta', title: 'theta', category: 'greek' },
  { label: 'λ', latex: '\\lambda', title: 'lambda', category: 'greek' },
  { label: 'μ', latex: '\\mu', title: 'mu', category: 'greek' },
  { label: 'π', latex: '\\pi', title: 'pi', category: 'greek' },
  { label: 'ρ', latex: '\\rho', title: 'rho', category: 'greek' },
  { label: 'σ', latex: '\\sigma', title: 'sigma', category: 'greek' },
  { label: 'τ', latex: '\\tau', title: 'tau', category: 'greek' },
  { label: 'φ', latex: '\\varphi', title: 'phi', category: 'greek' },
  { label: 'ψ', latex: '\\psi', title: 'psi', category: 'greek' },
  { label: 'ω', latex: '\\omega', title: 'omega', category: 'greek' },
  { label: 'Δ', latex: '\\Delta', title: 'Delta', category: 'greek' },
  { label: 'Ω', latex: '\\Omega', title: 'Omega', category: 'greek' },
  // Calculus & Analysis
  { label: 'Σ', latex: '\\sum_{i=1}^{n}', title: 'summation', category: 'calculus' },
  { label: 'Π', latex: '\\prod_{i=1}^{n}', title: 'product', category: 'calculus' },
  { label: '∫', latex: '\\int_{a}^{b} f(x)\\,dx', title: 'definite integral', category: 'calculus' },
  { label: '∬', latex: '\\iint_{D} f(x,y)\\,dA', title: 'double integral', category: 'calculus' },
  { label: '∮', latex: '\\oint_{C} \\mathbf{F}\\cdot d\\mathbf{r}', title: 'line integral', category: 'calculus' },
  { label: '∂', latex: '\\frac{\\partial f}{\\partial x}', title: 'partial derivative', category: 'calculus' },
  { label: '∇', latex: '\\nabla', title: 'nabla / gradient', category: 'calculus' },
  { label: 'lim', latex: '\\lim_{x \\to \\infty}', title: 'limit', category: 'calculus' },
  { label: '∞', latex: '\\infty', title: 'infinity', category: 'calculus' },
  // Relations
  { label: '±', latex: '\\pm', title: 'plus-minus', category: 'relations' },
  { label: '≈', latex: '\\approx', title: 'approximately', category: 'relations' },
  { label: '≡', latex: '\\equiv', title: 'identically equal / congruent', category: 'relations' },
  { label: '≠', latex: '\\neq', title: 'not equal', category: 'relations' },
  { label: '≤', latex: '\\leq', title: 'less than or equal', category: 'relations' },
  { label: '≥', latex: '\\geq', title: 'greater than or equal', category: 'relations' },
  { label: '∝', latex: '\\propto', title: 'proportional to', category: 'relations' },
  { label: '⊥', latex: '\\perp', title: 'perpendicular', category: 'relations' },
  { label: '∥', latex: '\\parallel', title: 'parallel', category: 'relations' },
  { label: '≅', latex: '\\cong', title: 'congruent / isomorphic', category: 'relations' },
  // Logic & Proof
  { label: '∀', latex: '\\forall', title: 'for all', category: 'logic' },
  { label: '∃', latex: '\\exists', title: 'there exists', category: 'logic' },
  { label: '¬', latex: '\\neg', title: 'logical not', category: 'logic' },
  { label: '∧', latex: '\\land', title: 'logical and', category: 'logic' },
  { label: '∨', latex: '\\lor', title: 'logical or', category: 'logic' },
  { label: '⇒', latex: '\\implies', title: 'implies', category: 'logic' },
  { label: '⇔', latex: '\\iff', title: 'if and only if', category: 'logic' },
  { label: '⊢', latex: '\\vdash', title: 'proves / entails', category: 'logic' },
  { label: '∎', latex: '\\blacksquare', title: 'Q.E.D. tombstone', category: 'logic' },
  // Sets & Number Systems
  { label: '∈', latex: '\\in', title: 'element of', category: 'sets' },
  { label: '∉', latex: '\\notin', title: 'not element of', category: 'sets' },
  { label: '⊆', latex: '\\subseteq', title: 'subset or equal', category: 'sets' },
  { label: '∪', latex: '\\cup', title: 'union', category: 'sets' },
  { label: '∩', latex: '\\cap', title: 'intersection', category: 'sets' },
  { label: '∅', latex: '\\emptyset', title: 'empty set', category: 'sets' },
  { label: 'ℝ', latex: '\\mathbb{R}', title: 'real numbers', category: 'sets' },
  { label: 'ℂ', latex: '\\mathbb{C}', title: 'complex numbers', category: 'sets' },
  { label: 'ℤ', latex: '\\mathbb{Z}', title: 'integers', category: 'sets' },
  { label: 'ℕ', latex: '\\mathbb{N}', title: 'natural numbers', category: 'sets' },
  // Algebra & Linear Algebra
  { label: 'a/b', latex: '\\frac{a}{b}', title: 'fraction', category: 'algebra' },
  { label: '√x', latex: '\\sqrt{x}', title: 'square root', category: 'algebra' },
  { label: '‖v‖', latex: '\\|\\mathbf{v}\\|_2', title: 'L2 norm', category: 'algebra' },
  { label: '⟨u,v⟩', latex: '\\langle u, v \\rangle', title: 'inner product', category: 'algebra' },
  { label: '⊗', latex: '\\otimes', title: 'tensor product', category: 'algebra' },
  { label: '[M]', latex: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}', title: '2x2 matrix', category: 'algebra' },
];

export const MATH_SYMBOL_CATEGORIES: { id: 'all' | MathSymbolCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'greek', label: 'Greek' },
  { id: 'calculus', label: 'Calc' },
  { id: 'logic', label: 'Logic' },
  { id: 'sets', label: 'Sets' },
  { id: 'relations', label: 'Rel' },
  { id: 'algebra', label: 'Alg' },
];
