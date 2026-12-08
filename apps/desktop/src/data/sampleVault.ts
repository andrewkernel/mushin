export interface NoteItem {
  id: string;
  title: string;
  folder: string;
  filePath?: string;
  updatedAt: string;
  audioTimestamp?: string;
  formulaLatex?: string;
  artifactType?: 'projectile' | 'svd';
  content: string;
  backlinks: string[];
}

export interface GraphNode {
  id: string;
  label: string;
  short: string;
  cluster: string;
  mastery: number;
  eq: string;
  noteId?: string;
  fx: number;
  fy: number;
  hx: number;
  hy: number;
  r: number;
}

export interface GraphEdge {
  from: string;
  to: string;
  type: 'Prerequisite' | 'Derived from' | 'Applies to';
}

export interface PracticeQuestion {
  id: string;
  concept: string;
  prompt: string;
  latex?: string;
  options: string[];
  correctIndex: number;
  hint: string;
  explanation: string;
  sourceNote: string;
}

export const SAMPLE_NOTES: NoteItem[] = [
  {
    id: 'svd',
    title: '06 Singular Value Decomposition',
    folder: 'Linear Algebra',
    updatedAt: 'Today, 01:05',
    audioTimestamp: 'Lecture 06 · 28:14',
    formulaLatex: 'A = U \\Sigma V^T',
    artifactType: 'svd',
    backlinks: ['Eigenvalues & Vectors', 'Principal Component Analysis', 'LoRA Fine-Tuning'],
    content: `# Singular Value Decomposition

Every real or complex matrix $A \\in \\mathbb{R}^{m \\times n}$ admits a geometric factorization into three canonical linear maps: an orthogonal rotation $V^T$, non-negative axis scaling $\\Sigma$, and a second orthogonal rotation $U$.

$$A = U \\Sigma V^T$$

Unlike eigendecomposition—which only exists for square, diagonalizable matrices—**SVD exists for every rectangular matrix**.

## Eckart–Young–Mirsky Theorem

The best rank-$k$ approximation to $A$ in both the Frobenius norm and spectral norm is obtained by keeping only the top $k$ singular values:

$$A_k = \\sum_{i=1}^{k} \\sigma_i \\mathbf{u}_i \\mathbf{v}_i^T$$

This is the mathematical backbone behind **Principal Component Analysis**, image compression, and **LoRA** low-rank weight updates in modern neural networks.`,
  },
  {
    id: 'projectile',
    title: '04 Projectile Motion & Drag',
    folder: 'Classical Mechanics',
    updatedAt: 'Yesterday',
    audioTimestamp: 'Lecture 04 · 14:22',
    formulaLatex: 'y(t) = v_0 \\sin(\\theta) t - \\frac{1}{2} g t^2',
    artifactType: 'projectile',
    backlinks: ['Vector Spaces', 'Lagrangian Mechanics'],
    content: `# Projectile Motion & Air Resistance

In an idealized uniform gravitational field without air drag, horizontal and vertical motions decouple completely into independent kinematic equations.

$$x(t) = v_0 \\cos(\\theta) t, \\qquad y(t) = v_0 \\sin(\\theta) t - \\frac{1}{2} g t^2$$

Eliminating time $t$ yields the parabolic trajectory in Cartesian coordinates:

$$y(x) = x \\tan(\\theta) - \\frac{g x^2}{2 v_0^2 \\cos^2(\\theta)}$$

## Key Physical Takeaways

- Maximum range on level ground occurs at $\\theta = 45^\\circ$ in vacuum: $R = \\frac{v_0^2 \\sin(2\\theta)}{g}$.
- With quadratic air drag $F_d = -c v^2 \\hat{v}$, the optimal launch angle drops below $45^\\circ$ and the descent becomes steeper than the ascent.`,
  },
  {
    id: 'eigenvalues',
    title: '03 Eigenvalues & Spectral Theorem',
    folder: 'Linear Algebra',
    updatedAt: '3 days ago',
    audioTimestamp: 'Lecture 03 · 18:05',
    formulaLatex: 'A\\mathbf{v} = \\lambda \\mathbf{v}',
    backlinks: ['Singular Value Decomposition', 'Vector Spaces'],
    content: `# Eigenvalues & Spectral Theorem

An eigenvector $\\mathbf{v} \\neq \\mathbf{0}$ of a square matrix $A$ is a direction that remains invariant under the linear transformation—only scaled by its eigenvalue $\\lambda$:

$$A\\mathbf{v} = \\lambda \\mathbf{v} \\iff \\det(A - \\lambda I) = 0$$

## Real Symmetric Matrices

If $A = A^T$, the **Spectral Theorem** guarantees:
1. All eigenvalues $\\lambda_i$ are strictly real.
2. Eigenvectors corresponding to distinct eigenvalues are orthogonal.
3. $A = Q \\Lambda Q^T$ where $Q$ is orthogonal.`,
  },
  {
    id: 'lora',
    title: '09 LoRA & Low-Rank Adaptation',
    folder: 'Deep Learning',
    updatedAt: '5 days ago',
    audioTimestamp: 'Seminar 02 · 41:10',
    formulaLatex: 'W = W_0 + \\Delta W = W_0 + B A',
    backlinks: ['Singular Value Decomposition', 'Gradient Descent'],
    content: `# LoRA: Low-Rank Adaptation

Fine-tuning all weights of a foundation model is memory-prohibitive. Empirical analysis shows weight updates $\\Delta W$ during adaptation have a very low **intrinsic rank**.

$$W = W_0 + B A, \\qquad B \\in \\mathbb{R}^{d \\times r}, \\; A \\in \\mathbb{R}^{r \\times k}, \\; r \\ll \\min(d, k)$$

By freezing $W_0$ and optimizing only $A$ and $B$, trainable parameters drop by **100×–1000×** with zero inference latency overhead once merged.`,
  },
];

export const GRAPH_NODES: GraphNode[] = [
  { id: 'svd', label: 'Singular Value Decomposition', short: 'SVD', cluster: 'Linear Algebra', mastery: 78, eq: 'A = U Σ Vᵀ', noteId: 'svd', fx: 0.50, fy: 0.48, hx: 0.52, hy: 0.48, r: 7 },
  { id: 'eig', label: 'Eigenvalues & Vectors', short: 'Eigenvalues', cluster: 'Linear Algebra', mastery: 92, eq: 'Av = λv', noteId: 'eigenvalues', fx: 0.34, fy: 0.34, hx: 0.32, hy: 0.32, r: 5.5 },
  { id: 'orth', label: 'Orthogonality', short: 'Orthogonality', cluster: 'Linear Algebra', mastery: 88, eq: '⟨u, v⟩ = 0', fx: 0.34, fy: 0.63, hx: 0.32, hy: 0.64, r: 5 },
  { id: 'vec', label: 'Vector Spaces', short: 'Vector Spaces', cluster: 'Linear Algebra', mastery: 96, eq: 'V = span(B)', fx: 0.18, fy: 0.48, hx: 0.14, hy: 0.48, r: 5 },
  { id: 'spectral', label: 'Spectral Theorem', short: 'Spectral Theorem', cluster: 'Linear Algebra', mastery: 71, eq: 'A = Q Λ Qᵀ', noteId: 'eigenvalues', fx: 0.50, fy: 0.21, hx: 0.52, hy: 0.22, r: 5 },
  { id: 'pca', label: 'Principal Component Analysis', short: 'PCA', cluster: 'Deep Learning', mastery: 84, eq: 'Z = X Wₖ', fx: 0.69, fy: 0.33, hx: 0.72, hy: 0.28, r: 5.5 },
  { id: 'lowrank', label: 'Low-Rank Approximation', short: 'Low-Rank Approx', cluster: 'Deep Learning', mastery: 64, eq: '‖A − Aₖ‖_F', noteId: 'svd', fx: 0.70, fy: 0.61, hx: 0.72, hy: 0.56, r: 5 },
  { id: 'grad', label: 'Gradient Descent', short: 'Gradient Descent', cluster: 'Deep Learning', mastery: 90, eq: 'θ ← θ − η∇L', fx: 0.85, fy: 0.46, hx: 0.88, hy: 0.38, r: 5.5 },
  { id: 'backprop', label: 'Backpropagation', short: 'Backprop', cluster: 'Deep Learning', mastery: 86, eq: '∂L/∂w = δ·a', fx: 0.85, fy: 0.22, hx: 0.88, hy: 0.18, r: 4.5 },
  { id: 'lora', label: 'LoRA Fine-Tuning', short: 'LoRA', cluster: 'Deep Learning', mastery: 58, eq: 'W = W₀ + BA', noteId: 'lora', fx: 0.85, fy: 0.73, hx: 0.88, hy: 0.62, r: 4.5 },
  { id: 'fourier', label: 'Fourier Transform', short: 'Fourier Transform', cluster: 'Classical Mechanics', mastery: 75, eq: 'F(ω) = ∫f(t)e⁻ⁱωᵗdt', fx: 0.50, fy: 0.79, hx: 0.52, hy: 0.78, r: 5.5 },
  { id: 'lagrange', label: 'Lagrangian Mechanics', short: 'Lagrangian', cluster: 'Classical Mechanics', mastery: 69, eq: 'L = T − V', fx: 0.21, fy: 0.78, hx: 0.32, hy: 0.84, r: 4.5 },
  { id: 'proj', label: 'Projectile Motion', short: 'Projectile Motion', cluster: 'Classical Mechanics', mastery: 95, eq: 'y = v₀sin(θ)t − ½gt²', noteId: 'projectile', fx: 0.17, fy: 0.24, hx: 0.14, hy: 0.22, r: 5 },
];

export const GRAPH_EDGES: GraphEdge[] = [
  { from: 'vec', to: 'eig', type: 'Prerequisite' },
  { from: 'vec', to: 'orth', type: 'Prerequisite' },
  { from: 'eig', to: 'svd', type: 'Prerequisite' },
  { from: 'orth', to: 'svd', type: 'Prerequisite' },
  { from: 'eig', to: 'spectral', type: 'Derived from' },
  { from: 'spectral', to: 'svd', type: 'Derived from' },
  { from: 'svd', to: 'pca', type: 'Applies to' },
  { from: 'svd', to: 'lowrank', type: 'Derived from' },
  { from: 'pca', to: 'grad', type: 'Applies to' },
  { from: 'grad', to: 'backprop', type: 'Prerequisite' },
  { from: 'lowrank', to: 'lora', type: 'Applies to' },
  { from: 'orth', to: 'fourier', type: 'Applies to' },
  { from: 'vec', to: 'proj', type: 'Applies to' },
  { from: 'orth', to: 'lagrange', type: 'Derived from' },
];

export const PRACTICE_QUESTIONS: PracticeQuestion[] = [
  {
    id: 'q1',
    concept: 'Singular Value Decomposition',
    prompt: 'For a non-square matrix A ∈ ℝ^(5×3), what are the exact dimensions of U, Σ, and Vᵀ in the full SVD?',
    latex: 'A = U \\Sigma V^T, \\quad A \\in \\mathbb{R}^{5 \\times 3}',
    options: [
      'U is 5×5, Σ is 5×3, Vᵀ is 3×3',
      'U is 5×3, Σ is 3×3, Vᵀ is 5×3',
      'U is 3×3, Σ is 3×5, Vᵀ is 5×5',
      'SVD does not exist for non-square matrices',
    ],
    correctIndex: 0,
    hint: 'U spans the output space ℝᵐ and V spans the input space ℝⁿ.',
    explanation: 'In full SVD of an m×n matrix, U is m×m orthogonal (5×5), Σ matches A’s shape m×n (5×3), and Vᵀ is n×n orthogonal (3×3).',
    sourceNote: '06 Singular Value Decomposition',
  },
  {
    id: 'q2',
    concept: 'Projectile Motion',
    prompt: 'A projectile is launched from flat ground in vacuum at v₀ = 20 m/s and θ = 45° (g = 10 m/s²). What is its horizontal range R?',
    latex: 'R = \\frac{v_0^2 \\sin(2\\theta)}{g}',
    options: ['20 m', '40 m', '28.3 m', '80 m'],
    correctIndex: 1,
    hint: 'Evaluate sin(2 × 45°) = sin(90°) = 1.',
    explanation: 'R = (20² × sin(90°)) / 10 = 400 / 10 = 40 m. Validated deterministically.',
    sourceNote: '04 Projectile Motion & Drag',
  },
  {
    id: 'q3',
    concept: 'LoRA Fine-Tuning',
    prompt: 'If a frozen weight matrix W₀ is 4096×4096 and we apply LoRA with rank r = 8, how many trainable parameters are added?',
    latex: '\\Delta W = B A, \\quad B \\in \\mathbb{R}^{4096 \\times 8}, \\; A \\in \\mathbb{R}^{8 \\times 4096}',
    options: ['32,768 parameters', '65,536 parameters', '16,777,216 parameters', '8,192 parameters'],
    correctIndex: 1,
    hint: 'Count parameters in B plus parameters in A: (d × r) + (r × k).',
    explanation: 'B has 4096 × 8 = 32,768 params and A has 8 × 4096 = 32,768 params, totaling 65,536 params—a 256× reduction from 16.7M.',
    sourceNote: '09 LoRA & Low-Rank Adaptation',
  },
];

export const SAMPLE_TRANSCRIPT = [
  { time: '00:14', speaker: 'Prof. Strang', text: 'Today we unify everything in this course: orthogonal matrices, eigenvalues, and rectangular maps.' },
  { time: '14:22', speaker: 'Prof. Strang', text: 'When air resistance is negligible, horizontal and vertical kinematics decouple completely.' },
  { time: '28:14', speaker: 'Prof. Strang', text: 'Every matrix A, even rectangular ones, maps an orthogonal basis in row space to an orthogonal basis in column space: A equals U Sigma V transpose.' },
  { time: '31:08', speaker: 'Prof. Strang', text: 'By the Eckart–Young theorem, truncating after k singular values gives the optimal rank-k approximation.' },
];
