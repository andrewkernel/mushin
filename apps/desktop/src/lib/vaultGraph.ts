export type VaultEdgeType = 'Prerequisite' | 'Derived from' | 'Applies to' | 'Related to';

export const VAULT_EDGE_TYPES: VaultEdgeType[] = [
  'Prerequisite',
  'Derived from',
  'Applies to',
  'Related to',
];

export interface IndexableNote {
  id: string;
  title: string;
  folder: string;
  content: string;
  filePath?: string;
  updatedAt?: string;
  formulaLatex?: string;
  backlinks?: string[];
}

export interface ExtractedHeading {
  level: number;
  text: string;
}

export interface NoteExtractedMetadata {
  wikilinks: string[];
  headings: ExtractedHeading[];
  formulas: string[];
  prettyEquation: string;
  boldTerms: string[];
  keywords: string[];
  wordCount: number;
}

export interface VaultGraphNode {
  id: string;
  label: string;
  short: string;
  cluster: string;
  mastery: number;
  eq: string;
  noteId?: string;
  kind: 'note' | 'concept';
  headings: string[];
  formulas: string[];
  keywords: string[];
  wikilinks: string[];
  degree: number;
  fx: number;
  fy: number;
  hx: number;
  hy: number;
  r: number;
}

export interface VaultGraphEdge {
  id: string;
  from: string;
  to: string;
  type: VaultEdgeType;
  weight: number;
  reason?: string;
}

export interface VaultGraphCluster {
  name: string;
  count: number;
  colorIndex: number;
}

export interface VaultGraphData {
  nodes: VaultGraphNode[];
  edges: VaultGraphEdge[];
  clusters: VaultGraphCluster[];
}

export interface VaultSearchHit {
  id: string;
  noteId: string;
  title: string;
  folder: string;
  score: number;
  snippet: string;
  matchedTerms: string[];
  formulaPreview?: string;
}

export interface SerializedBm25Doc {
  id: string;
  title: string;
  folder: string;
  headingsText: string;
  formulasText: string;
  formulaPreview: string;
  contentPreview: string;
  content: string;
  termFreqs: Record<string, number>;
  docLength: number;
}

export interface SerializedBm25Index {
  version: number;
  builtAt: number;
  avgDocLength: number;
  docCount: number;
  docFreqs: Record<string, number>;
  docs: SerializedBm25Doc[];
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'are', 'was', 'were',
  'been', 'have', 'has', 'had', 'not', 'but', 'all', 'any', 'can', 'will', 'may',
  'only', 'also', 'than', 'then', 'when', 'where', 'which', 'while', 'both', 'each',
  'every', 'into', 'onto', 'over', 'under', 'between', 'through', 'about', 'after',
  'before', 'during', 'without', 'within', 'along', 'across', 'behind', 'beyond',
  'such', 'more', 'most', 'some', 'very', 'just', 'like', 'make', 'made', 'using',
  'used', 'uses', 'given', 'shows', 'shown', 'yields', 'occurs', 'once', 'drop',
  'drops', 'keep', 'keeping', 'note', 'notes', 'section', 'chapter', 'lecture',
  'math', 'real', 'true', 'false', 'zero', 'one', 'two', 'three', 'first', 'second',
  'third', 'below', 'above', 'level', 'here', 'there', 'their', 'they', 'them',
  'its', 'our', 'your', 'you', 'how', 'why', 'what', 'who', 'try', 'typing',
  'mathbf', 'mathbb', 'mathrm', 'text', 'frac', 'sqrt', 'left', 'right', 'qquad',
  'quad', 'cdot', 'times', 'begin', 'end', 'sum', 'int',
]);

const GENERIC_HEADINGS = new Set([
  'overview', 'summary', 'introduction', 'intro', 'notes', 'references',
  'key takeaways', 'key physical takeaways', 'takeaways', 'conclusion',
  'examples', 'example', 'exercises', 'practice', 'todo', 'links', 'resources',
]);

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function stripLeadingIndex(title: string): string {
  return title.replace(/^\s*\d{1,4}[\s._:-]+/, '').trim() || title.trim();
}

export function normalizeKey(text: string): string {
  return stripLeadingIndex(text)
    .toLowerCase()
    .replace(/[–—]/g, '-')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function slugifyId(text: string): string {
  const base = normalizeKey(text).replace(/\s+/g, '-');
  return base || `node-${hashString(text).toString(36)}`;
}

export function prettyLatex(raw: string): string {
  if (!raw) return '';
  let s = raw.trim();
  s = s.replace(/^\$\$|\$\$$/g, '').replace(/^\$|\$$/g, '').trim();
  s = s.replace(/\\qquad|\\quad|\\;|\\,|\\:/g, ' ');
  s = s.replace(/\\mathbb\{R\}/g, 'ℝ');
  s = s.replace(/\\mathbb\{C\}/g, 'ℂ');
  s = s.replace(/\\mathbb\{N\}/g, 'ℕ');
  s = s.replace(/\\mathbb\{Z\}/g, 'ℤ');
  s = s.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '$1/$2');
  s = s.replace(/\\(?:mathbf|mathrm|text|operatorname|hat|vec|bar)\{([^{}]+)\}/g, '$1');
  s = s.replace(/\\(?:sin|cos|tan|log|ln|exp|det|min|max|span)\b/g, (m) => m.slice(1));

  const symbols: Array<[RegExp, string]> = [
    [/\\Sigma\b/g, 'Σ'],
    [/\\Lambda\b/g, 'Λ'],
    [/\\Delta\b/g, 'Δ'],
    [/\\Omega\b/g, 'Ω'],
    [/\\Gamma\b/g, 'Γ'],
    [/\\Theta\b/g, 'Θ'],
    [/\\Phi\b/g, 'Φ'],
    [/\\Psi\b/g, 'Ψ'],
    [/\\sigma\b/g, 'σ'],
    [/\\lambda\b/g, 'λ'],
    [/\\theta\b/g, 'θ'],
    [/\\alpha\b/g, 'α'],
    [/\\beta\b/g, 'β'],
    [/\\gamma\b/g, 'γ'],
    [/\\delta\b/g, 'δ'],
    [/\\epsilon\b/g, 'ε'],
    [/\\eta\b/g, 'η'],
    [/\\mu\b/g, 'μ'],
    [/\\omega\b/g, 'ω'],
    [/\\pi\b/g, 'π'],
    [/\\phi\b/g, 'φ'],
    [/\\psi\b/g, 'ψ'],
    [/\\rho\b/g, 'ρ'],
    [/\\tau\b/g, 'τ'],
    [/\\infty\b/g, '∞'],
    [/\\sum\b/g, '∑'],
    [/\\int\b/g, '∫'],
    [/\\partial\b/g, '∂'],
    [/\\nabla\b/g, '∇'],
    [/\\cdot\b/g, '·'],
    [/\\times\b/g, '×'],
    [/\\in\b/g, '∈'],
    [/\\neq\b/g, '≠'],
    [/\\leq\b/g, '≤'],
    [/\\geq\b/g, '≥'],
    [/\\ll\b/g, '≪'],
    [/\\gg\b/g, '≫'],
    [/\\approx\b/g, '≈'],
    [/\\iff\b/g, '⟺'],
    [/\\rightarrow|\\to\b/g, '→'],
    [/\\leftarrow\b/g, '←'],
    [/\\circ\b/g, '°'],
    [/\\langle\b/g, '⟨'],
    [/\\rangle\b/g, '⟩'],
    [/\\\|/g, '‖'],
  ];
  for (const [re, rep] of symbols) {
    s = s.replace(re, rep);
  }

  s = s.replace(/\^\{?T\}?/g, 'ᵀ');
  s = s.replace(/\^\{?2\}?/g, '²');
  s = s.replace(/\^\{?3\}?/g, '³');
  s = s.replace(/_\{?0\}?/g, '₀');
  s = s.replace(/_\{?1\}?/g, '₁');
  s = s.replace(/_\{?2\}?/g, '₂');
  s = s.replace(/_\{?i\}?/g, 'ᵢ');
  s = s.replace(/_\{?k\}?/g, 'ₖ');
  s = s.replace(/[{}]/g, '');
  s = s.replace(/\\/g, '');
  s = s.replace(/\s+/g, ' ').trim();

  if (s.length > 44) {
    const firstPart = s.split(',')[0]?.trim();
    if (firstPart && firstPart.length >= 6 && firstPart.length <= 44) {
      return firstPart;
    }
    return `${s.slice(0, 41).trim()}…`;
  }
  return s;
}

export function tokenizeText(text: string): string[] {
  if (!text) return [];
  const cleaned = text
    .toLowerCase()
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\\(?:mathbf|mathbb|mathrm|text|frac|sqrt|sum|int|qquad|quad)/g, ' ')
    .replace(/[–—]/g, ' ')
    .replace(/[^a-z0-9_+-]+/g, ' ');

  const rawTokens = cleaned.split(/\s+/);
  const out: string[] = [];
  for (const tok of rawTokens) {
    const t = tok.replace(/^[_+-]+|[_+-]+$/g, '');
    if (t.length < 2) continue;
    if (/^\d+$/.test(t) && t.length <= 2) continue;
    if (STOPWORDS.has(t)) continue;
    out.push(t);
  }
  return out;
}

export function extractNoteMetadata(note: IndexableNote): NoteExtractedMetadata {
  const content = note.content || '';

  // 1. Extract [[wikilinks]] (supporting [[Target|Alias]] and [[Target#Heading]])
  const wikilinks: string[] = [];
  const seenLinks = new Set<string>();
  const wikiRe = /\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]/g;
  let match: RegExpExecArray | null;
  while ((match = wikiRe.exec(content)) !== null) {
    const target = match[1].trim();
    const key = normalizeKey(target);
    if (target && key && !seenLinks.has(key)) {
      seenLinks.add(key);
      wikilinks.push(target);
    }
  }

  // 2. Extract # Headings (levels 1-3)
  const headings: ExtractedHeading[] = [];
  const headingRe = /^(#{1,3})\s+(.+?)\s*#*$/gm;
  while ((match = headingRe.exec(content)) !== null) {
    const text = match[2].replace(/\*\*/g, '').replace(/`/g, '').trim();
    if (text) {
      headings.push({ level: match[1].length, text });
    }
  }

  // 3. Extract $$block$$ and $inline$ LaTeX formulas
  const formulas: string[] = [];
  const seenFormulas = new Set<string>();
  const pushFormula = (f: string) => {
    const trimmed = f.trim();
    if (!trimmed || trimmed.length < 2) return;
    if (!seenFormulas.has(trimmed)) {
      seenFormulas.add(trimmed);
      formulas.push(trimmed);
    }
  };

  if (note.formulaLatex) {
    pushFormula(note.formulaLatex);
  }

  const blockMathRe = /\$\$([\s\S]+?)\$\$/g;
  const contentWithoutBlock = content.replace(blockMathRe, (_full, inner: string) => {
    pushFormula(inner);
    return ' ';
  });

  const inlineMathRe = /\$([^\n$]{2,120}?)\$/g;
  while ((match = inlineMathRe.exec(contentWithoutBlock)) !== null) {
    const candidate = match[1].trim();
    // Skip currency-like values such as "$100"
    if (/^\d+(?:[.,]\d+)?$/.test(candidate)) continue;
    pushFormula(candidate);
  }

  // 4. Extract **bold concepts**
  const boldTerms: string[] = [];
  const seenBold = new Set<string>();
  const boldRe = /\*\*([^*]{2,48})\*\*/g;
  while ((match = boldRe.exec(content)) !== null) {
    const term = match[1].trim();
    const key = normalizeKey(term);
    if (term && key.length >= 3 && !seenBold.has(key) && !/^\d/.test(term)) {
      seenBold.add(key);
      boldTerms.push(term);
    }
  }

  // 5. Extract ranked concept keywords
  const freq = new Map<string, number>();
  const titleTokens = tokenizeText(stripLeadingIndex(note.title));
  const headingTokens = tokenizeText(headings.map((h) => h.text).join(' '));
  const boldTokens = tokenizeText(boldTerms.join(' '));
  const bodyTokens = tokenizeText(content);

  for (const t of titleTokens) freq.set(t, (freq.get(t) || 0) + 4);
  for (const t of headingTokens) freq.set(t, (freq.get(t) || 0) + 2.5);
  for (const t of boldTokens) freq.set(t, (freq.get(t) || 0) + 2);
  for (const t of bodyTokens) freq.set(t, (freq.get(t) || 0) + 1);

  const keywords = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 14)
    .map(([term]) => term);

  const primaryFormula = formulas[0] || '';
  const prettyEquation = primaryFormula
    ? prettyLatex(primaryFormula)
    : headings[0]?.text
      ? headings[0].text.slice(0, 32)
      : stripLeadingIndex(note.title).slice(0, 32);

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;

  return {
    wikilinks,
    headings,
    formulas,
    prettyEquation,
    boldTerms,
    keywords,
    wordCount,
  };
}

function makeShortLabel(label: string): string {
  const clean = stripLeadingIndex(label);
  const lower = clean.toLowerCase();
  if (lower.includes('singular value decomposition')) return 'SVD';
  if (lower.includes('principal component analysis')) return 'PCA';
  if (lower.startsWith('lora')) return 'LoRA';
  if (lower.includes('eigenvalues')) return 'Eigenvalues';
  if (lower.includes('projectile motion')) return 'Projectile Motion';
  if (lower.includes('lagrangian mechanics')) return 'Lagrangian';
  if (lower.includes('backpropagation')) return 'Backprop';
  if (clean.length <= 20) return clean;
  // Prefer text before colon or ampersand if crisp
  const beforeColon = clean.split(/[:—–]/)[0]?.trim();
  if (beforeColon && beforeColon.length >= 4 && beforeColon.length <= 20) return beforeColon;
  return `${clean.slice(0, 18).trim()}…`;
}

function makeAcronym(title: string): string {
  const words = stripLeadingIndex(title)
    .split(/[^a-zA-Z0-9]+/)
    .filter((w) => w.length > 0 && !['of', 'and', 'the', 'for', 'in', 'to', 'on', 'with'].includes(w.toLowerCase()));
  if (words.length < 2 || words.length > 5) return '';
  return words.map((w) => w[0].toLowerCase()).join('');
}

function classifyEdgeType(
  sourceContent: string,
  targetLabel: string,
  sourceFolder: string,
  targetFolder: string,
  hint?: VaultEdgeType
): { type: VaultEdgeType; reason: string } {
  const lowerContent = sourceContent.toLowerCase();
  const lowerTarget = normalizeKey(targetLabel);

  // 1. Strong target-level semantics first (prevents unrelated words nearby from overriding)
  if (/\b(vector space|orthogonal|orthogonality|eigenvalue|eigenvector|basis|gradient descent|calculus|linear map)\b/.test(lowerTarget)) {
    return { type: 'Prerequisite', reason: 'Foundational concept dependency' };
  }
  if (/\b(pca|principal component|lora|fine-tuning|adaptation|compression|neural|backprop|optimization|application)\b/.test(lowerTarget)) {
    return { type: 'Applies to', reason: 'Applied concept or downstream method' };
  }
  if (/\b(theorem|proof|lemma|corollary|spectral|eckart|low-rank|approximation|lagrangian|symmetric)\b/.test(lowerTarget)) {
    return { type: 'Derived from', reason: 'Mathematical derivation / theorem link' };
  }

  // 2. Inspect tight surrounding sentence window around exact mention of targetLabel
  let context = '';
  const words = lowerTarget.split(' ').filter((w) => w.length >= 3);
  for (const probe of [lowerTarget, ...words]) {
    if (!probe) continue;
    const idx = lowerContent.indexOf(probe);
    if (idx >= 0) {
      context = lowerContent.slice(Math.max(0, idx - 65), Math.min(lowerContent.length, idx + 85));
      break;
    }
  }

  if (/\b(prerequisite|requires|depends on|foundation|built on|based on)\b/.test(context)) {
    return { type: 'Prerequisite', reason: 'Foundational concept dependency' };
  }
  if (/\b(backbone|behind|applied to|used in|fine-tuning|compression|adaptation|application)\b/.test(context)) {
    return { type: 'Applies to', reason: 'Applied concept or downstream method' };
  }
  if (/\b(deriv|theorem|proof|yields|eliminating|follows from|approximation|truncat)\b/.test(context)) {
    return { type: 'Derived from', reason: 'Mathematical derivation / theorem link' };
  }
  if (hint) {
    return { type: hint, reason: 'Structural link' };
  }
  if (sourceFolder !== targetFolder) {
    return { type: 'Applies to', reason: 'Cross-domain transfer' };
  }
  return { type: 'Related to', reason: 'Shared conceptual context' };
}

function resolveTargetToNote(
  target: string,
  notes: IndexableNote[],
  noteKeyMap: Map<string, IndexableNote>
): IndexableNote | undefined {
  const norm = normalizeKey(target);
  if (!norm) return undefined;

  const exact = noteKeyMap.get(norm);
  if (exact) return exact;

  // Check acronym or containment
  const targetTokens = new Set(tokenizeText(norm));
  let bestMatch: IndexableNote | undefined;
  let bestScore = 0;

  for (const n of notes) {
    const nNorm = normalizeKey(n.title);
    if (nNorm.includes(norm) || norm.includes(nNorm)) {
      const score = Math.min(nNorm.length, norm.length) / Math.max(nNorm.length, norm.length);
      if (score > bestScore && score >= 0.42) {
        bestScore = score;
        bestMatch = n;
      }
      continue;
    }
    const nTokens = tokenizeText(nNorm);
    if (nTokens.length === 0 || targetTokens.size === 0) continue;
    let overlap = 0;
    for (const t of nTokens) {
      if (targetTokens.has(t)) overlap++;
    }
    // Strong single-token match for distinctive terms like "lora", "svd", "eigenvalues", "projectile"
    const jaccard = overlap / (nTokens.length + targetTokens.size - overlap);
    if (overlap >= 1 && (jaccard >= 0.34 || (overlap >= 1 && targetTokens.size <= 2 && nTokens[0] === [...targetTokens][0]))) {
      const score = jaccard + overlap * 0.12;
      if (score > bestScore) {
        bestScore = score;
        bestMatch = n;
      }
    }
  }
  return bestMatch;
}

function computeDeterministicLayouts(
  nodes: VaultGraphNode[],
  edges: VaultGraphEdge[],
  clusters: VaultGraphCluster[]
): void {
  const n = nodes.length;
  if (n === 0) return;

  if (n === 1) {
    nodes[0].fx = 0.5;
    nodes[0].fy = 0.5;
    nodes[0].hx = 0.5;
    nodes[0].hy = 0.5;
    return;
  }

  // ─── 1. Deterministic Force-Cluster Layout (fx, fy) ──────────────────────
  const clusterIndex = new Map<string, number>();
  clusters.forEach((c, idx) => clusterIndex.set(c.name, idx));

  const clusterCount = Math.max(1, clusters.length);
  const centroids = clusters.map((_, idx) => {
    if (clusterCount === 1) return { x: 0, y: 0 };
    if (clusterCount === 2) return { x: idx === 0 ? -0.9 : 0.9, y: 0 };
    const angle = (idx / clusterCount) * Math.PI * 2 - Math.PI / 2;
    const rx = 1.15;
    const ry = 0.85;
    return { x: Math.cos(angle) * rx, y: Math.sin(angle) * ry };
  });

  const posX = new Float64Array(n);
  const posY = new Float64Array(n);
  const velX = new Float64Array(n);
  const velY = new Float64Array(n);
  const idToIdx = new Map<string, number>();

  nodes.forEach((node, idx) => {
    idToIdx.set(node.id, idx);
    const cIdx = clusterIndex.get(node.cluster) ?? 0;
    const center = centroids[cIdx] || { x: 0, y: 0 };
    const h = hashString(node.id);
    const angle = ((h % 3600) / 3600) * Math.PI * 2;
    const radius = node.kind === 'note' ? 0.18 + ((h >> 8) % 100) / 360 : 0.35 + ((h >> 12) % 100) / 280;
    posX[idx] = center.x + Math.cos(angle) * radius;
    posY[idx] = center.y + Math.sin(angle) * radius;
  });

  const edgePairs: Array<{ a: number; b: number; weight: number }> = [];
  for (const e of edges) {
    const a = idToIdx.get(e.from);
    const b = idToIdx.get(e.to);
    if (a !== undefined && b !== undefined && a !== b) {
      edgePairs.push({ a, b, weight: e.weight });
    }
  }

  const iterations = Math.min(110, Math.max(65, 140 - Math.floor(n / 2)));
  const repulsion = 0.14;
  const idealDist = n > 24 ? 0.42 : 0.56;

  for (let iter = 0; iter < iterations; iter++) {
    const cooling = 1 - iter / (iterations + 15);

    // Pairwise repulsion
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        let dx = posX[i] - posX[j];
        let dy = posY[i] - posY[j];
        let distSq = dx * dx + dy * dy;
        if (distSq < 0.0004) {
          const angle = ((i * 73 + j * 31) % 360) * (Math.PI / 180);
          dx = Math.cos(angle) * 0.02;
          dy = Math.sin(angle) * 0.02;
          distSq = 0.0004;
        }
        const dist = Math.sqrt(distSq);
        const sameCluster = nodes[i].cluster === nodes[j].cluster;
        const force = (repulsion * (sameCluster ? 0.92 : 1.18)) / distSq;
        const fx = (dx / dist) * Math.min(force, 0.35);
        const fy = (dy / dist) * Math.min(force, 0.35);
        velX[i] += fx;
        velY[i] += fy;
        velX[j] -= fx;
        velY[j] -= fy;
      }
    }

    // Spring attraction along edges
    for (const ep of edgePairs) {
      const dx = posX[ep.b] - posX[ep.a];
      const dy = posY[ep.b] - posY[ep.a];
      const dist = Math.sqrt(dx * dx + dy * dy) || 0.001;
      const stretch = dist - idealDist;
      const strength = 0.045 * Math.min(2, ep.weight);
      const fx = (dx / dist) * stretch * strength;
      const fy = (dy / dist) * stretch * strength;
      velX[ep.a] += fx;
      velY[ep.a] += fy;
      velX[ep.b] -= fx;
      velY[ep.b] -= fy;
    }

    // Gentle cluster centroid pull + global centering
    for (let i = 0; i < n; i++) {
      const cIdx = clusterIndex.get(nodes[i].cluster) ?? 0;
      const center = centroids[cIdx] || { x: 0, y: 0 };
      const pull = nodes[i].kind === 'note' ? 0.032 : 0.022;
      velX[i] += (center.x - posX[i]) * pull - posX[i] * 0.008;
      velY[i] += (center.y - posY[i]) * pull - posY[i] * 0.008;

      velX[i] *= 0.72;
      velY[i] *= 0.72;

      const step = Math.hypot(velX[i], velY[i]);
      const maxStep = 0.16 * cooling;
      if (step > maxStep && step > 0) {
        velX[i] = (velX[i] / step) * maxStep;
        velY[i] = (velY[i] / step) * maxStep;
      }

      posX[i] += velX[i];
      posY[i] += velY[i];
    }
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    if (posX[i] < minX) minX = posX[i];
    if (posX[i] > maxX) maxX = posX[i];
    if (posY[i] < minY) minY = posY[i];
    if (posY[i] > maxY) maxY = posY[i];
  }

  const spanX = Math.max(0.001, maxX - minX);
  const spanY = Math.max(0.001, maxY - minY);
  const padX = 0.11;
  const padY = 0.14;

  for (let i = 0; i < n; i++) {
    nodes[i].fx = padX + ((posX[i] - minX) / spanX) * (1 - padX * 2);
    nodes[i].fy = padY + ((posY[i] - minY) / spanY) * (1 - padY * 2);
  }

  // ─── 2. Deterministic Hierarchical Mind-Map Layout (hx, hy) ──────────────
  // Assign columns based on conceptual flow:
  // Col 0: Foundations (Prerequisite sources / root concepts)
  // Col 1: Core Vault Notes (primary hubs)
  // Col 2: Derived Concepts / Secondary Notes
  // Col 3: Applied Methods / Leaf Concepts
  const prereqOut = new Map<string, number>();
  const prereqIn = new Map<string, number>();
  const appliesIn = new Map<string, number>();
  const derivedIn = new Map<string, number>();

  for (const e of edges) {
    if (e.type === 'Prerequisite') {
      prereqOut.set(e.from, (prereqOut.get(e.from) || 0) + 1);
      prereqIn.set(e.to, (prereqIn.get(e.to) || 0) + 1);
    } else if (e.type === 'Applies to') {
      appliesIn.set(e.to, (appliesIn.get(e.to) || 0) + 1);
    } else if (e.type === 'Derived from') {
      derivedIn.set(e.to, (derivedIn.get(e.to) || 0) + 1);
    }
  }

  const columns: VaultGraphNode[][] = [[], [], [], []];
  for (const node of nodes) {
    const pOut = prereqOut.get(node.id) || 0;
    const pIn = prereqIn.get(node.id) || 0;
    const aIn = appliesIn.get(node.id) || 0;
    const dIn = derivedIn.get(node.id) || 0;

    let col: number;
    if (pOut > 0 && pIn === 0 && aIn === 0) {
      col = 0;
    } else if (aIn > 0 && pOut === 0) {
      col = 3;
    } else if (node.kind === 'concept' && (dIn > 0 || pIn > 0)) {
      col = 2;
    } else if (node.kind === 'note') {
      col = pIn > 0 ? 1 : pOut > 0 ? 0 : 1;
    } else {
      col = 2;
    }
    columns[col].push(node);
  }

  // Rebalance if all nodes collapsed into 1-2 columns (e.g. brand-new flat vault)
  const nonEmptyCols = columns.filter((c) => c.length > 0);
  if (nonEmptyCols.length <= 1 && nodes.length >= 3) {
    columns[0] = [];
    columns[1] = [];
    columns[2] = [];
    columns[3] = [];
    const sorted = [...nodes].sort((a, b) => b.degree - a.degree || a.label.localeCompare(b.label));
    sorted.forEach((node, i) => {
      if (i === 0) columns[0].push(node);
      else if (node.kind === 'note') columns[1].push(node);
      else columns[2].push(node);
    });
  }

  const activeCols = columns.filter((c) => c.length > 0);
  const colCount = activeCols.length;

  activeCols.forEach((colNodes, cIdx) => {
    // Group nodes vertically by cluster so horizontal branches stay tidy
    colNodes.sort((a, b) => {
      const ca = clusterIndex.get(a.cluster) ?? 0;
      const cb = clusterIndex.get(b.cluster) ?? 0;
      if (ca !== cb) return ca - cb;
      if (b.degree !== a.degree) return b.degree - a.degree;
      return a.label.localeCompare(b.label);
    });

    const hx = colCount === 1 ? 0.5 : 0.12 + (cIdx / (colCount - 1)) * 0.76;
    const count = colNodes.length;
    colNodes.forEach((node, rIdx) => {
      const hy = count === 1 ? 0.5 : 0.14 + (rIdx / (count - 1)) * 0.72;
      // Subtle deterministic stagger when columns are tall
      const stagger = count > 6 ? ((rIdx % 2 === 0 ? -1 : 1) * 0.018) : 0;
      node.hx = Math.min(0.92, Math.max(0.08, hx + stagger));
      node.hy = hy;
    });
  });
}

export function buildVaultGraph(notes: IndexableNote[]): VaultGraphData {
  if (!notes || notes.length === 0) {
    return { nodes: [], edges: [], clusters: [] };
  }

  const metaById = new Map<string, NoteExtractedMetadata>();
  const noteKeyMap = new Map<string, IndexableNote>();

  for (const note of notes) {
    metaById.set(note.id, extractNoteMetadata(note));
    const norm = normalizeKey(note.title);
    if (norm) noteKeyMap.set(norm, note);
    const rawLower = note.title.trim().toLowerCase();
    if (rawLower) noteKeyMap.set(rawLower, note);
  }

  const nodesMap = new Map<string, VaultGraphNode>();
  const conceptKeyToId = new Map<string, string>();

  // 1. Add primary note nodes
  for (const note of notes) {
    const meta = metaById.get(note.id)!;
    const cluster = (note.folder || 'General').trim() || 'General';
    const label = stripLeadingIndex(note.title) || note.title;
    const masteryBase = 58 + (hashString(note.id) % 34);
    const mastery = Math.min(98, Math.round(masteryBase + Math.min(8, meta.formulas.length * 2)));

    nodesMap.set(note.id, {
      id: note.id,
      label,
      short: makeShortLabel(label),
      cluster,
      mastery,
      eq: meta.prettyEquation,
      noteId: note.id,
      kind: 'note',
      headings: meta.headings.map((h) => h.text),
      formulas: meta.formulas,
      keywords: meta.keywords,
      wikilinks: meta.wikilinks,
      degree: 0,
      fx: 0.5,
      fy: 0.5,
      hx: 0.5,
      hy: 0.5,
      r: 6.5,
    });
    conceptKeyToId.set(normalizeKey(label), note.id);
  }

  const edgesMap = new Map<string, VaultGraphEdge>();
  const edgePriority: Record<VaultEdgeType, number> = {
    Prerequisite: 4,
    'Derived from': 3,
    'Applies to': 2,
    'Related to': 1,
  };

  const addEdge = (
    from: string,
    to: string,
    type: VaultEdgeType,
    weight: number,
    reason?: string
  ) => {
    if (!from || !to || from === to) return;
    if (!nodesMap.has(from) || !nodesMap.has(to)) return;

    // Orient Prerequisite edges so foundational concept points to dependent note
    const pairKey = from < to ? `${from}::${to}` : `${to}::${from}`;
    const existing = edgesMap.get(pairKey);
    if (existing) {
      if (
        weight > existing.weight ||
        (weight === existing.weight && edgePriority[type] > edgePriority[existing.type])
      ) {
        edgesMap.set(pairKey, { id: pairKey, from, to, type, weight, reason });
      }
      return;
    }
    edgesMap.set(pairKey, { id: pairKey, from, to, type, weight, reason });
  };

  const maxVirtualConcepts = notes.length > 25 ? 20 : 32;
  let virtualConceptCount = 0;

  const ensureConceptNode = (
    label: string,
    cluster: string,
    eqHint?: string
  ): string | null => {
    const norm = normalizeKey(label);
    if (!norm) return null;
    const existingId = conceptKeyToId.get(norm);
    if (existingId) return existingId;

    if (virtualConceptCount >= maxVirtualConcepts) return null;
    virtualConceptCount++;

    const id = `concept:${slugifyId(label)}`;
    if (!nodesMap.has(id)) {
      nodesMap.set(id, {
        id,
        label: label.trim(),
        short: makeShortLabel(label),
        cluster,
        mastery: 55 + (hashString(id) % 38),
        eq: eqHint ? prettyLatex(eqHint) : label.trim(),
        kind: 'concept',
        headings: [],
        formulas: eqHint ? [eqHint] : [],
        keywords: tokenizeText(label),
        wikilinks: [],
        degree: 0,
        fx: 0.5,
        fy: 0.5,
        hx: 0.5,
        hy: 0.5,
        r: 4.8,
      });
    }
    conceptKeyToId.set(norm, id);
    return id;
  };

  // 2. Wire explicit [[wikilinks]] and note.backlinks
  for (const note of notes) {
    const meta = metaById.get(note.id)!;
    const cluster = (note.folder || 'General').trim() || 'General';
    const explicitTargets = [...meta.wikilinks, ...(note.backlinks || [])];
    const seenTargets = new Set<string>();

    for (const rawTarget of explicitTargets) {
      const norm = normalizeKey(rawTarget);
      if (!norm || seenTargets.has(norm)) continue;
      seenTargets.add(norm);

      const resolvedNote = resolveTargetToNote(rawTarget, notes, noteKeyMap);
      if (resolvedNote && resolvedNote.id !== note.id) {
        const cls = classifyEdgeType(
          note.content,
          rawTarget,
          cluster,
          resolvedNote.folder || 'General'
        );
        if (cls.type === 'Prerequisite') {
          addEdge(resolvedNote.id, note.id, 'Prerequisite', 1.6, cls.reason);
        } else {
          addEdge(note.id, resolvedNote.id, cls.type, 1.5, cls.reason);
        }
      } else if (!resolvedNote) {
        const conceptId = ensureConceptNode(rawTarget, cluster);
        if (conceptId) {
          const cls = classifyEdgeType(note.content, rawTarget, cluster, cluster);
          if (cls.type === 'Prerequisite') {
            addEdge(conceptId, note.id, 'Prerequisite', 1.35, cls.reason);
          } else {
            addEdge(note.id, conceptId, cls.type, 1.3, cls.reason);
          }
        }
      }
    }
  }

  // 3. For smaller vaults, promote rich ## Subheadings as derived concept nodes
  if (notes.length <= 10) {
    for (const note of notes) {
      const meta = metaById.get(note.id)!;
      const cluster = (note.folder || 'General').trim() || 'General';
      let addedForNote = 0;
      for (const h of meta.headings) {
        if (h.level < 2 || addedForNote >= 2) continue;
        const norm = normalizeKey(h.text);
        if (!norm || norm.length < 5 || GENERIC_HEADINGS.has(norm)) continue;
        if (conceptKeyToId.has(norm)) continue;

        const eqHint = meta.formulas[addedForNote + 1] || meta.formulas[0];
        const conceptId = ensureConceptNode(h.text, cluster, eqHint);
        if (conceptId) {
          addEdge(note.id, conceptId, 'Derived from', 1.15, `Section heading in ${stripLeadingIndex(note.title)}`);
          addedForNote++;
        }
      }
    }
  }

  // 4. Cross-note title / concept mentions & shared IDF keywords
  const docFreq = new Map<string, number>();
  for (const note of notes) {
    const uniqueKw = new Set(metaById.get(note.id)!.keywords);
    for (const kw of uniqueKw) {
      docFreq.set(kw, (docFreq.get(kw) || 0) + 1);
    }
  }

  for (let i = 0; i < notes.length; i++) {
    const a = notes[i];
    const metaA = metaById.get(a.id)!;
    const contentALower = a.content.toLowerCase();
    let implicitEdgesForA = 0;

    for (let j = i + 1; j < notes.length; j++) {
      const b = notes[j];
      const metaB = metaById.get(b.id)!;
      const contentBLower = b.content.toLowerCase();
      const pairKey = a.id < b.id ? `${a.id}::${b.id}` : `${b.id}::${a.id}`;
      if (edgesMap.has(pairKey)) continue;

      const shortA = makeShortLabel(a.title).toLowerCase();
      const shortB = makeShortLabel(b.title).toLowerCase();

      // Direct title/acronym mention
      const aMentionsB = shortB.length >= 3 && contentALower.includes(shortB);
      const bMentionsA = shortA.length >= 3 && contentBLower.includes(shortA);

      if (aMentionsB || bMentionsA) {
        const cls = aMentionsB
          ? classifyEdgeType(a.content, b.title, a.folder, b.folder)
          : classifyEdgeType(b.content, a.title, b.folder, a.folder);
        if (aMentionsB) {
          addEdge(cls.type === 'Prerequisite' ? b.id : a.id, cls.type === 'Prerequisite' ? a.id : b.id, cls.type, 1.25, 'Direct note mention');
        } else {
          addEdge(cls.type === 'Prerequisite' ? a.id : b.id, cls.type === 'Prerequisite' ? b.id : a.id, cls.type, 1.25, 'Direct note mention');
        }
        continue;
      }

      // Shared distinctive concept keywords
      if (implicitEdgesForA >= 3) continue;
      const setB = new Set(metaB.keywords);
      const shared: string[] = [];
      let weightedOverlap = 0;
      for (const kw of metaA.keywords) {
        if (setB.has(kw)) {
          shared.push(kw);
          const df = docFreq.get(kw) || 1;
          weightedOverlap += Math.log(1 + notes.length / df);
        }
      }

      if (shared.length >= 2 && weightedOverlap >= 1.1) {
        addEdge(
          a.id,
          b.id,
          'Related to',
          Math.min(1.1, 0.55 + shared.length * 0.14),
          `Shared concepts: ${shared.slice(0, 3).join(', ')}`
        );
        implicitEdgesForA++;
      }
    }
  }

  // 5. Compute degrees, radius scaling, clusters & layouts
  const edges = Array.from(edgesMap.values());
  const degreeMap = new Map<string, number>();
  for (const e of edges) {
    degreeMap.set(e.from, (degreeMap.get(e.from) || 0) + 1);
    degreeMap.set(e.to, (degreeMap.get(e.to) || 0) + 1);
  }

  const nodes = Array.from(nodesMap.values());
  const clusterCounts = new Map<string, number>();

  for (const node of nodes) {
    const deg = degreeMap.get(node.id) || 0;
    node.degree = deg;
    node.r = node.kind === 'note'
      ? Math.min(9.5, 5.8 + Math.sqrt(deg) * 1.15)
      : Math.min(7.0, 4.3 + Math.sqrt(deg) * 0.85);
    clusterCounts.set(node.cluster, (clusterCounts.get(node.cluster) || 0) + 1);
  }

  const clusters: VaultGraphCluster[] = Array.from(clusterCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name, count], idx) => ({
      name,
      count,
      colorIndex: idx,
    }));

  computeDeterministicLayouts(nodes, edges, clusters);

  return { nodes, edges, clusters };
}

// ─── Ultra-Fast BM25 Full-Text Index & Client-Side Search Fallback ──────────

export function buildBm25Index(notes: IndexableNote[]): SerializedBm25Index {
  const docs: SerializedBm25Doc[] = [];
  const docFreqs: Record<string, number> = {};
  let totalLength = 0;

  for (const note of notes) {
    const meta = extractNoteMetadata(note);
    const acronym = makeAcronym(note.title);
    const headingsText = [acronym, ...meta.headings.map((h) => h.text)].filter(Boolean).join(' ');
    const formulasText = meta.formulas.join(' ');
    const formulaPreview = meta.formulas[0] ? prettyLatex(meta.formulas[0]) : '';

    const termFreqs: Record<string, number> = {};
    const addWeighted = (tokens: string[], weight: number) => {
      for (const tok of tokens) {
        termFreqs[tok] = (termFreqs[tok] || 0) + weight;
      }
    };

    addWeighted(tokenizeText(note.title), 3.5);
    if (acronym.length >= 2) {
      termFreqs[acronym] = (termFreqs[acronym] || 0) + 4.0;
    }
    addWeighted(tokenizeText(note.folder), 1.6);
    addWeighted(tokenizeText(headingsText), 2.2);
    addWeighted(tokenizeText(formulasText), 1.8);
    addWeighted(tokenizeText(note.content), 1.0);

    let docLength = 0;
    for (const term of Object.keys(termFreqs)) {
      docLength += termFreqs[term];
      docFreqs[term] = (docFreqs[term] || 0) + 1;
    }
    totalLength += docLength;

    docs.push({
      id: note.id,
      title: note.title,
      folder: note.folder,
      headingsText,
      formulasText,
      formulaPreview,
      contentPreview: note.content.slice(0, 240).replace(/\s+/g, ' ').trim(),
      content: note.content,
      termFreqs,
      docLength,
    });
  }

  return {
    version: 1,
    builtAt: Date.now(),
    avgDocLength: docs.length > 0 ? totalLength / docs.length : 1,
    docCount: docs.length,
    docFreqs,
    docs,
  };
}

export function extractSnippet(content: string, queryTerms: string[], rawQuery: string): string {
  const flat = content
    .replace(/^#+\s*/gm, '')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!flat) return '';

  const lower = flat.toLowerCase();
  const qLower = rawQuery.trim().toLowerCase();

  let bestPos = qLower.length >= 2 ? lower.indexOf(qLower) : -1;
  if (bestPos < 0) {
    for (const term of queryTerms) {
      const idx = lower.indexOf(term);
      if (idx >= 0) {
        bestPos = idx;
        break;
      }
    }
  }

  if (bestPos < 0) {
    return flat.length > 140 ? `${flat.slice(0, 137).trim()}…` : flat;
  }

  const start = Math.max(0, bestPos - 48);
  const end = Math.min(flat.length, bestPos + 108);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < flat.length ? '…' : '';
  return `${prefix}${flat.slice(start, end).trim()}${suffix}`;
}

export function searchBm25Index(
  index: SerializedBm25Index,
  query: string,
  limit = 12,
  folderFilter?: string
): VaultSearchHit[] {
  const trimmed = query.trim();
  const docs = folderFilter
    ? index.docs.filter((d) => d.folder.toLowerCase() === folderFilter.toLowerCase())
    : index.docs;

  if (!trimmed) {
    return docs.slice(0, limit).map((d) => ({
      id: d.id,
      noteId: d.id,
      title: d.title,
      folder: d.folder,
      score: 1,
      snippet: extractSnippet(d.content, [], ''),
      matchedTerms: [],
      formulaPreview: d.formulaPreview || undefined,
    }));
  }

  const qLower = trimmed.toLowerCase();
  const queryTerms = Array.from(new Set(tokenizeText(trimmed)));
  const k1 = 1.5;
  const b = 0.75;
  const N = Math.max(1, index.docCount);
  const avgDl = Math.max(1, index.avgDocLength);

  const scored: VaultSearchHit[] = [];

  for (const doc of docs) {
    let score = 0;
    const matched = new Set<string>();

    // Exact BM25 term + prefix match
    for (const qt of queryTerms) {
      let tf = doc.termFreqs[qt] || 0;
      let matchMultiplier = 1.0;

      if (tf === 0 && qt.length >= 2) {
        // Prefix fallback for instant as-you-type search
        for (const [docTerm, docTf] of Object.entries(doc.termFreqs)) {
          if (docTerm.startsWith(qt)) {
            tf += docTf * 0.72;
            matchMultiplier = 0.85;
            break;
          }
        }
      }

      if (tf > 0) {
        matched.add(qt);
        const df = index.docFreqs[qt] || 1;
        const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
        const bm25 = (idf * tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (doc.docLength / avgDl)));
        score += bm25 * matchMultiplier;
      }
    }

    // Substring / exact phrase / LaTeX formula boost
    const titleLower = doc.title.toLowerCase();
    const folderLower = doc.folder.toLowerCase();
    const formulasLower = doc.formulasText.toLowerCase();
    const contentLower = doc.content.toLowerCase();

    if (titleLower.includes(qLower)) {
      score += 6.5;
      matched.add(qLower);
    } else if (folderLower.includes(qLower)) {
      score += 3.0;
      matched.add(qLower);
    }

    if (formulasLower.includes(qLower)) {
      score += 4.2;
      matched.add(qLower);
    } else if (contentLower.includes(qLower)) {
      score += 2.4;
      matched.add(qLower);
    }

    if (score > 0) {
      scored.push({
        id: doc.id,
        noteId: doc.id,
        title: doc.title,
        folder: doc.folder,
        score: Number(score.toFixed(3)),
        snippet: extractSnippet(doc.content, queryTerms, trimmed),
        matchedTerms: Array.from(matched),
        formulaPreview: doc.formulaPreview || undefined,
      });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
  return scored.slice(0, limit);
}

export function searchVaultNotes(
  notes: IndexableNote[],
  query: string,
  limit = 12,
  folderFilter?: string
): VaultSearchHit[] {
  const index = buildBm25Index(notes);
  return searchBm25Index(index, query, limit, folderFilter);
}
