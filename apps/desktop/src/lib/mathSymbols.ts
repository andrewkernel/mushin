export interface MathSymbolItem {
  label: string;
  latex: string;
  title: string;
}

export const QUICK_MATH_SYMBOLS: MathSymbolItem[] = [
  { label: 'α', latex: '\\alpha', title: 'alpha' },
  { label: 'β', latex: '\\beta', title: 'beta' },
  { label: 'θ', latex: '\\theta', title: 'theta' },
  { label: 'λ', latex: '\\lambda', title: 'lambda' },
  { label: 'μ', latex: '\\mu', title: 'mu' },
  { label: 'σ', latex: '\\sigma', title: 'sigma' },
  { label: 'π', latex: '\\pi', title: 'pi' },
  { label: 'Δ', latex: '\\Delta', title: 'Delta' },
  { label: 'Σ', latex: '\\sum_{i=1}^{n}', title: 'summation' },
  { label: '∫', latex: '\\int_{a}^{b} f(x)\\,dx', title: 'integral' },
  { label: '∂', latex: '\\frac{\\partial f}{\\partial x}', title: 'partial derivative' },
  { label: '∇', latex: '\\nabla', title: 'nabla / gradient' },
  { label: '∞', latex: '\\infty', title: 'infinity' },
  { label: '±', latex: '\\pm', title: 'plus-minus' },
  { label: '≈', latex: '\\approx', title: 'approximately' },
  { label: '≠', latex: '\\neq', title: 'not equal' },
  { label: '≤', latex: '\\leq', title: 'less than or equal' },
  { label: '≥', latex: '\\geq', title: 'greater than or equal' },
  { label: '⇒', latex: '\\implies', title: 'implies' },
  { label: '∈', latex: '\\in', title: 'element of' },
  { label: 'a/b', latex: '\\frac{a}{b}', title: 'fraction' },
  { label: '√x', latex: '\\sqrt{x}', title: 'square root' },
  { label: '[M]', latex: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}', title: '2x2 matrix' },
];
