import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  EditorContent,
  Node,
  NodeViewContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  mergeAttributes,
  useEditor,
  type Editor,
  type JSONContent,
  type NodeViewProps,
} from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { TextSelection } from '@tiptap/pm/state';
import {
  BarChart3,
  BookOpen,
  Calculator,
  Check,
  CheckSquare,
  Code2,
  Copy,
  Heading2,
  Loader2,
  Minus,
  Sigma,
  SlidersHorizontal,
  Sparkles,
  Table,
  Trash2,
  TrendingUp,
  Waves,
  X,
} from 'lucide-react';
import {
  convertExpressionToLatex,
  detectMathAtCursor,
  extractMathPhraseAtCursor,
  getAlternateGroupings,
  type MathMatch,
  type MathSuggestion,
} from '../lib/mathParser';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { MathBlock } from './MathText';
import {
  AutomataArtifact,
  BayesArtifact,
  BioArtifact,
  BodeArtifact,
  CalculusArtifact,
  ChemArtifact,
  CircuitArtifact,
  ComplexArtifact,
  ComputeCellArtifact,
  DiagramArtifact,
  FourierArtifact,
  FunctionPlotArtifact,
  GraphAlgoArtifact,
  MatrixArtifact,
  MohrArtifact,
  OdeArtifact,
  OpticsArtifact,
  PidArtifact,
  ProbabilityArtifact,
  ProjectileArtifact,
  QuantumArtifact,
  RegressionArtifact,
  SolverArtifact,
  StatsArtifact,
  Surface3DArtifact,
  SvdArtifact,
  ThermoArtifact,
  TitrationArtifact,
  TruthTableArtifact,
  UnitsArtifact,
  VectorFieldArtifact,
} from './Artifacts';

/* -------------------------------------------------------------------------- */
/*  Markdown <-> TipTap JSON Round-Trip Conversion                            */
/* -------------------------------------------------------------------------- */

function parseInlineMarkdown(text: string): JSONContent[] {
  if (!text) return [];

  const nodes: JSONContent[] = [];
  // Matches inline math ($...$), bold (**...**), inline code (`...`), or italic (*...*)
  const tokenRe = /(\$[^$\n]+\$|\*\*[^*\n]+\*\*|`[^`\n]+`|\*[^*\n]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      const plain = text.slice(lastIndex, match.index);
      if (plain) nodes.push({ type: 'text', text: plain });
    }

    const token = match[0];
    if (token.startsWith('$') && token.endsWith('$') && token.length > 2) {
      nodes.push({
        type: 'inlineMath',
        attrs: { latex: token.slice(1, -1) },
      });
    } else if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      const inner = token.slice(2, -2);
      if (inner) {
        nodes.push({
          type: 'text',
          text: inner,
          marks: [{ type: 'bold' }],
        });
      }
    } else if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      const inner = token.slice(1, -1);
      if (inner) {
        nodes.push({
          type: 'text',
          text: inner,
          marks: [{ type: 'code' }],
        });
      }
    } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      const inner = token.slice(1, -1);
      if (inner) {
        nodes.push({
          type: 'text',
          text: inner,
          marks: [{ type: 'italic' }],
        });
      }
    } else if (token) {
      nodes.push({ type: 'text', text: token });
    }

    lastIndex = tokenRe.lastIndex;
  }

  if (lastIndex < text.length) {
    const tail = text.slice(lastIndex);
    if (tail) nodes.push({ type: 'text', text: tail });
  }

  return nodes;
}

export function markdownToTiptapDoc(markdown: string): JSONContent {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const content: JSONContent[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // 1. Embedded Interactive Artifact directive: :::artifact <kind> [optional expr]
    const artifactMatch = trimmed.match(/^:::artifact\s+(projectile|svd|plot|diagram|compute|fourier|prob|matrix|calc|circuit|chem|regress|complex|surface3d|vectorfield|quantum|optics|algo|solve|units|truth|stats|ode|thermo|bode|dna|pid|titration|bayes|automata|mohr)(?:\s+(.+))?$/i);
    if (artifactMatch) {
      content.push({
        type: 'artifactBlock',
        attrs: {
          artifactType: artifactMatch[1].toLowerCase() as
            | 'projectile'
            | 'svd'
            | 'plot'
            | 'diagram'
            | 'compute'
            | 'fourier'
            | 'prob'
            | 'matrix'
            | 'calc'
            | 'circuit'
            | 'chem'
            | 'regress'
            | 'complex'
            | 'surface3d'
            | 'vectorfield'
            | 'quantum'
            | 'optics'
            | 'algo'
            | 'solve'
            | 'units'
            | 'truth'
            | 'stats'
            | 'ode'
            | 'thermo'
            | 'bode'
            | 'dna'
            | 'pid'
            | 'titration'
            | 'bayes'
            | 'automata'
            | 'mohr',
          artifactExpr: (artifactMatch[2] ?? '').trim(),
        },
      });
      i++;
      continue;
    }

    // 1b. Standalone Markdown image: ![alt](src)
    const imageMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imageMatch) {
      content.push({
        type: 'inlineImage',
        attrs: { alt: imageMatch[1] || 'Pasted image', src: imageMatch[2] },
      });
      i++;
      continue;
    }

    // 2. Fenced code block
    if (trimmed.startsWith('```')) {
      const language = trimmed.slice(3).trim() || null;
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length && lines[i].trim().startsWith('```')) i++;
      const codeText = codeLines.join('\n');
      content.push({
        type: 'codeBlock',
        attrs: { language },
        content: codeText ? [{ type: 'text', text: codeText }] : undefined,
      });
      continue;
    }

    // 3. Block math $$...$$ (single line or multi-line)
    if (trimmed.startsWith('$$')) {
      if (trimmed.length > 4 && trimmed.endsWith('$$')) {
        const latex = trimmed.slice(2, -2).trim();
        content.push({ type: 'blockMath', attrs: { latex } });
        i++;
        continue;
      }
      const mathLines: string[] = [];
      const firstRest = trimmed.slice(2).trim();
      if (firstRest) mathLines.push(firstRest);
      i++;
      while (i < lines.length) {
        const cur = lines[i].trim();
        if (cur.endsWith('$$')) {
          const beforeEnd = cur.slice(0, -2).trim();
          if (beforeEnd) mathLines.push(beforeEnd);
          i++;
          break;
        }
        mathLines.push(lines[i]);
        i++;
      }
      content.push({ type: 'blockMath', attrs: { latex: mathLines.join('\n').trim() } });
      continue;
    }

    // 3b. Markdown pipe table (| Col 1 | Col 2 |\n| --- | --- |\n| ... |)
    if (
      trimmed.startsWith('|') &&
      i + 1 < lines.length &&
      /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])
    ) {
      const tableRows: string[][] = [];
      const parseRow = (line: string) =>
        line
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
      tableRows.push(parseRow(lines[i]));
      i += 2; // skip header + separator line
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableRows.push(parseRow(lines[i]));
        i++;
      }
      const colCount = Math.max(1, ...tableRows.map((r) => r.length));
      const normalized = tableRows.map((r) =>
        Array.from({ length: colCount }, (_, idx) => r[idx] ?? '')
      );
      content.push({ type: 'markdownTable', attrs: { rows: normalized } });
      continue;
    }

    // 4. Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      content.push({ type: 'horizontalRule' });
      i++;
      continue;
    }

    // 5. Headings (#, ##, ###)
    const headingMatch = trimmed.match(/^(#{1,3})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const inline = parseInlineMarkdown(headingMatch[2]);
      content.push({
        type: 'heading',
        attrs: { level },
        content: inline.length > 0 ? inline : undefined,
      });
      i++;
      continue;
    }

    // 6. Blockquote or Obsidian-style Callout (> [!NOTE|TIP|WARNING|EXAM|THEOREM] Title)
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      const calloutMatch = quoteLines[0]?.match(/^\[!(NOTE|TIP|WARNING|IMPORTANT|EXAM|THEOREM)\]\s*(.*)$/i);
      if (calloutMatch) {
        const kind = calloutMatch[1].toUpperCase();
        const title = calloutMatch[2].trim() || kind.charAt(0) + kind.slice(1).toLowerCase();
        const body = quoteLines.slice(1).join('\n').trim();
        content.push({
          type: 'calloutBlock',
          attrs: { kind, title, body },
        });
        continue;
      }
      const inline = parseInlineMarkdown(quoteLines.join(' '));
      content.push({
        type: 'blockquote',
        content: [
          {
            type: 'paragraph',
            content: inline.length > 0 ? inline : undefined,
          },
        ],
      });
      continue;
    }

    // 6b. Interactive Task Checkbox (- [ ] ... or - [x] ...)
    const taskMatch = trimmed.match(/^[-*]\s+\[([ xX])\]\s+(.*)$/);
    if (taskMatch) {
      content.push({
        type: 'taskBlock',
        attrs: {
          checked: taskMatch[1].toLowerCase() === 'x',
          text: taskMatch[2],
        },
      });
      i++;
      continue;
    }

    // 7. Bullet list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: JSONContent[] = [];
      while (
        i < lines.length &&
        /^[-*]\s+/.test(lines[i].trim()) &&
        !/^[-*]\s+\[[ xX]\]\s+/.test(lines[i].trim())
      ) {
        const itemText = lines[i].trim().replace(/^[-*]\s+/, '');
        const inline = parseInlineMarkdown(itemText);
        items.push({
          type: 'listItem',
          content: [{ type: 'paragraph', content: inline.length > 0 ? inline : undefined }],
        });
        i++;
      }
      content.push({ type: 'bulletList', content: items });
      continue;
    }

    // 8. Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: JSONContent[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const itemText = lines[i].trim().replace(/^\d+\.\s+/, '');
        const inline = parseInlineMarkdown(itemText);
        items.push({
          type: 'listItem',
          content: [{ type: 'paragraph', content: inline.length > 0 ? inline : undefined }],
        });
        i++;
      }
      content.push({ type: 'orderedList', content: items });
      continue;
    }

    // 9. Standard paragraph (join consecutive plain lines until blank or block starter)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i].trim();
      if (!cur) break;
      if (
        paraLines.length > 0 &&
        (cur.startsWith('#') ||
          cur.startsWith('$$') ||
          cur.startsWith('```') ||
          cur.startsWith('>') ||
          cur.startsWith(':::artifact ') ||
          /^[-*]\s+/.test(cur) ||
          /^\d+\.\s+/.test(cur) ||
          /^(-{3,}|\*{3,})$/.test(cur))
      ) {
        break;
      }
      paraLines.push(lines[i]);
      i++;
    }
    const inline = parseInlineMarkdown(paraLines.join('\n'));
    content.push({
      type: 'paragraph',
      content: inline.length > 0 ? inline : undefined,
    });
  }

  if (content.length === 0) {
    content.push({ type: 'paragraph' });
  }

  return { type: 'doc', content };
}

function serializeInlineNodes(nodes?: JSONContent[]): string {
  if (!nodes || nodes.length === 0) return '';
  return nodes
    .map((node) => {
      if (node.type === 'inlineMath') {
        const latex = String(node.attrs?.latex ?? '').trim();
        return latex ? `$${latex}$` : '';
      }
      if (node.type === 'hardBreak') {
        return '\n';
      }
      if (node.type === 'text') {
        let out = node.text ?? '';
        const marks = node.marks ?? [];
        // Apply code first, then italic, then bold
        const hasCode = marks.some((m) => m.type === 'code');
        const hasItalic = marks.some((m) => m.type === 'italic');
        const hasBold = marks.some((m) => m.type === 'bold');
        if (hasCode) out = `\`${out}\``;
        if (hasItalic) out = `*${out}*`;
        if (hasBold) out = `**${out}**`;
        return out;
      }
      return '';
    })
    .join('');
}

export function tiptapDocToMarkdown(doc: JSONContent): string {
  const blocks = doc.content ?? [];
  const out: string[] = [];

  for (const block of blocks) {
    switch (block.type) {
      case 'heading': {
        const level = Math.min(3, Math.max(1, Number(block.attrs?.level ?? 1)));
        const prefix = '#'.repeat(level);
        out.push(`${prefix} ${serializeInlineNodes(block.content)}`);
        break;
      }
      case 'paragraph': {
        const text = serializeInlineNodes(block.content);
        if (text.length > 0 || blocks.length === 1) {
          out.push(text);
        }
        break;
      }
      case 'blockMath': {
        const latex = String(block.attrs?.latex ?? '').trim();
        out.push(`$$${latex}$$`);
        break;
      }
      case 'artifactBlock': {
        const rawKind = String(block.attrs?.artifactType || 'projectile');
        const kind = ['svd', 'plot', 'diagram', 'compute', 'fourier', 'prob', 'matrix', 'calc', 'circuit', 'chem', 'regress', 'complex', 'surface3d', 'vectorfield', 'quantum', 'optics', 'algo', 'solve', 'units', 'truth', 'stats', 'ode', 'thermo', 'bode', 'dna', 'pid', 'titration', 'bayes', 'automata', 'mohr'].includes(rawKind)
          ? rawKind
          : 'projectile';
        const rawExpr = String(block.attrs?.artifactExpr ?? '').trim();
        out.push(rawExpr ? `:::artifact ${kind} ${rawExpr}` : `:::artifact ${kind}`);
        break;
      }
      case 'inlineImage': {
        const alt = String(block.attrs?.alt || 'Image');
        const src = String(block.attrs?.src || '');
        if (src) out.push(`![${alt}](${src})`);
        break;
      }
      case 'taskBlock': {
        const checked = Boolean(block.attrs?.checked);
        const text = String(block.attrs?.text ?? '');
        out.push(`- [${checked ? 'x' : ' '}] ${text}`);
        break;
      }
      case 'calloutBlock': {
        const kind = String(block.attrs?.kind || 'NOTE').toUpperCase();
        const title = String(block.attrs?.title || '').trim();
        const body = String(block.attrs?.body || '').trim();
        const bodyLines = body ? body.split('\n').map((l) => `> ${l}`) : [];
        out.push([`> [!${kind}]${title ? ` ${title}` : ''}`, ...bodyLines].join('\n'));
        break;
      }
      case 'markdownTable': {
        const rows = Array.isArray(block.attrs?.rows)
          ? (block.attrs.rows as string[][])
          : [['Column 1', 'Column 2'], ['', '']];
        if (rows.length > 0) {
          const colCount = Math.max(1, ...rows.map((r) => r.length));
          const header = Array.from({ length: colCount }, (_, idx) => (rows[0]?.[idx] ?? '').replace(/\|/g, '\\|'));
          const sep = Array.from({ length: colCount }, () => '---');
          const body = rows.slice(1).map((r) =>
            `| ${Array.from({ length: colCount }, (_, idx) => (r[idx] ?? '').replace(/\|/g, '\\|')).join(' | ')} |`
          );
          out.push([`| ${header.join(' | ')} |`, `| ${sep.join(' | ')} |`, ...body].join('\n'));
        }
        break;
      }
      case 'codeBlock': {
        const lang = block.attrs?.language ? String(block.attrs.language) : '';
        const code = (block.content ?? []).map((n) => n.text ?? '').join('');
        out.push(`\`\`\`${lang}\n${code}\n\`\`\``);
        break;
      }
      case 'horizontalRule': {
        out.push('---');
        break;
      }
      case 'blockquote': {
        const inner = (block.content ?? [])
          .map((child) => serializeInlineNodes(child.content))
          .join('\n')
          .split('\n')
          .map((line) => `> ${line}`)
          .join('\n');
        out.push(inner);
        break;
      }
      case 'bulletList': {
        const items = (block.content ?? []).map((li) => {
          const text = (li.content ?? []).map((p) => serializeInlineNodes(p.content)).join(' ');
          return `- ${text}`;
        });
        out.push(items.join('\n'));
        break;
      }
      case 'orderedList': {
        const items = (block.content ?? []).map((li, idx) => {
          const text = (li.content ?? []).map((p) => serializeInlineNodes(p.content)).join(' ');
          return `${idx + 1}. ${text}`;
        });
        out.push(items.join('\n'));
        break;
      }
      default:
        break;
    }
  }

  return out.join('\n\n');
}

/* -------------------------------------------------------------------------- */
/*  Shared Types & Callbacks Bridge for TipTap NodeViews                      */
/* -------------------------------------------------------------------------- */

interface EditingMathState {
  kind: 'inline' | 'block';
  pos: number;
  latex: string;
  rect: { left: number; top: number; bottom: number; width: number };
}

interface EditorCallbacks {
  onEditMath: (state: EditingMathState) => void;
  onExportHtml: () => void;
  activeEditingPos: number | null;
}

interface CaretCoords {
  left: number;
  top: number;
  bottom: number;
}

interface SlashCommandItem {
  id: string;
  command: string;
  title: string;
  description: string;
  keywords: string[];
  icon: React.ReactNode;
}

const SLASH_COMMANDS: SlashCommandItem[] = [
  {
    id: 'heading',
    command: '/heading',
    title: 'Section Heading',
    description: 'Insert a clean section heading (H2)',
    keywords: ['heading', 'h2', 'title', 'section'],
    icon: <Heading2 className="w-4 h-4" />,
  },
  {
    id: 'equation',
    command: '/equation',
    title: 'Display Equation',
    description: 'Centered KaTeX math block with live editor',
    keywords: ['equation', 'math', 'latex', 'formula', 'katex'],
    icon: <Sigma className="w-4 h-4" />,
  },
  {
    id: 'code',
    command: '/code',
    title: 'Code Block',
    description: 'Monospace fenced code snippet',
    keywords: ['code', 'snippet', 'pre', 'script'],
    icon: <Code2 className="w-4 h-4" />,
  },
  {
    id: 'diagram',
    command: '/diagram',
    title: 'Flowchart Diagram',
    description: 'Editable SVG concept flowchart (A -> B -> C)',
    keywords: ['diagram', 'flowchart', 'architecture', 'flow', 'graph', 'artifact'],
    icon: <SlidersHorizontal className="w-4 h-4" />,
  },
  {
    id: 'plot',
    command: '/plot',
    title: 'Function Plotter',
    description: 'Interactive multi-curve graphing calculator f(x), g(x)',
    keywords: ['plot', 'graph', 'function', 'calculator', 'curve', 'math', 'artifact'],
    icon: <TrendingUp className="w-4 h-4" />,
  },
  {
    id: 'projectile',
    command: '/projectile',
    title: 'Projectile Simulation',
    description: 'Interactive kinematics & air-drag curve artifact',
    keywords: ['projectile', 'physics', 'simulation', 'trajectory', 'artifact'],
    icon: <TrendingUp className="w-4 h-4" />,
  },
  {
    id: 'svd',
    command: '/svd',
    title: 'SVD Spectrum',
    description: 'Interactive Eckart–Young low-rank singular values',
    keywords: ['svd', 'spectrum', 'matrix', 'singular', 'artifact'],
    icon: <BarChart3 className="w-4 h-4" />,
  },
  {
    id: 'fourier',
    command: '/fourier',
    title: 'Fourier Series Synthesizer',
    description: 'Interactive harmonic wave builder with live RMS error',
    keywords: ['fourier', 'wave', 'harmonics', 'signal', 'physics', 'artifact'],
    icon: <Waves className="w-4 h-4" />,
  },
  {
    id: 'prob',
    command: '/prob',
    title: 'Probability Distribution',
    description: 'Interactive Normal, Exponential & Binomial P(a ≤ X ≤ b)',
    keywords: ['prob', 'probability', 'stats', 'normal', 'gaussian', 'binomial', 'artifact'],
    icon: <BarChart3 className="w-4 h-4" />,
  },
  {
    id: 'matrix',
    command: '/matrix',
    title: '2×2 Matrix & Eigenvalues',
    description: 'Live det(A), trace, inverse, eigenvalues & unit-circle map',
    keywords: ['matrix', 'eigenvalue', 'linear', 'determinant', 'transform', 'artifact'],
    icon: <Table className="w-4 h-4" />,
  },
  {
    id: 'calc',
    command: '/calc',
    title: 'Calculus Tangent & Integral Lab',
    description: 'Interactive f′(x₀) tangent slope & ∫ f(x)dx Simpson area',
    keywords: ['calc', 'calculus', 'derivative', 'integral', 'tangent', 'area', 'artifact'],
    icon: <TrendingUp className="w-4 h-4" />,
  },
  {
    id: 'circuit',
    command: '/circuit',
    title: 'RC Circuit Step & Filter Lab',
    description: 'Interactive τ = RC charging/discharging, cutoff f_c & energy',
    keywords: ['circuit', 'rc', 'resistor', 'capacitor', 'ee', 'physics', 'filter', 'artifact'],
    icon: <SlidersHorizontal className="w-4 h-4" />,
  },
  {
    id: 'chem',
    command: '/chem',
    title: 'Chemistry Stoichiometry Lab',
    description: 'Live molar mass, moles, molecules & elemental % breakdown',
    keywords: ['chem', 'chemistry', 'molar', 'mass', 'stoichiometry', 'molecule', 'artifact'],
    icon: <Sparkles className="w-4 h-4" />,
  },
  {
    id: 'regress',
    command: '/regress',
    title: 'Lab Data & Linear Regression',
    description: 'Paste (x, y) data for OLS y = mx + b, R², RMSE & scatter plot',
    keywords: ['regress', 'regression', 'lab', 'fit', 'scatter', 'data', 'stats', 'artifact'],
    icon: <TrendingUp className="w-4 h-4" />,
  },
  {
    id: 'complex',
    command: '/complex',
    title: 'Complex Plane & Phasor Lab',
    description: 'Interactive Argand diagram, polar form r∠θ, product & quotient',
    keywords: ['complex', 'phasor', 'argand', 'polar', 'imaginary', 'ee', 'quantum', 'artifact'],
    icon: <Sigma className="w-4 h-4" />,
  },
  {
    id: 'surface3d',
    command: '/surface3d',
    title: '3D Multivariable Surface Plotter',
    description: 'Interactive z = f(x, y) 3D mesh with yaw/pitch camera controls',
    keywords: ['3d', 'surface', 'multivariable', 'mesh', 'calc3', 'saddle', 'gaussian', 'artifact'],
    icon: <Waves className="w-4 h-4" />,
  },
  {
    id: 'vectorfield',
    command: '/vectorfield',
    title: 'ODE Vector Field & Phase Portrait',
    description: 'Interactive 2D vector field with RK4 integrated trajectories',
    keywords: ['vector', 'field', 'ode', 'phase', 'portrait', 'rk4', 'diffyq', 'artifact'],
    icon: <TrendingUp className="w-4 h-4" />,
  },
  {
    id: 'quantum',
    command: '/quantum',
    title: '1D Quantum Wavefunction Lab',
    description: 'Particle-in-a-box & Harmonic Oscillator eigenstates + superposition',
    keywords: ['quantum', 'wavefunction', 'psi', 'schrodinger', 'box', 'harmonic', 'physics', 'artifact'],
    icon: <Waves className="w-4 h-4" />,
  },
  {
    id: 'optics',
    command: '/optics',
    title: 'Thin Lens & Ray Optics Bench',
    description: 'Converging/diverging lens ray tracer with real/virtual image solver',
    keywords: ['optics', 'lens', 'ray', 'focal', 'magnification', 'physics', 'artifact'],
    icon: <SlidersHorizontal className="w-4 h-4" />,
  },
  {
    id: 'algo',
    command: '/algo',
    title: 'Graph Algorithm Visualizer',
    description: 'Step-by-step BFS, DFS, Dijkstra, and A* shortest-path trace',
    keywords: ['algo', 'graph', 'bfs', 'dfs', 'dijkstra', 'astar', 'cs', 'shortest', 'artifact'],
    icon: <Sparkles className="w-4 h-4" />,
  },
  {
    id: 'solve',
    command: '/solve',
    title: 'Step-by-Step STEM Solver',
    description: 'Gaussian elimination Ax = b (2×2/3×3), quadratics & symbolic d/dx',
    keywords: ['solve', 'linear', 'system', 'rref', 'gaussian', 'quadratic', 'algebra', 'artifact'],
    icon: <Calculator className="w-4 h-4" />,
  },
  {
    id: 'units',
    command: '/units',
    title: 'SI Dimensional Analysis Checker',
    description: 'Verify physical equation consistency across SI base dimensions',
    keywords: ['units', 'dim', 'dimensional', 'analysis', 'physics', 'si', 'artifact'],
    icon: <SlidersHorizontal className="w-4 h-4" />,
  },
  {
    id: 'truth',
    command: '/truth',
    title: 'Boolean Logic & Truth Table Lab',
    description: 'Truth table, Tautology/Contradiction classifier & DNF generator',
    keywords: ['truth', 'table', 'boolean', 'logic', 'discrete', 'dnf', 'cs', 'artifact'],
    icon: <Table className="w-4 h-4" />,
  },
  {
    id: 'stats',
    command: '/stats',
    title: 'Lab Statistics & t-Test Analyzer',
    description: 'Mean, 95% CI, Std Dev, Median/IQR, t-stat & live histogram',
    keywords: ['stats', 'statistics', 'ttest', 'histogram', 'mean', 'std', 'lab', 'artifact'],
    icon: <BarChart3 className="w-4 h-4" />,
  },
  {
    id: 'ode',
    command: '/ode',
    title: 'ODE Slope Field & RK4 Lab',
    description: 'Interactive dy/dx = f(x, y) tangent field & click-to-trace RK4 curves',
    keywords: ['ode', 'differential', 'slope', 'field', 'rk4', 'dydx', 'phase', 'artifact'],
    icon: <TrendingUp className="w-4 h-4" />,
  },
  {
    id: 'thermo',
    command: '/thermo',
    title: 'Thermodynamics P–V & Carnot Lab',
    description: 'Ideal vs Van der Waals isotherms, Carnot efficiency & work',
    keywords: ['thermo', 'pv', 'isotherm', 'carnot', 'vdw', 'gas', 'entropy', 'artifact'],
    icon: <Waves className="w-4 h-4" />,
  },
  {
    id: 'bode',
    command: '/bode',
    title: 'Signals & Control Bode Plot Lab',
    description: 'Magnitude (dB) & Phase (°) response for 1st/2nd-order filters',
    keywords: ['bode', 'filter', 'transfer', 'rlc', 'control', 'dsp', 'resonance', 'artifact'],
    icon: <SlidersHorizontal className="w-4 h-4" />,
  },
  {
    id: 'dna',
    command: '/dna',
    title: 'DNA → mRNA → Protein Lab',
    description: 'Reverse complement, 64-codon translation, GC% & melting temp Tm',
    keywords: ['dna', 'rna', 'mrna', 'codon', 'protein', 'bio', 'genetics', 'gc', 'artifact'],
    icon: <Sparkles className="w-4 h-4" />,
  },
  {
    id: 'pid',
    command: '/pid',
    title: 'PID Control Step-Response Tuner',
    description: 'Live Kp, Ki, Kd sliders with overshoot, rise time & settling time',
    keywords: ['pid', 'control', 'feedback', 'overshoot', 'settling', 'robotics', 'artifact'],
    icon: <SlidersHorizontal className="w-4 h-4" />,
  },
  {
    id: 'titration',
    command: '/titration',
    title: 'Acid–Base Titration & Buffer pH Lab',
    description: 'Strong/weak acid titration curve, pKa half-equivalence & endpoint',
    keywords: ['titration', 'ph', 'acid', 'base', 'buffer', 'pka', 'chem', 'artifact'],
    icon: <TrendingUp className="w-4 h-4" />,
  },
  {
    id: 'bayes',
    command: '/bayes',
    title: 'Bayesian Updating & Confusion Matrix Lab',
    description: 'Posterior P(D|+), NPV, LR+/LR-, F1 score & 10k population counts',
    keywords: ['bayes', 'posterior', 'prior', 'roc', 'sensitivity', 'specificity', 'ml', 'artifact'],
    icon: <BarChart3 className="w-4 h-4" />,
  },
  {
    id: 'automata',
    command: '/automata',
    title: 'DFA Automaton Simulator',
    description: 'Interactive state-transition trace & string acceptance checker',
    keywords: ['automata', 'dfa', 'nfa', 'fsm', 'turing', 'theory', 'cs', 'artifact'],
    icon: <Code2 className="w-4 h-4" />,
  },
  {
    id: 'mohr',
    command: '/mohr',
    title: "Mohr's Circle & Principal Stress Lab",
    description: '2D stress tensor, principal stresses σ₁/σ₂, τ_max & von Mises',
    keywords: ['mohr', 'stress', 'strain', 'mechanics', 'vonmises', 'meche', 'artifact'],
    icon: <Waves className="w-4 h-4" />,
  },
  {
    id: 'compute',
    command: '/compute',
    title: 'STEM Compute Cell',
    description: 'Offline live variable & formula verification sandbox',
    keywords: ['compute', 'calc', 'sandbox', 'python', 'variables', 'eval', 'artifact'],
    icon: <Calculator className="w-4 h-4" />,
  },
  {
    id: 'theorem',
    command: '/theorem',
    title: 'Theorem Callout',
    description: 'Structured Theorem & Proof callout block',
    keywords: ['theorem', 'proof', 'definition', 'lemma', 'callout', 'math'],
    icon: <BookOpen className="w-4 h-4" />,
  },
  {
    id: 'checklist',
    command: '/checklist',
    title: 'Exam Prep Checklist',
    description: 'Insert a study or problem-set checklist',
    keywords: ['checklist', 'todo', 'task', 'exam', 'pset'],
    icon: <CheckSquare className="w-4 h-4" />,
  },
  {
    id: 'table',
    command: '/table',
    title: 'Markdown Table',
    description: 'Insert a lab data or formula reference table',
    keywords: ['table', 'grid', 'lab', 'data', 'columns'],
    icon: <Table className="w-4 h-4" />,
  },
  {
    id: 'divider',
    command: '/divider',
    title: 'Divider',
    description: 'Subtle horizontal section separator',
    keywords: ['divider', 'hr', 'line', 'separator', 'rule'],
    icon: <Minus className="w-4 h-4" />,
  },
];

/* -------------------------------------------------------------------------- */
/*  Custom TipTap Node Views (InlineMath, BlockMath, ArtifactBlock)           */
/* -------------------------------------------------------------------------- */

const InlineMathNodeView: React.FC<NodeViewProps> = ({ node, getPos, selected, extension }) => {
  const latex = String(node.attrs.latex ?? '');
  const callbacksRef = extension.options.callbacksRef as React.MutableRefObject<EditorCallbacks>;
  const pos = typeof getPos === 'function' ? getPos() : undefined;
  const isEditing = pos !== undefined && callbacksRef.current.activeEditingPos === pos;

  const handleClick = (e: React.MouseEvent<HTMLSpanElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (typeof pos !== 'number') return;
    const rect = e.currentTarget.getBoundingClientRect();
    callbacksRef.current.onEditMath({
      kind: 'inline',
      pos,
      latex,
      rect: { left: rect.left, top: rect.top, bottom: rect.bottom, width: rect.width },
    });
  };

  return (
    <NodeViewWrapper as="span" className="inline align-baseline">
      <span
        role="button"
        tabIndex={0}
        onClick={handleClick}
        title="Click to edit equation or switch grouping"
        className={`inline-flex items-baseline rounded-[5px] px-1 py-[1px] mx-[1px] cursor-pointer transition-colors border ${
          isEditing || selected
            ? 'bg-[var(--surface-elevated)] border-[var(--accent)]'
            : 'border-transparent hover:bg-[var(--surface)] hover:border-[var(--border)]'
        }`}
      >
        <MathBlock latex={latex || '\\square'} />
      </span>
    </NodeViewWrapper>
  );
};

const BlockMathNodeView: React.FC<NodeViewProps> = ({ node, getPos, selected, extension }) => {
  const latex = String(node.attrs.latex ?? '');
  const callbacksRef = extension.options.callbacksRef as React.MutableRefObject<EditorCallbacks>;
  const pos = typeof getPos === 'function' ? getPos() : undefined;
  const isEditing = pos !== undefined && callbacksRef.current.activeEditingPos === pos;

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (typeof pos !== 'number') return;
    const rect = e.currentTarget.getBoundingClientRect();
    callbacksRef.current.onEditMath({
      kind: 'block',
      pos,
      latex,
      rect: { left: rect.left, top: rect.top, bottom: rect.bottom, width: rect.width },
    });
  };

  return (
    <NodeViewWrapper className="my-4" contentEditable={false}>
      <div
        role="button"
        tabIndex={0}
        onClick={handleClick}
        title="Click to edit block equation or switch grouping"
        className={`group relative shell-outer cursor-pointer transition-colors ${
          isEditing || selected ? 'ring-1 ring-[var(--accent)]' : 'hover:border-[var(--muted)]'
        }`}
      >
        <div className="shell-inner px-5 py-4 text-center overflow-x-auto">
          {latex.trim() ? (
            <MathBlock latex={latex} display />
          ) : (
            <span className="mono text-[12.5px] text-[var(--meta)]">Click to write equation…</span>
          )}
        </div>
        <span className="pointer-events-none absolute top-2.5 right-3 opacity-0 group-hover:opacity-100 transition-opacity text-[10.5px] mono px-1.5 py-0.5 rounded bg-[var(--bg)] border border-[var(--border)] text-[var(--muted)]">
          Edit LaTeX
        </span>
      </div>
    </NodeViewWrapper>
  );
};

const ArtifactBlockNodeView: React.FC<NodeViewProps> = ({ node, deleteNode, extension }) => {
  const rawType = String(node.attrs.artifactType || 'projectile');
  const rawExpr = String(node.attrs.artifactExpr || '').trim();
  const callbacksRef = extension.options.callbacksRef as React.MutableRefObject<EditorCallbacks>;

  return (
    <NodeViewWrapper className="my-4 relative group" contentEditable={false}>
      {rawType === 'svd' ? (
        <SvdArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'plot' ? (
        <FunctionPlotArtifact initialExpr={rawExpr || undefined} onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'diagram' ? (
        <DiagramArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'compute' ? (
        <ComputeCellArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'fourier' ? (
        <FourierArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'prob' ? (
        <ProbabilityArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'matrix' ? (
        <MatrixArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'calc' ? (
        <CalculusArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'circuit' ? (
        <CircuitArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'chem' ? (
        <ChemArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'regress' ? (
        <RegressionArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'complex' ? (
        <ComplexArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'surface3d' ? (
        <Surface3DArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'vectorfield' ? (
        <VectorFieldArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'quantum' ? (
        <QuantumArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'optics' ? (
        <OpticsArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'algo' ? (
        <GraphAlgoArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'solve' ? (
        <SolverArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'units' ? (
        <UnitsArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'truth' ? (
        <TruthTableArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'stats' ? (
        <StatsArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'ode' ? (
        <OdeArtifact initialExpr={rawExpr || undefined} onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'thermo' ? (
        <ThermoArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'bode' ? (
        <BodeArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'dna' ? (
        <BioArtifact initialExpr={rawExpr || undefined} onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'pid' ? (
        <PidArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'titration' ? (
        <TitrationArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'bayes' ? (
        <BayesArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'automata' ? (
        <AutomataArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : rawType === 'mohr' ? (
        <MohrArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      ) : (
        <ProjectileArtifact onExport={() => callbacksRef.current.onExportHtml()} />
      )}
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          deleteNode();
        }}
        title="Remove interactive artifact"
        className="opacity-0 group-hover:opacity-100 transition-opacity absolute -top-2 -right-2 w-6 h-6 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:text-[var(--fg)] flex items-center justify-center shadow-md cursor-pointer"
      >
        <X className="w-3 h-3" />
      </button>
    </NodeViewWrapper>
  );
};

const InlineImageNodeView: React.FC<NodeViewProps> = ({ node, deleteNode }) => {
  const src = String(node.attrs.src || '');
  const alt = String(node.attrs.alt || 'Pasted image');

  return (
    <NodeViewWrapper className="my-4 relative group" contentEditable={false}>
      <div className="shell-outer inline-block max-w-full">
        <div className="shell-inner p-2">
          <img
            src={src}
            alt={alt}
            className="max-h-[420px] max-w-full rounded-[6px] object-contain"
          />
          {alt && (
            <div className="mt-1.5 text-[11px] text-[var(--meta)] mono px-1 truncate">{alt}</div>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          deleteNode();
        }}
        title="Remove image"
        className="opacity-0 group-hover:opacity-100 transition-opacity absolute -top-2 -right-2 w-6 h-6 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:text-[var(--fg)] flex items-center justify-center shadow-md cursor-pointer"
      >
        <X className="w-3 h-3" />
      </button>
    </NodeViewWrapper>
  );
};

const CODE_LANGUAGES = [
  'text',
  'python',
  'typescript',
  'javascript',
  'cpp',
  'rust',
  'latex',
  'bash',
  'sql',
  'json',
  'matlab',
];

const CodeBlockNodeView: React.FC<NodeViewProps> = ({ node, updateAttributes }) => {
  const language = String(node.attrs.language || 'text').toLowerCase();
  const [copied, setCopied] = useState(false);
  const codeText = node.textContent || '';
  const lineCount = Math.max(1, codeText.split('\n').length);

  const handleCopy = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    navigator.clipboard?.writeText(codeText).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }).catch(() => {});
  };

  return (
    <NodeViewWrapper className="my-4">
      <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden shadow-sm">
        <div
          contentEditable={false}
          className="flex items-center justify-between px-3 py-1.5 border-b border-[var(--border-soft)] bg-[var(--bg)]/60 select-none"
        >
          <div className="flex items-center gap-2">
            <Code2 className="w-3.5 h-3.5 text-[var(--meta)]" />
            <select
              value={CODE_LANGUAGES.includes(language) ? language : 'text'}
              onChange={(e) => updateAttributes({ language: e.target.value })}
              aria-label="Code block language"
              className="bg-transparent text-[11px] mono uppercase tracking-wider text-[var(--fg-2)] outline-none cursor-pointer hover:text-[var(--fg)]"
            >
              {CODE_LANGUAGES.map((lang) => (
                <option key={lang} value={lang} className="bg-[var(--bg)] text-[var(--fg)]">
                  {lang}
                </option>
              ))}
            </select>
            <span className="text-[10.5px] mono text-[var(--meta)]">
              · {lineCount} {lineCount === 1 ? 'line' : 'lines'}
            </span>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1 px-2 py-0.5 rounded-[5px] text-[11px] text-[var(--muted)] hover:text-[var(--fg)] hover:bg-[var(--surface)] transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3 h-3 text-emerald-400" />
                <span className="text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
        <pre className="!m-0 !p-3.5 !border-0 !rounded-none !bg-transparent overflow-x-auto text-[13px] leading-[1.6] mono">
          <NodeViewContent className="block font-mono whitespace-pre" />
        </pre>
      </div>
    </NodeViewWrapper>
  );
};

function createCustomExtensions(callbacksRef: React.MutableRefObject<EditorCallbacks>) {
  const InlineMath = Node.create({
    name: 'inlineMath',
    group: 'inline',
    inline: true,
    atom: true,
    selectable: true,
    addOptions() {
      return { callbacksRef };
    },
    addAttributes() {
      return {
        latex: {
          default: '',
          parseHTML: (el) => el.getAttribute('data-latex') || '',
          renderHTML: (attrs) => ({ 'data-latex': attrs.latex }),
        },
      };
    },
    parseHTML() {
      return [{ tag: 'span[data-type="inline-math"]' }];
    },
    renderHTML({ HTMLAttributes }) {
      return ['span', mergeAttributes({ 'data-type': 'inline-math' }, HTMLAttributes)];
    },
    addNodeView() {
      return ReactNodeViewRenderer(InlineMathNodeView);
    },
  });

  const BlockMath = Node.create({
    name: 'blockMath',
    group: 'block',
    atom: true,
    selectable: true,
    addOptions() {
      return { callbacksRef };
    },
    addAttributes() {
      return {
        latex: {
          default: '',
          parseHTML: (el) => el.getAttribute('data-latex') || '',
          renderHTML: (attrs) => ({ 'data-latex': attrs.latex }),
        },
      };
    },
    parseHTML() {
      return [{ tag: 'div[data-type="block-math"]' }];
    },
    renderHTML({ HTMLAttributes }) {
      return ['div', mergeAttributes({ 'data-type': 'block-math' }, HTMLAttributes)];
    },
    addNodeView() {
      return ReactNodeViewRenderer(BlockMathNodeView);
    },
  });

  const ArtifactBlock = Node.create({
    name: 'artifactBlock',
    group: 'block',
    atom: true,
    selectable: true,
    addOptions() {
      return { callbacksRef };
    },
    addAttributes() {
      return {
        artifactType: {
          default: 'projectile',
          parseHTML: (el) => el.getAttribute('data-artifact-type') || 'projectile',
          renderHTML: (attrs) => ({ 'data-artifact-type': attrs.artifactType }),
        },
        artifactExpr: {
          default: '',
          parseHTML: (el) => el.getAttribute('data-artifact-expr') || '',
          renderHTML: (attrs) => (attrs.artifactExpr ? { 'data-artifact-expr': attrs.artifactExpr } : {}),
        },
      };
    },
    parseHTML() {
      return [{ tag: 'div[data-type="artifact-block"]' }];
    },
    renderHTML({ HTMLAttributes }) {
      return ['div', mergeAttributes({ 'data-type': 'artifact-block' }, HTMLAttributes)];
    },
    addNodeView() {
      return ReactNodeViewRenderer(ArtifactBlockNodeView, {
        stopEvent: ({ event }) => {
          const target = event.target as HTMLElement | null;
          return Boolean(target && target.closest('input, button, select, textarea, label'));
        },
      });
    },
  });

  const InlineImage = Node.create({
    name: 'inlineImage',
    group: 'block',
    atom: true,
    selectable: true,
    addAttributes() {
      return {
        src: { default: '' },
        alt: { default: 'Pasted image' },
      };
    },
    parseHTML() {
      return [{ tag: 'img[src]' }];
    },
    renderHTML({ HTMLAttributes }) {
      return ['img', mergeAttributes(HTMLAttributes)];
    },
    addNodeView() {
      return ReactNodeViewRenderer(InlineImageNodeView);
    },
  });

  const MarkdownTableNodeView: React.FC<NodeViewProps> = ({ node, updateAttributes, deleteNode }) => {
    const rows: string[][] = Array.isArray(node.attrs.rows) && node.attrs.rows.length > 0
      ? (node.attrs.rows as string[][])
      : [['Variable', 'Meaning', 'Units'], ['v₀', 'Initial velocity', 'm/s']];

    const colCount = Math.max(1, ...rows.map((r) => r.length));

    const updateCell = (rIdx: number, cIdx: number, val: string) => {
      const next = rows.map((row, ri) =>
        ri === rIdx
          ? Array.from({ length: colCount }, (_, ci) => (ci === cIdx ? val : (row[ci] ?? '')))
          : [...row]
      );
      updateAttributes({ rows: next });
    };

    const addRow = () => {
      updateAttributes({ rows: [...rows, Array.from({ length: colCount }, () => '')] });
    };

    const addCol = () => {
      const next = rows.map((row, ri) => [...row, ri === 0 ? `Col ${colCount + 1}` : '']);
      updateAttributes({ rows: next });
    };

    const removeRow = (rIdx: number) => {
      if (rows.length <= 2) return;
      updateAttributes({ rows: rows.filter((_, ri) => ri !== rIdx) });
    };

    return (
      <NodeViewWrapper className="my-4 relative group" contentEditable={false}>
        <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[13px]">
              <thead>
                <tr className="bg-[var(--rail)] border-b border-[var(--border)]">
                  {Array.from({ length: colCount }, (_, cIdx) => (
                    <th key={cIdx} className="p-0 border-r last:border-r-0 border-[var(--border-soft)] text-left">
                      <input
                        type="text"
                        value={rows[0]?.[cIdx] ?? ''}
                        onChange={(e) => updateCell(0, cIdx, e.target.value)}
                        placeholder={`Header ${cIdx + 1}`}
                        className="w-full px-3 py-2 bg-transparent text-[12px] fw-510 text-[var(--fg)] placeholder:text-[var(--meta)] outline-none focus:bg-[var(--surface-elevated)]"
                      />
                    </th>
                  ))}
                  <th className="w-7 p-0 bg-[var(--rail)]" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-soft)]">
                {rows.slice(1).map((row, bodyIdx) => {
                  const rIdx = bodyIdx + 1;
                  return (
                    <tr key={rIdx} className="group/row hover:bg-[var(--surface-elevated)]/40 transition-colors">
                      {Array.from({ length: colCount }, (_, cIdx) => (
                        <td key={cIdx} className="p-0 border-r last:border-r-0 border-[var(--border-soft)]">
                          <input
                            type="text"
                            value={row[cIdx] ?? ''}
                            onChange={(e) => updateCell(rIdx, cIdx, e.target.value)}
                            placeholder="—"
                            className="w-full px-3 py-1.5 bg-transparent text-[12.5px] text-[var(--fg-2)] placeholder:text-[var(--meta)] outline-none focus:bg-[var(--surface-elevated)] focus:text-[var(--fg)]"
                          />
                        </td>
                      ))}
                      <td className="w-7 p-0 text-center">
                        {rows.length > 2 && (
                          <button
                            type="button"
                            onClick={() => removeRow(rIdx)}
                            title="Remove row"
                            className="opacity-0 group-hover/row:opacity-100 p-1 text-[var(--meta)] hover:text-[var(--fg)] cursor-pointer transition-opacity"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-2.5 py-1.5 border-t border-[var(--border-soft)] bg-[var(--rail)]/60 flex items-center justify-between text-[11px]">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={addRow}
                className="apple-toolbar-btn !h-6 !px-2 !text-[11px]"
              >
                + Row
              </button>
              <button
                type="button"
                onClick={addCol}
                className="apple-toolbar-btn !h-6 !px-2 !text-[11px]"
              >
                + Column
              </button>
            </div>
            <button
              type="button"
              onClick={() => deleteNode()}
              className="opacity-0 group-hover:opacity-100 apple-toolbar-btn !h-6 !px-2 !text-[11px] hover:!text-rose-400 transition-opacity"
            >
              Delete Table
            </button>
          </div>
        </div>
      </NodeViewWrapper>
    );
  };

  const MarkdownTable = Node.create({
    name: 'markdownTable',
    group: 'block',
    atom: true,
    selectable: true,
    addAttributes() {
      return {
        rows: {
          default: [
            ['Variable', 'Meaning', 'Units'],
            ['v₀', 'Initial velocity', 'm/s'],
            ['θ', 'Launch angle', 'rad'],
          ],
        },
      };
    },
    parseHTML() {
      return [{ tag: 'div[data-type="markdown-table"]' }];
    },
    renderHTML({ HTMLAttributes }) {
      return ['div', mergeAttributes({ 'data-type': 'markdown-table' }, HTMLAttributes)];
    },
    addNodeView() {
      return ReactNodeViewRenderer(MarkdownTableNodeView, {
        stopEvent: ({ event }) => {
          const target = event.target as HTMLElement | null;
          return Boolean(target && target.closest('input, button, select, textarea'));
        },
      });
    },
  });

  const TaskBlockNodeView: React.FC<NodeViewProps> = ({ node, updateAttributes, deleteNode }) => {
    const checked = Boolean(node.attrs.checked);
    const text = String(node.attrs.text ?? '');

    return (
      <NodeViewWrapper className="my-1.5 group flex items-center gap-2.5" contentEditable={false}>
        <button
          type="button"
          onClick={() => updateAttributes({ checked: !checked })}
          aria-label={checked ? 'Mark incomplete' : 'Mark complete'}
          className="w-[17px] h-[17px] rounded-[5px] border flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          style={{
            backgroundColor: checked ? 'var(--accent)' : 'transparent',
            borderColor: checked ? 'var(--accent)' : 'var(--border)',
            color: checked ? 'var(--accent-on)' : 'transparent',
          }}
        >
          {checked && <Check className="w-3 h-3 stroke-[2.6]" />}
        </button>
        <input
          type="text"
          value={text}
          onChange={(e) => updateAttributes({ text: e.target.value })}
          placeholder="Task item…"
          className={`flex-1 bg-transparent text-[14.5px] outline-none ${
            checked ? 'line-through text-[var(--meta)]' : 'text-[var(--fg)]'
          }`}
        />
        <button
          type="button"
          onClick={() => deleteNode()}
          title="Remove task"
          className="opacity-0 group-hover:opacity-100 p-0.5 text-[var(--meta)] hover:text-[var(--fg)] cursor-pointer transition-opacity"
        >
          <X className="w-3 h-3" />
        </button>
      </NodeViewWrapper>
    );
  };

  const TaskBlock = Node.create({
    name: 'taskBlock',
    group: 'block',
    atom: true,
    selectable: true,
    addAttributes() {
      return {
        checked: { default: false },
        text: { default: '' },
      };
    },
    parseHTML() {
      return [{ tag: 'div[data-type="task-block"]' }];
    },
    renderHTML({ HTMLAttributes }) {
      return ['div', mergeAttributes({ 'data-type': 'task-block' }, HTMLAttributes)];
    },
    addNodeView() {
      return ReactNodeViewRenderer(TaskBlockNodeView, {
        stopEvent: ({ event }) => {
          const target = event.target as HTMLElement | null;
          return Boolean(target && target.closest('input, button'));
        },
      });
    },
  });

  const CalloutBlockNodeView: React.FC<NodeViewProps> = ({ node, updateAttributes, deleteNode }) => {
    const kind = String(node.attrs.kind || 'NOTE').toUpperCase();
    const title = String(node.attrs.title || '');
    const body = String(node.attrs.body || '');

    const tone =
      kind === 'WARNING'
        ? { border: 'rgba(245, 158, 11, 0.35)', bg: 'rgba(245, 158, 11, 0.08)', badge: '#f59e0b' }
        : kind === 'EXAM' || kind === 'IMPORTANT'
          ? { border: 'rgba(244, 63, 94, 0.35)', bg: 'rgba(244, 63, 94, 0.08)', badge: '#f43f5e' }
          : kind === 'TIP'
            ? { border: 'rgba(16, 185, 129, 0.35)', bg: 'rgba(16, 185, 129, 0.08)', badge: '#10b981' }
            : kind === 'THEOREM'
              ? { border: 'rgba(168, 85, 247, 0.38)', bg: 'rgba(168, 85, 247, 0.08)', badge: '#a855f7' }
              : { border: 'rgba(10, 132, 255, 0.35)', bg: 'rgba(10, 132, 255, 0.08)', badge: '#0a84ff' };

    return (
      <NodeViewWrapper className="my-3.5 group relative" contentEditable={false}>
        <div
          className="rounded-[10px] border px-3.5 py-2.5 space-y-1.5"
          style={{ borderColor: tone.border, backgroundColor: tone.bg }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <span
                className="mono text-[10px] uppercase tracking-[0.08em] px-1.5 py-0.5 rounded-[4px] fw-510 shrink-0"
                style={{ color: tone.badge, backgroundColor: 'var(--bg)' }}
              >
                {kind}
              </span>
              <input
                type="text"
                value={title}
                onChange={(e) => updateAttributes({ title: e.target.value })}
                placeholder="Callout title…"
                className="flex-1 bg-transparent text-[13px] fw-510 text-[var(--fg)] outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => deleteNode()}
              className="opacity-0 group-hover:opacity-100 p-0.5 text-[var(--meta)] hover:text-[var(--fg)] cursor-pointer transition-opacity"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <textarea
            rows={Math.max(1, body.split('\n').length)}
            value={body}
            onChange={(e) => updateAttributes({ body: e.target.value })}
            placeholder="Write callout details…"
            className="w-full bg-transparent text-[13.5px] leading-relaxed text-[var(--fg-2)] outline-none resize-none"
          />
        </div>
      </NodeViewWrapper>
    );
  };

  const CalloutBlock = Node.create({
    name: 'calloutBlock',
    group: 'block',
    atom: true,
    selectable: true,
    addAttributes() {
      return {
        kind: { default: 'NOTE' },
        title: { default: 'Note' },
        body: { default: '' },
      };
    },
    parseHTML() {
      return [{ tag: 'div[data-type="callout-block"]' }];
    },
    renderHTML({ HTMLAttributes }) {
      return ['div', mergeAttributes({ 'data-type': 'callout-block' }, HTMLAttributes)];
    },
    addNodeView() {
      return ReactNodeViewRenderer(CalloutBlockNodeView, {
        stopEvent: ({ event }) => {
          const target = event.target as HTMLElement | null;
          return Boolean(target && target.closest('input, textarea, button'));
        },
      });
    },
  });

  const EnhancedCodeBlock = Node.create({
    name: 'codeBlock',
    content: 'text*',
    marks: '',
    group: 'block',
    code: true,
    defining: true,
    addAttributes() {
      return {
        language: {
          default: 'text',
          parseHTML: (el) => el.getAttribute('data-language') || 'text',
          renderHTML: (attrs) => ({ 'data-language': attrs.language || 'text' }),
        },
      };
    },
    parseHTML() {
      return [{ tag: 'pre', preserveWhitespace: 'full' }];
    },
    renderHTML({ HTMLAttributes }) {
      return ['pre', mergeAttributes(HTMLAttributes), ['code', 0]];
    },
    addNodeView() {
      return ReactNodeViewRenderer(CodeBlockNodeView);
    },
  });

  return [
    InlineMath,
    BlockMath,
    ArtifactBlock,
    InlineImage,
    MarkdownTable,
    TaskBlock,
    CalloutBlock,
    EnhancedCodeBlock,
  ];
}

/* -------------------------------------------------------------------------- */
/*  Popover Viewport Clamping Helpers                                         */
/* -------------------------------------------------------------------------- */

function getAnchoredAboveStyle(
  coords: { left: number; top: number; bottom: number },
  popoverWidth: number,
  minTopClearance = 165
): React.CSSProperties {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const left = Math.max(16, Math.min(coords.left, vw - popoverWidth - 16));
  const placeBelow = coords.top < minTopClearance;

  if (placeBelow) {
    return {
      position: 'fixed',
      left,
      top: coords.bottom + 10,
      zIndex: 60,
    };
  }

  return {
    position: 'fixed',
    left,
    top: coords.top - 10,
    transform: 'translateY(-100%)',
    zIndex: 60,
  };
}

function getAnchoredBelowStyle(
  coords: { left: number; top: number; bottom: number },
  popoverWidth: number,
  estimatedHeight = 290
): React.CSSProperties {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const left = Math.max(16, Math.min(coords.left, vw - popoverWidth - 16));
  const flipAbove = coords.bottom + estimatedHeight + 16 > vh && coords.top > estimatedHeight;

  if (flipAbove) {
    return {
      position: 'fixed',
      left,
      top: coords.top - 8,
      transform: 'translateY(-100%)',
      zIndex: 60,
    };
  }

  return {
    position: 'fixed',
    left,
    top: coords.bottom + 8,
    zIndex: 60,
  };
}

/* -------------------------------------------------------------------------- */
/*  Main WysiwygEditor Component                                              */
/* -------------------------------------------------------------------------- */

export interface WysiwygEditorProps {
  noteId: string;
  content: string;
  onChange: (markdown: string) => void;
  useSerifHeadings: boolean;
  monoHeadings?: boolean;
  onExportHtml: () => void;
  onActiveLineChange?: (lineText: string) => void;
}

/* -------------------------------------------------------------------------- */
/*  Client-Side Instant AI Math Cache (<1ms) & Tight Caret Context Slicer     */
/* -------------------------------------------------------------------------- */

const AI_MATH_CACHE_LIMIT = 128;
const aiMathClientCache = new Map<string, MathSuggestion[]>();

export function normalizeAiMathKey(input: string): string {
  return input.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function getCachedAiMath(input: string): MathSuggestion[] | undefined {
  const key = normalizeAiMathKey(input);
  if (!key) return undefined;
  const hit = aiMathClientCache.get(key);
  if (hit) {
    // Refresh LRU order
    aiMathClientCache.delete(key);
    aiMathClientCache.set(key, hit);
  }
  return hit;
}

export function setCachedAiMath(input: string, suggestions: MathSuggestion[]): void {
  const key = normalizeAiMathKey(input);
  if (!key || suggestions.length === 0) return;
  if (aiMathClientCache.has(key)) {
    aiMathClientCache.delete(key);
  } else if (aiMathClientCache.size >= AI_MATH_CACHE_LIMIT) {
    const oldest = aiMathClientCache.keys().next().value;
    if (oldest !== undefined) aiMathClientCache.delete(oldest);
  }
  aiMathClientCache.set(key, suggestions);
}

/**
 * Slices a tight ~280-char context window centered around the caret/selection
 * so AI math prefill latency stays near-zero.
 */
export function sliceCaretContextWindow(
  text: string,
  caretStart: number,
  caretEnd = caretStart,
  maxChars = 280
): string {
  if (!text) return '';
  if (text.length <= maxChars) return text.trim();
  const mid = Math.floor((caretStart + caretEnd) / 2);
  const half = Math.floor(maxChars / 2);
  let from = Math.max(0, mid - half);
  const to = Math.min(text.length, from + maxChars);
  if (to - from < maxChars) {
    from = Math.max(0, to - maxChars);
  }
  return text.slice(from, to).trim();
}

export type MathInterpretEngine =
  | 'cached'
  | 'ollama'
  | 'app-server'
  | 'warm-server'
  | 'codex-app-server'
  | 'codex'
  | 'fallback'
  | string;

export function formatMathEngineBadge(engine?: MathInterpretEngine, elapsedMs?: number): string {
  if (!engine) return '';
  if (engine === 'cached') return 'Cached · 0ms';

  const label =
    engine === 'ollama'
      ? 'Ollama'
      : engine === 'app-server' || engine === 'warm-server' || engine === 'codex-app-server'
        ? 'Warm Server'
        : engine === 'codex'
          ? 'Codex'
          : engine === 'fallback'
            ? 'Local'
            : engine;

  if (typeof elapsedMs === 'number' && Number.isFinite(elapsedMs) && elapsedMs >= 0) {
    const timing = elapsedMs < 1000 ? `${Math.round(elapsedMs)}ms` : `${(elapsedMs / 1000).toFixed(1)}s`;
    return `${label} · ${timing}`;
  }
  return label;
}

interface ActiveMathPopover {
  match: MathMatch;
  pmFrom: number;
  pmTo: number;
  coords: CaretCoords;
  isAiTriggered?: boolean;
  aiLoading?: boolean;
  aiEngine?: MathInterpretEngine;
  aiElapsedMs?: number;
  aiError?: string | null;
}

interface AiInterpretResponse {
  ok?: boolean;
  suggestions?: Array<{ label: string; latex: string }>;
  engine?: MathInterpretEngine;
  elapsedMs?: number;
  error?: string;
}

type CodexInterpretMathFn = (payload: {
  input: string;
  context?: string;
}) => Promise<AiInterpretResponse>;

interface ActiveSlashMenu {
  query: string;
  pmFrom: number;
  pmTo: number;
  coords: CaretCoords;
}

export const WysiwygEditor: React.FC<WysiwygEditorProps> = ({
  noteId,
  content,
  onChange,
  useSerifHeadings,
  monoHeadings = false,
  onExportHtml,
  onActiveLineChange,
}) => {
  const [mathPopover, setMathPopover] = useState<ActiveMathPopover | null>(null);
  const [selectedMathIdx, setSelectedMathIdx] = useState(0);
  const [dismissedMathKey, setDismissedMathKey] = useState<string | null>(null);
  const [customMathOpen, setCustomMathOpen] = useState(false);
  const [customMathLatex, setCustomMathLatex] = useState('');

  const { notes, createNewNote, showToast } = useWorkspaceStore();

  const [slashMenu, setSlashMenu] = useState<ActiveSlashMenu | null>(null);
  const [selectedSlashIdx, setSelectedSlashIdx] = useState(0);

  const [wikilinkMenu, setWikilinkMenu] = useState<ActiveSlashMenu | null>(null);
  const [selectedWikiIdx, setSelectedWikiIdx] = useState(0);

  const [editingMath, setEditingMath] = useState<EditingMathState | null>(null);
  const [editDraftLatex, setEditDraftLatex] = useState('');

  const lastEmittedMarkdownRef = useRef<string>(content);
  const lastNoteIdRef = useRef<string>(noteId);
  const isApplyingExternalRef = useRef<boolean>(false);
  const aiRequestIdRef = useRef<number>(0);
  const editPopoverRef = useRef<HTMLDivElement | null>(null);

  const filteredWikiOptions = useMemo(() => {
    if (!wikilinkMenu) return [];
    const q = wikilinkMenu.query.trim().toLowerCase();
    const matched = notes
      .filter((n) => n.id !== noteId)
      .filter((n) => !q || n.title.toLowerCase().includes(q) || n.folder.toLowerCase().includes(q))
      .slice(0, 7)
      .map((n) => ({ id: n.id, title: n.title, folder: n.folder, isCreate: false }));

    const exactExists =
      q.length > 0 && notes.some((n) => n.title.trim().toLowerCase() === q);
    if (q.length >= 2 && !exactExists) {
      matched.push({
        id: '__create__',
        title: wikilinkMenu.query.trim(),
        folder: 'Create new note',
        isCreate: true,
      });
    }
    return matched;
  }, [wikilinkMenu, notes, noteId]);

  const filteredSlashCommands = useMemo(() => {
    if (!slashMenu) return SLASH_COMMANDS;
    const q = slashMenu.query.trim().toLowerCase();
    if (!q) return SLASH_COMMANDS;
    return SLASH_COMMANDS.filter(
      (item) =>
        item.id.includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.keywords.some((kw) => kw.includes(q))
    );
  }, [slashMenu]);

  // Ref for fresh state inside TipTap keydown & NodeView handlers
  const callbacksRef = useRef<EditorCallbacks>({
    onEditMath: () => {},
    onExportHtml,
    activeEditingPos: null,
  });

  const openEquationEditor = useCallback((state: EditingMathState) => {
    setMathPopover(null);
    setSlashMenu(null);
    setCustomMathOpen(false);
    setEditingMath(state);
    setEditDraftLatex(state.latex);
  }, []);

  callbacksRef.current = {
    onEditMath: openEquationEditor,
    onExportHtml,
    activeEditingPos: editingMath?.pos ?? null,
  };

  const customExtensions = useMemo(() => createCustomExtensions(callbacksRef), []);

  // Refs for synchronous access in ProseMirror handleKeyDown
  const mathStateRef = useRef({
    mathPopover,
    selectedMathIdx,
    customMathOpen,
    slashMenu,
    selectedSlashIdx,
    filteredSlashCommands,
    wikilinkMenu,
    selectedWikiIdx,
    filteredWikiOptions,
    dismissedMathKey,
  });
  mathStateRef.current = {
    mathPopover,
    selectedMathIdx,
    customMathOpen,
    slashMenu,
    selectedSlashIdx,
    filteredSlashCommands,
    wikilinkMenu,
    selectedWikiIdx,
    filteredWikiOptions,
    dismissedMathKey,
  };

  const editorRef = useRef<Editor | null>(null);

  const acceptWikilink = useCallback(
    (
      option: { id: string; title: string; folder: string; isCreate: boolean },
      overrideMenu?: ActiveSlashMenu | null
    ) => {
      const ed = editorRef.current;
      const menu = overrideMenu ?? mathStateRef.current.wikilinkMenu;
      if (!ed || !menu) return;
      setWikilinkMenu(null);

      if (option.isCreate) {
        const currentNote = notes.find((n) => n.id === noteId);
        createNewNote(option.title, currentNote?.folder || 'Inbox', `# ${option.title}\n\n`);
        showToast(`Created & linked [[${option.title}]]`);
      }

      ed.chain()
        .focus()
        .deleteRange({ from: menu.pmFrom, to: menu.pmTo })
        .insertContent(`[[${option.title}]] `)
        .run();
    },
    [notes, noteId, createNewNote, showToast]
  );

  const acceptSmartMath = useCallback(
    (
      latex: string,
      addTrailingSpace = true,
      overridePopover?: ActiveMathPopover | null,
      asBlock = false
    ) => {
      const ed = editorRef.current;
      const pop = overridePopover ?? mathStateRef.current.mathPopover;
      if (!ed || !pop) return;

      aiRequestIdRef.current++;

      if (asBlock) {
        ed.chain()
          .focus()
          .deleteRange({ from: pop.pmFrom, to: pop.pmTo })
          .insertContent([
            { type: 'blockMath', attrs: { latex } },
            { type: 'paragraph' },
          ])
          .run();
      } else {
        const contentToInsert: JSONContent[] = [{ type: 'inlineMath', attrs: { latex } }];
        if (addTrailingSpace) {
          contentToInsert.push({ type: 'text', text: ' ' });
        }

        ed.chain()
          .focus()
          .insertContentAt({ from: pop.pmFrom, to: pop.pmTo }, contentToInsert)
          .run();
      }

      setMathPopover(null);
      setSelectedMathIdx(0);
      setCustomMathOpen(false);
      setDismissedMathKey(null);
    },
    []
  );

  const runAiMathInterpret = useCallback(
    async (
      rawInput: string,
      pmFrom: number,
      pmTo: number,
      coords: CaretCoords,
      context?: string,
      existingSuggestions: MathSuggestion[] = []
    ) => {
      const cleanInput = rawInput.trim();
      if (!cleanInput) return;

      // Always invalidate any previous in-flight request immediately
      const reqId = ++aiRequestIdRef.current;

      setSlashMenu(null);
      setEditingMath(null);
      setCustomMathOpen(false);
      setDismissedMathKey(null);
      setSelectedMathIdx(0);

      // Instant <1ms client-side cache hit (zero IPC / model round-trip)
      const cached = getCachedAiMath(cleanInput);
      if (cached && cached.length > 0) {
        setMathPopover({
          match: {
            start: 0,
            end: cleanInput.length,
            raw: cleanInput,
            suggestions: cached,
          },
          pmFrom,
          pmTo,
          coords,
          isAiTriggered: true,
          aiLoading: false,
          aiEngine: 'cached',
          aiElapsedMs: 0,
          aiError: null,
        });
        return;
      }

      const localSeed =
        existingSuggestions.length > 0 ? existingSuggestions : convertExpressionToLatex(cleanInput);

      setMathPopover({
        match: {
          start: 0,
          end: cleanInput.length,
          raw: cleanInput,
          suggestions: localSeed,
        },
        pmFrom,
        pmTo,
        coords,
        isAiTriggered: true,
        aiLoading: true,
        aiError: null,
      });

      const bridgeFn = (window.mushin as unknown as { codexInterpretMath?: CodexInterpretMathFn } | undefined)
        ?.codexInterpretMath;

      if (!bridgeFn) {
        if (aiRequestIdRef.current !== reqId) return;
        setMathPopover((prev) =>
          prev && prev.pmFrom === pmFrom && prev.pmTo === pmTo
            ? {
                ...prev,
                aiLoading: false,
                aiEngine: localSeed.length > 0 ? 'fallback' : undefined,
                aiElapsedMs: localSeed.length > 0 ? 0 : undefined,
                aiError:
                  localSeed.length === 0
                    ? 'AI interpreter requires the desktop bridge — click Modify to enter LaTeX.'
                    : null,
              }
            : prev
        );
        return;
      }

      try {
        const res = await bridgeFn({ input: cleanInput, context });
        if (aiRequestIdRef.current !== reqId) return;

        const seen = new Set<string>();
        const merged: MathSuggestion[] = [];
        const aiItems = Array.isArray(res?.suggestions) ? res.suggestions : [];

        for (const item of aiItems) {
          const tex = String(item?.latex ?? '').trim();
          if (!tex || seen.has(tex)) continue;
          seen.add(tex);
          merged.push({
            label: String(item?.label || 'AI'),
            latex: tex,
            rawReplacement: `$${tex}$`,
          });
        }

        // Preserve any distinct local parser interpretations after AI results
        for (const loc of localSeed) {
          if (merged.length >= 4) break;
          if (!seen.has(loc.latex)) {
            seen.add(loc.latex);
            merged.push(loc);
          }
        }

        if (merged.length > 0) {
          setCachedAiMath(cleanInput, merged);
        }

        setSelectedMathIdx(0);
        setMathPopover((prev) => {
          if (!prev || prev.pmFrom !== pmFrom || prev.pmTo !== pmTo) return prev;
          return {
            ...prev,
            match: { ...prev.match, suggestions: merged },
            aiLoading: false,
            aiEngine: res?.engine,
            aiElapsedMs: res?.elapsedMs,
            aiError: merged.length === 0 ? res?.error || 'Could not interpret expression — try Modify.' : null,
          };
        });
      } catch (err) {
        if (aiRequestIdRef.current !== reqId) return;
        const msg = err instanceof Error ? err.message : 'AI interpretation failed';
        setMathPopover((prev) =>
          prev && prev.pmFrom === pmFrom && prev.pmTo === pmTo
            ? {
                ...prev,
                aiLoading: false,
                aiError: localSeed.length === 0 ? msg : null,
              }
            : prev
        );
      }
    },
    []
  );

  const triggerAiInterpretAtSelection = useCallback(() => {
    const ed = editorRef.current;
    if (!ed) return;

    const { state, view } = ed;
    const { selection } = state;
    const { $from } = selection;
    const parentText = $from.parent.textContent;
    const caretWindowContext = sliceCaretContextWindow(
      parentText,
      $from.parentOffset,
      Math.min(parentText.length, $from.parentOffset + (selection.to - selection.from)),
      280
    );

    // 1. If Smart Math popover is already visible, run (or re-run) AI Interpret on its current expression
    const currentPop = mathStateRef.current.mathPopover;
    if (currentPop) {
      void runAiMathInterpret(
        currentPop.match.raw,
        currentPop.pmFrom,
        currentPop.pmTo,
        currentPop.coords,
        caretWindowContext,
        currentPop.match.suggestions
      );
      return;
    }

    // 2. If user highlighted text (e.g. "3x3 identity matrix"), interpret the selection
    if (!selection.empty) {
      const selectedText = state.doc.textBetween(selection.from, selection.to, ' ').trim();
      if (!selectedText) return;
      let coords: CaretCoords;
      try {
        const c = view.coordsAtPos(selection.from);
        coords = { left: c.left, top: c.top, bottom: c.bottom };
      } catch {
        return;
      }
      void runAiMathInterpret(selectedText, selection.from, selection.to, coords, caretWindowContext);
      return;
    }

    // 3. Collapsed caret: extract natural phrase before the cursor
    const textBefore = $from.parent.textBetween(0, $from.parentOffset, ' ', ' ');
    const phrase = extractMathPhraseAtCursor(textBefore, textBefore.length);
    if (!phrase) return;

    const blockStart = $from.start();
    const pmFrom = blockStart + phrase.start;
    const pmTo = blockStart + phrase.end;
    let coords: CaretCoords;
    try {
      const c = view.coordsAtPos(selection.from);
      coords = { left: c.left, top: c.top, bottom: c.bottom };
    } catch {
      return;
    }

    void runAiMathInterpret(phrase.raw, pmFrom, pmTo, coords, caretWindowContext);
  }, [runAiMathInterpret]);

  const executeSlashCommand = useCallback((cmd: SlashCommandItem, overrideMenu?: ActiveSlashMenu | null) => {
    const ed = editorRef.current;
    const menu = overrideMenu ?? mathStateRef.current.slashMenu;
    if (!ed || !menu) return;

    // Delete the `/query` trigger text first
    ed.chain().focus().deleteRange({ from: menu.pmFrom, to: menu.pmTo }).run();
    setSlashMenu(null);
    setSelectedSlashIdx(0);

    switch (cmd.id) {
      case 'heading': {
        ed.chain().focus().setHeading({ level: 2 }).run();
        break;
      }
      case 'equation': {
        const insertPos = ed.state.selection.from;
        ed.chain()
          .focus()
          .insertContent([
            { type: 'blockMath', attrs: { latex: '' } },
            { type: 'paragraph' },
          ])
          .run();

        // Locate the newly inserted blockMath node and immediately open the live LaTeX editor above it
        requestAnimationFrame(() => {
          let foundPos: number | null = null;
          ed.state.doc.descendants((node, pos) => {
            if (node.type.name === 'blockMath' && node.attrs.latex === '' && pos >= Math.max(0, insertPos - 2)) {
              if (foundPos === null) foundPos = pos;
            }
          });
          if (foundPos !== null) {
            const domNode = ed.view.nodeDOM(foundPos) as HTMLElement | null;
            const rect = domNode
              ? domNode.getBoundingClientRect()
              : (() => {
                  const c = ed.view.coordsAtPos(foundPos);
                  return { left: c.left, top: c.top, bottom: c.bottom, width: 360 };
                })();
            openEquationEditor({
              kind: 'block',
              pos: foundPos,
              latex: '',
              rect: { left: rect.left, top: rect.top, bottom: rect.bottom, width: rect.width },
            });
          }
        });
        break;
      }
      case 'code': {
        ed.chain().focus().setNode('codeBlock', { language: 'python' }).run();
        break;
      }
      case 'diagram': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'diagram' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'plot': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'plot' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'projectile': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'projectile' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'svd': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'svd' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'fourier': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'fourier' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'prob': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'prob' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'matrix': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'matrix' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'calc': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'calc' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'circuit': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'circuit' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'chem': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'chem' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'regress': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'regress' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'complex': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'complex' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'surface3d': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'surface3d' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'vectorfield': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'vectorfield' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'quantum': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'quantum' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'optics': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'optics' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'algo': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'algo' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'solve': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'solve' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'units': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'units' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'truth': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'truth' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'stats': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'stats' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'ode': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'ode' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'thermo': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'thermo' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'bode': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'bode' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'dna': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'dna' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'pid': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'pid' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'titration': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'titration' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'bayes': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'bayes' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'automata': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'automata' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'mohr': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'mohr' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'compute': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'artifactBlock', attrs: { artifactType: 'compute' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'theorem': {
        ed.chain()
          .focus()
          .insertContent([
            {
              type: 'blockquote',
              content: [
                {
                  type: 'paragraph',
                  content: [
                    { type: 'text', text: 'Theorem: ', marks: [{ type: 'bold' }] },
                    { type: 'text', text: 'State assumptions and main result here.' },
                  ],
                },
                {
                  type: 'paragraph',
                  content: [
                    { type: 'text', text: 'Proof Sketch: ', marks: [{ type: 'italic' }] },
                    { type: 'text', text: 'Key derivation step…' },
                  ],
                },
              ],
            },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'checklist': {
        ed.chain()
          .focus()
          .insertContent([
            { type: 'taskBlock', attrs: { checked: false, text: 'Review core definitions and theorems' } },
            { type: 'taskBlock', attrs: { checked: false, text: 'Work through 2 practice derivations without notes' } },
            { type: 'taskBlock', attrs: { checked: false, text: 'Check boundary conditions & units' } },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'table': {
        ed.chain()
          .focus()
          .insertContent([
            {
              type: 'markdownTable',
              attrs: {
                rows: [
                  ['Variable', 'Meaning', 'Units'],
                  ['v₀', 'Initial velocity', 'm/s'],
                  ['θ', 'Launch angle', 'rad'],
                ],
              },
            },
            { type: 'paragraph' },
          ])
          .run();
        break;
      }
      case 'divider': {
        ed.chain().focus().setHorizontalRule().run();
        break;
      }
    }
  }, [openEquationEditor]);

  const inspectCaretContext = useCallback((ed: Editor, isRepositionOnly = false) => {
    const { state, view } = ed;
    const { selection } = state;

    const existingPop = mathStateRef.current.mathPopover;

    // Keep an active ⌘M AI-triggered popover alive if the selection still matches its range
    if (existingPop?.isAiTriggered) {
      const sameSelection =
        (selection.from === existingPop.pmFrom && selection.to === existingPop.pmTo) ||
        (selection.empty && selection.from === existingPop.pmTo);
      if (sameSelection) {
        try {
          const anchorPos = selection.empty ? selection.from : selection.from;
          const c = view.coordsAtPos(anchorPos);
          setMathPopover((prev) =>
            prev ? { ...prev, coords: { left: c.left, top: c.top, bottom: c.bottom } } : prev
          );
        } catch {
          // ignore
        }
        return;
      }
      if (!isRepositionOnly) {
        aiRequestIdRef.current++;
      }
    }

    if (!selection.empty) {
      setMathPopover(null);
      setSlashMenu(null);
      return;
    }

    const { $from } = selection;

    // Never trigger popovers inside code blocks or inline code marks
    if ($from.parent.type.name === 'codeBlock' || ed.isActive('code')) {
      setMathPopover(null);
      setSlashMenu(null);
      return;
    }

    // Use single-space leafText so character indices map 1:1 with ProseMirror offsets
    const textBefore = $from.parent.textBetween(0, $from.parentOffset, ' ', ' ');
    const blockStart = $from.start();

    let coords: CaretCoords;
    try {
      const c = view.coordsAtPos(selection.from);
      coords = { left: c.left, top: c.top, bottom: c.bottom };
    } catch {
      return;
    }

    // 1. Check Slash Command trigger: `/` at start of block or after whitespace
    const slashMatch = textBefore.match(/(?:^|\s)(\/([a-zA-Z0-9-]*))$/);
    if (slashMatch) {
      const fullSlash = slashMatch[1];
      const query = slashMatch[2];
      const pmTo = selection.from;
      const pmFrom = pmTo - fullSlash.length;
      setSlashMenu({ query, pmFrom, pmTo, coords });
      setSelectedSlashIdx(0);
      setMathPopover(null);
      return;
    } else {
      setSlashMenu(null);
    }

    // 1b. Check `[[` Wikilink Autocomplete trigger
    const wikiMatch = textBefore.match(/(\[\[([^\]\n]*))$/);
    if (wikiMatch) {
      const fullWiki = wikiMatch[1];
      const query = wikiMatch[2];
      const pmTo = selection.from;
      const pmFrom = pmTo - fullWiki.length;
      setWikilinkMenu({ query, pmFrom, pmTo, coords });
      setSelectedWikiIdx(0);
      setSlashMenu(null);
      setMathPopover(null);
      return;
    } else {
      setWikilinkMenu(null);
    }

    // 2. Check Smart Inline Math trigger at caret
    const match = detectMathAtCursor(textBefore, textBefore.length);
    if (match) {
      const pmFrom = blockStart + match.start;
      const pmTo = blockStart + match.end;
      const dismissKey = `${pmFrom}:${match.raw}`;
      if (mathStateRef.current.dismissedMathKey === dismissKey) {
        setMathPopover(null);
        return;
      }
      setMathPopover((prev) => {
        if (!prev || prev.match.raw !== match.raw || prev.pmFrom !== pmFrom) {
          setSelectedMathIdx(0);
          setCustomMathOpen(false);
          return { match, pmFrom, pmTo, coords };
        }
        // Preserve AI-enriched suggestions if same expression/range
        return {
          ...prev,
          pmTo,
          coords,
          match: prev.aiEngine || prev.aiLoading ? prev.match : match,
        };
      });
    } else {
      setMathPopover(null);
      setCustomMathOpen(false);
      if (mathStateRef.current.dismissedMathKey) {
        setDismissedMathKey(null);
      }
    }
  }, []);

  const triggerAiRef = useRef(triggerAiInterpretAtSelection);
  triggerAiRef.current = triggerAiInterpretAtSelection;

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        codeBlock: false,
      }),
      Placeholder.configure({
        placeholder: "Write naturally… type '/' for commands, x^2+4, or press ⌘M for AI math",
      }),
      ...customExtensions,
    ],
    content: markdownToTiptapDoc(content),
    editorProps: {
      attributes: {
        class: 'mushin-wysiwyg outline-none min-h-[420px] pb-32',
        spellcheck: 'false',
      },
      handlePaste: (_view, event) => {
        const items = event.clipboardData?.items;
        if (!items) return false;
        for (const item of Array.from(items)) {
          if (item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (!file) continue;
            event.preventDefault();
            const reader = new FileReader();
            reader.onload = async () => {
              const dataUrl = typeof reader.result === 'string' ? reader.result : '';
              if (!dataUrl) return;
              const base64 = dataUrl.split(',')[1] || '';
              const ws = useWorkspaceStore.getState();
              let finalSrc = dataUrl;
              let label = `Screenshot (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`;
              if (window.mushin?.saveVaultAsset && base64) {
                const saved = await window.mushin
                  .saveVaultAsset(ws.vaultPath, base64, item.type)
                  .catch(() => null);
                if (saved?.ok && saved.dataUrl) {
                  finalSrc = saved.dataUrl;
                  if (saved.relativePath) label = saved.relativePath;
                }
              }
              editorRef.current
                ?.chain()
                .focus()
                .insertContent([
                  { type: 'inlineImage', attrs: { src: finalSrc, alt: label } },
                  { type: 'paragraph' },
                ])
                .run();
              ws.showToast(
                ws.vaultPath ? `Saved screenshot to ${label}` : 'Inserted screenshot into note'
              );
            };
            reader.readAsDataURL(file);
            return true;
          }
        }
        return false;
      },
      handleKeyDown: (_view, event) => {
        const st = mathStateRef.current;

        // 0. Universal AI Math Interpretation shortcut: ⌘M / Ctrl+M
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'm') {
          event.preventDefault();
          triggerAiRef.current();
          return true;
        }

        // 1. Slash command menu keyboard navigation
        if (st.slashMenu) {
          const items = st.filteredSlashCommands;
          if (event.key === 'ArrowDown' && items.length > 0) {
            event.preventDefault();
            setSelectedSlashIdx((i) => (i + 1) % items.length);
            return true;
          }
          if (event.key === 'ArrowUp' && items.length > 0) {
            event.preventDefault();
            setSelectedSlashIdx((i) => (i - 1 + items.length) % items.length);
            return true;
          }
          if ((event.key === 'Enter' || event.key === 'Tab') && items.length > 0) {
            event.preventDefault();
            const chosen = items[Math.min(st.selectedSlashIdx, items.length - 1)];
            if (chosen) executeSlashCommand(chosen, st.slashMenu);
            return true;
          }
          if (event.key === 'Escape') {
            event.preventDefault();
            setSlashMenu(null);
            return true;
          }
        }

        // 1b. `[[` Wikilink autocomplete keyboard navigation
        if (st.wikilinkMenu) {
          const items = st.filteredWikiOptions;
          if (event.key === 'ArrowDown' && items.length > 0) {
            event.preventDefault();
            setSelectedWikiIdx((i) => (i + 1) % items.length);
            return true;
          }
          if (event.key === 'ArrowUp' && items.length > 0) {
            event.preventDefault();
            setSelectedWikiIdx((i) => (i - 1 + items.length) % items.length);
            return true;
          }
          if ((event.key === 'Enter' || event.key === 'Tab') && items.length > 0) {
            event.preventDefault();
            const chosen = items[Math.min(st.selectedWikiIdx, items.length - 1)];
            if (chosen) acceptWikilink(chosen, st.wikilinkMenu);
            return true;
          }
          if (event.key === 'Escape') {
            event.preventDefault();
            setWikilinkMenu(null);
            return true;
          }
        }

        // 2. Caret-anchored Smart Inline Math keyboard controls
        if (st.mathPopover && !st.customMathOpen) {
          const suggestions = st.mathPopover.match.suggestions;
          const active =
            suggestions.length > 0
              ? suggestions[Math.min(st.selectedMathIdx, suggestions.length - 1)]
              : null;

          if ((event.key === ' ' || event.key === 'Tab') && active) {
            event.preventDefault();
            acceptSmartMath(active.latex, event.key === ' ', st.mathPopover);
            return true;
          }
          if (event.key === 'Enter' && st.mathPopover.isAiTriggered && active) {
            event.preventDefault();
            acceptSmartMath(active.latex, false, st.mathPopover);
            return true;
          }
          if (event.key === 'ArrowDown' && suggestions.length > 1) {
            event.preventDefault();
            setSelectedMathIdx((i) => (i + 1) % suggestions.length);
            return true;
          }
          if (event.key === 'ArrowUp' && suggestions.length > 1) {
            event.preventDefault();
            setSelectedMathIdx((i) => (i - 1 + suggestions.length) % suggestions.length);
            return true;
          }
          if (event.key === 'Escape') {
            event.preventDefault();
            aiRequestIdRef.current++;
            setDismissedMathKey(`${st.mathPopover.pmFrom}:${st.mathPopover.match.raw}`);
            setMathPopover(null);
            return true;
          }
        }

        return false;
      },
    },
    onUpdate: ({ editor: ed }) => {
      if (isApplyingExternalRef.current) return;
      // Typing invalidates any in-flight ⌘M request immediately so stale popovers never flash
      aiRequestIdRef.current++;
      const md = tiptapDocToMarkdown(ed.getJSON());
      lastEmittedMarkdownRef.current = md;
      onChange(md);
      onActiveLineChange?.(ed.state.selection.$from.parent.textContent);
      inspectCaretContext(ed);
    },
    onSelectionUpdate: ({ editor: ed }) => {
      if (isApplyingExternalRef.current) return;
      onActiveLineChange?.(ed.state.selection.$from.parent.textContent);
      inspectCaretContext(ed);
    },
  });

  editorRef.current = editor;

  // Sync external note switches OR external edits (e.g. Codex Approve & Apply diff edit).
  // For same-note external edits, apply a minimal ProseMirror diff transaction so
  // undo history (⌘Z), cursor position, and focus are preserved cleanly.
  useEffect(() => {
    if (!editor) return;
    const noteChanged = lastNoteIdRef.current !== noteId;
    const contentChangedExternally = content !== lastEmittedMarkdownRef.current;

    if (!noteChanged && !contentChangedExternally) return;

    if (noteChanged) {
      lastNoteIdRef.current = noteId;
      lastEmittedMarkdownRef.current = content;
      aiRequestIdRef.current++;
      setMathPopover(null);
      setSlashMenu(null);
      setEditingMath(null);
      setDismissedMathKey(null);
      isApplyingExternalRef.current = true;
      editor.commands.setContent(markdownToTiptapDoc(content), { emitUpdate: false });
      lastEmittedMarkdownRef.current = tiptapDocToMarkdown(editor.getJSON());
      isApplyingExternalRef.current = false;
      return;
    }

    // Same-note external update (e.g., Codex Approve & Apply or Undo):
    // Apply minimal diff slice to preserve undo stack and avoid stealing/losing focus.
    const oldDoc = editor.state.doc;
    const newDoc = editor.schema.nodeFromJSON(markdownToTiptapDoc(content));

    if (newDoc.eq(oldDoc)) {
      lastEmittedMarkdownRef.current = content;
      return;
    }

    const diffStart = oldDoc.content.findDiffStart(newDoc.content);
    const diffEnd = oldDoc.content.findDiffEnd(newDoc.content);

    if (diffStart === null || diffEnd === null) {
      lastEmittedMarkdownRef.current = content;
      return;
    }

    let endA = diffEnd.a;
    let endB = diffEnd.b;
    const overlap = diffStart - Math.min(endA, endB);
    if (overlap > 0) {
      endA += overlap;
      endB += overlap;
    }

    const prevFrom = editor.state.selection.from;
    const tr = editor.state.tr;

    try {
      tr.replace(diffStart, endA, newDoc.slice(diffStart, endB));
    } catch {
      tr.replaceWith(0, oldDoc.content.size, newDoc.content);
    }

    const mappedPos = Math.max(1, Math.min(tr.mapping.map(prevFrom), tr.doc.content.size));
    try {
      tr.setSelection(TextSelection.near(tr.doc.resolve(mappedPos)));
    } catch {
      // keep ProseMirror's default mapped selection
    }

    setMathPopover(null);
    setSlashMenu(null);
    setEditingMath(null);

    isApplyingExternalRef.current = true;
    editor.view.dispatch(tr);
    lastEmittedMarkdownRef.current = tiptapDocToMarkdown(editor.getJSON());
    isApplyingExternalRef.current = false;
  }, [editor, noteId, content]);

  // Reposition popovers on scroll/resize
  useEffect(() => {
    if (!editor || (!mathPopover && !slashMenu)) return;
    const handleReposition = () => inspectCaretContext(editor, true);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [editor, mathPopover, slashMenu, inspectCaretContext]);

  // Close in-place equation edit popover on click outside
  useEffect(() => {
    if (!editingMath) return;
    const onPointerDown = (e: MouseEvent) => {
      if (editPopoverRef.current && !editPopoverRef.current.contains(e.target as globalThis.Node)) {
        setEditingMath(null);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [editingMath]);

  /* ------------------------------------------------------------------------ */
  /*  In-Place Equation Edit / Grouping Switch Handlers                       */
  /* ------------------------------------------------------------------------ */

  const applyEditedMath = (nextLatex: string, targetKind?: 'inline' | 'block') => {
    if (!editor || !editingMath) return;
    const cleanLatex = nextLatex.trim();
    const { pos, kind } = editingMath;
    const node = editor.state.doc.nodeAt(pos);
    if (!node) {
      setEditingMath(null);
      return;
    }

    if (!cleanLatex) {
      // Delete empty equation node
      editor
        .chain()
        .focus()
        .deleteRange({ from: pos, to: pos + node.nodeSize })
        .run();
      setEditingMath(null);
      return;
    }

    const finalKind = targetKind ?? kind;
    if (finalKind === kind) {
      const tr = editor.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, latex: cleanLatex });
      editor.view.dispatch(tr);
      editor.commands.focus();
    } else if (finalKind === 'block') {
      // Convert inlineMath -> blockMath
      editor
        .chain()
        .focus()
        .deleteRange({ from: pos, to: pos + node.nodeSize })
        .insertContent({ type: 'blockMath', attrs: { latex: cleanLatex } })
        .run();
    } else {
      // Convert blockMath -> paragraph containing inlineMath
      editor
        .chain()
        .focus()
        .deleteRange({ from: pos, to: pos + node.nodeSize })
        .insertContent({
          type: 'paragraph',
          content: [{ type: 'inlineMath', attrs: { latex: cleanLatex } }],
        })
        .run();
    }

    setEditingMath(null);
  };

  const deleteEditedMath = () => {
    if (!editor || !editingMath) return;
    const node = editor.state.doc.nodeAt(editingMath.pos);
    if (node) {
      editor
        .chain()
        .focus()
        .deleteRange({ from: editingMath.pos, to: editingMath.pos + node.nodeSize })
        .run();
    }
    setEditingMath(null);
  };

  const editGroupings: MathSuggestion[] = useMemo(() => {
    if (!editingMath) return [];
    return getAlternateGroupings(editDraftLatex);
  }, [editingMath, editDraftLatex]);

  const activeMathSuggestion =
    mathPopover && mathPopover.match.suggestions.length > 0
      ? mathPopover.match.suggestions[Math.min(selectedMathIdx, mathPopover.match.suggestions.length - 1)]
      : null;

  const headingModeClass = monoHeadings
    ? 'mushin-headings-mono'
    : useSerifHeadings
      ? 'mushin-headings-serif'
      : 'mushin-headings-sans';

  return (
    <div className={`relative ${headingModeClass}`}>
      {/* Scoped calm typography & ProseMirror rules respecting existing CSS tokens */}
      <style>{`
        .mushin-wysiwyg {
          color: var(--fg-2);
          font-size: 14.5px;
          line-height: 1.74;
          caret-color: var(--accent);
        }
        .mushin-wysiwyg > * + * {
          margin-top: 0.9rem;
        }
        .mushin-wysiwyg h1 {
          color: var(--fg);
          margin-top: 0.25rem;
          margin-bottom: 0.5rem;
        }
        .mushin-headings-serif .mushin-wysiwyg h1 {
          font-family: "New York", "Iowan Old Style", "Georgia", serif;
          font-size: 32px;
          line-height: 1.15;
          letter-spacing: -0.024em;
          font-weight: 400;
        }
        .mushin-headings-sans .mushin-wysiwyg h1 {
          font-size: 28px;
          line-height: 1.16;
          letter-spacing: -0.025em;
          font-weight: 600;
        }
        .mushin-headings-mono .mushin-wysiwyg h1 {
          font-family: ui-monospace, "SF Mono", "Berkeley Mono", Menlo, monospace;
          text-transform: uppercase;
          font-size: 24px;
          letter-spacing: -0.02em;
          font-weight: 400;
        }
        .mushin-wysiwyg h2 {
          color: var(--fg);
          font-size: 17.5px;
          line-height: 1.35;
          letter-spacing: -0.015em;
          font-weight: 600;
          margin-top: 1.65rem;
        }
        .mushin-wysiwyg h3 {
          color: var(--fg);
          font-size: 15px;
          line-height: 1.4;
          font-weight: 510;
          margin-top: 1.25rem;
        }
        .mushin-wysiwyg p {
          color: var(--fg-2);
        }
        .mushin-wysiwyg strong {
          color: var(--fg);
          font-weight: 600;
        }
        .mushin-wysiwyg em {
          font-style: italic;
        }
        .mushin-wysiwyg code {
          font-family: ui-monospace, "SF Mono", "Berkeley Mono", Menlo, monospace;
          font-size: 12.5px;
          background: var(--surface);
          border: 1px solid var(--border-soft);
          color: var(--fg);
          border-radius: 5px;
          padding: 0.1rem 0.35rem;
        }
        .mushin-wysiwyg pre {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 10px;
          padding: 0.9rem 1rem;
          overflow-x: auto;
          font-family: ui-monospace, "SF Mono", "Berkeley Mono", Menlo, monospace;
          font-size: 12.5px;
          line-height: 1.6;
          color: var(--fg-2);
        }
        .mushin-wysiwyg pre code {
          background: transparent;
          border: none;
          padding: 0;
          font-size: inherit;
          color: inherit;
        }
        .mushin-wysiwyg ul {
          list-style-type: disc;
          padding-left: 1.35rem;
        }
        .mushin-wysiwyg ol {
          list-style-type: decimal;
          padding-left: 1.35rem;
        }
        .mushin-wysiwyg li {
          margin-top: 0.35rem;
        }
        .mushin-wysiwyg li p {
          margin: 0;
        }
        .mushin-wysiwyg blockquote {
          border-left: 2px solid var(--accent);
          padding-left: 1rem;
          color: var(--muted);
          font-style: italic;
        }
        .mushin-wysiwyg hr {
          border: 0;
          border-top: 1px solid var(--border);
          margin: 1.5rem 0;
        }
        .mushin-wysiwyg p.is-editor-empty:first-child::before {
          content: attr(data-placeholder);
          float: left;
          color: var(--meta);
          pointer-events: none;
          height: 0;
        }
      `}</style>

      {/* Main Rich In-Place Editor Surface */}
      <EditorContent editor={editor} />

      {/* 1. CARET-ANCHORED SMART INLINE MATH + AI INTERPRETATION POPOVER */}
      {mathPopover && (
        <div
          style={getAnchoredAboveStyle(mathPopover.coords, 410)}
          className="w-[410px] max-w-[calc(100vw-32px)] shell-outer shadow-2xl"
          onMouseDown={(e) => {
            // Keep editor focus when clicking buttons (except inside custom LaTeX input)
            if ((e.target as HTMLElement).tagName !== 'INPUT') {
              e.preventDefault();
            }
          }}
        >
          <div className="shell-inner px-3 py-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] text-[var(--muted)] min-w-0">
                <span className="mono px-1.5 py-0.5 rounded bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] truncate max-w-[140px]">
                  {mathPopover.match.raw}
                </span>
                {mathPopover.aiLoading ? (
                  <span className="inline-flex items-center gap-1 text-[var(--accent)]">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Interpreting…</span>
                  </span>
                ) : (
                  <>
                    {activeMathSuggestion && (
                      <>
                        <span className="kbd">Space</span>
                        <span>or</span>
                        <span className="kbd">Tab</span>
                      </>
                    )}
                    {mathPopover.match.suggestions.length > 1 && (
                      <>
                        <span className="text-[var(--meta)]">·</span>
                        <span className="kbd">↑↓</span>
                      </>
                    )}
                    {mathPopover.aiEngine && (
                      <span className="mono text-[10px] px-1.5 py-0.5 rounded border border-[var(--border)] bg-[var(--bg)] text-[var(--accent)] shrink-0">
                        {formatMathEngineBadge(mathPopover.aiEngine, mathPopover.aiElapsedMs)}
                      </span>
                    )}
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  aiRequestIdRef.current++;
                  setDismissedMathKey(`${mathPopover.pmFrom}:${mathPopover.match.raw}`);
                  setMathPopover(null);
                }}
                className="text-[var(--muted)] hover:text-[var(--fg)] p-0.5 rounded shrink-0"
                aria-label="Dismiss math preview"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Primary + Alternate KaTeX Previews */}
            {mathPopover.match.suggestions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {mathPopover.match.suggestions.map((sug, idx) => {
                  const active = idx === selectedMathIdx;
                  return (
                    <button
                      key={`${sug.latex}-${idx}`}
                      type="button"
                      onClick={() => acceptSmartMath(sug.latex, true)}
                      onMouseEnter={() => setSelectedMathIdx(idx)}
                      className="btn-quiet px-2.5 py-1.5 rounded-[7px] border flex items-center gap-2 text-left max-w-full overflow-x-auto"
                      style={{
                        borderColor: active ? 'var(--accent)' : 'var(--border)',
                        backgroundColor: active ? 'var(--surface-elevated)' : 'var(--bg)',
                      }}
                    >
                      <MathBlock latex={sug.latex} />
                      <span className="text-[10.5px] text-[var(--muted)] shrink-0">{sug.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Loading placeholder when AI is interpreting a natural phrase with no local preview */}
            {mathPopover.aiLoading && mathPopover.match.suggestions.length === 0 && (
              <div className="px-3 py-2.5 rounded-[7px] border border-[var(--border-soft)] bg-[var(--bg)] flex items-center gap-2 text-[11.5px] text-[var(--muted)]">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent)]" />
                <span>Generating KaTeX interpretations…</span>
              </div>
            )}

            {/* Calm inline error if AI could not interpret */}
            {mathPopover.aiError && (
              <div className="text-[11px] text-[var(--muted)] px-1">{mathPopover.aiError}</div>
            )}

            {/* Action Row: AI Interpret (⌘M), Insert as Block (for matrices/display), Modify */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={mathPopover.aiLoading}
                  onClick={() => triggerAiInterpretAtSelection()}
                  className="btn-quiet px-2 py-1 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--accent)] text-[11px] text-[var(--fg-2)] hover:text-[var(--fg)] flex items-center gap-1.5 disabled:opacity-50"
                >
                  {mathPopover.aiLoading ? (
                    <Loader2 className="w-3 h-3 animate-spin text-[var(--accent)]" />
                  ) : (
                    <Sparkles className="w-3 h-3 text-[var(--accent)]" />
                  )}
                  <span>AI Interpret</span>
                  <span className="kbd">⌘M</span>
                </button>

                {activeMathSuggestion && (
                  <button
                    type="button"
                    onClick={() => acceptSmartMath(activeMathSuggestion.latex, false, mathPopover, true)}
                    className="btn-quiet px-2 py-1 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[11px] text-[var(--muted)] hover:text-[var(--fg)]"
                  >
                    As Block
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setCustomMathLatex(activeMathSuggestion?.latex ?? mathPopover.match.raw);
                  setCustomMathOpen((v) => !v);
                }}
                className="btn-quiet px-2 py-1 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[11px] text-[var(--muted)] hover:text-[var(--fg)] flex items-center gap-1"
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>Modify</span>
              </button>
            </div>

            {/* Optional inline LaTeX tweak box */}
            {customMathOpen && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (customMathLatex.trim()) {
                    acceptSmartMath(customMathLatex.trim(), true);
                  }
                }}
                className="flex items-center gap-2 pt-2 border-t border-[var(--border-soft)]"
              >
                <input
                  value={customMathLatex}
                  onChange={(e) => setCustomMathLatex(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      setCustomMathOpen(false);
                      editor?.commands.focus();
                    }
                  }}
                  placeholder="Edit LaTeX, e.g. x^{2+4}"
                  autoFocus
                  className="flex-1 h-7 px-2 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] mono text-[12px] text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                />
                <div className="px-2 py-0.5 rounded-[6px] border border-[var(--border-soft)] bg-[var(--bg)] min-w-[48px] text-center">
                  <MathBlock latex={customMathLatex || '\\;'} />
                </div>
                <button
                  type="submit"
                  className="btn-tactile h-7 px-2.5 rounded-[6px] text-[11.5px] fw-510"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
                >
                  Insert
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* 2b. CARET-ANCHORED `[[` WIKILINK AUTOCOMPLETE MENU */}
      {wikilinkMenu && (
        <div
          style={getAnchoredBelowStyle(wikilinkMenu.coords, 280)}
          className="apple-glass w-[280px] max-w-[calc(100vw-32px)] rounded-[12px] p-1.5 shadow-2xl"
          onMouseDown={(e) => e.preventDefault()}
        >
          <div className="px-2 py-1 flex items-center justify-between text-[10.5px] uppercase tracking-[0.06em] text-[var(--meta)] fw-510">
            <span>Link Note</span>
            <span className="mono lowercase">[[{wikilinkMenu.query}</span>
          </div>
          {filteredWikiOptions.length === 0 ? (
            <div className="px-2.5 py-2.5 text-[12px] text-[var(--muted)]">
              Type a note title to link or create…
            </div>
          ) : (
            <div className="space-y-0.5 mt-0.5 max-h-56 overflow-y-auto">
              {filteredWikiOptions.map((opt, idx) => {
                const active = idx === Math.min(selectedWikiIdx, filteredWikiOptions.length - 1);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => acceptWikilink(opt)}
                    onMouseEnter={() => setSelectedWikiIdx(idx)}
                    className="w-full px-2.5 py-1.5 rounded-[7px] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--surface-elevated)' : 'transparent',
                    }}
                  >
                    <span className="text-[12.5px] fw-510 text-[var(--fg)] truncate">
                      {opt.isCreate ? `+ Create "${opt.title}"` : opt.title}
                    </span>
                    <span className="mono text-[10px] text-[var(--meta)] shrink-0">
                      {opt.folder}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 2. CARET-ANCHORED `/` SLASH COMMAND MENU */}
      {slashMenu && (
        <div
          style={getAnchoredBelowStyle(slashMenu.coords, 280)}
          className="w-[280px] max-w-[calc(100vw-32px)] shell-outer shadow-2xl"
          onMouseDown={(e) => e.preventDefault()}
        >
          <div className="shell-inner p-1.5">
            <div className="px-2 py-1 flex items-center justify-between text-[10.5px] uppercase tracking-[0.06em] text-[var(--meta)] fw-510">
              <span>Insert Block</span>
              <span className="mono lowercase">/{slashMenu.query}</span>
            </div>

            {filteredSlashCommands.length === 0 ? (
              <div className="px-2.5 py-3 text-[12px] text-[var(--muted)]">
                No matching command for <span className="mono">/{slashMenu.query}</span>
              </div>
            ) : (
              <div className="space-y-0.5 mt-0.5">
                {filteredSlashCommands.map((cmd, idx) => {
                  const active = idx === Math.min(selectedSlashIdx, filteredSlashCommands.length - 1);
                  return (
                    <button
                      key={cmd.id}
                      type="button"
                      onClick={() => executeSlashCommand(cmd)}
                      onMouseEnter={() => setSelectedSlashIdx(idx)}
                      className="w-full px-2.5 py-2 rounded-[7px] flex items-center gap-2.5 text-left transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--surface-elevated)' : 'transparent',
                      }}
                    >
                      <span
                        className="w-7 h-7 rounded-[6px] border flex items-center justify-center shrink-0"
                        style={{
                          borderColor: active ? 'var(--accent)' : 'var(--border)',
                          backgroundColor: 'var(--bg)',
                          color: active ? 'var(--accent)' : 'var(--muted)',
                        }}
                      >
                        {cmd.icon}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12.5px] fw-510 text-[var(--fg)] truncate">
                            {cmd.title}
                          </span>
                          <span className="mono text-[10.5px] text-[var(--meta)] shrink-0">
                            {cmd.command}
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--muted)] truncate">
                          {cmd.description}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. IN-PLACE EQUATION EDIT & GROUPING SWITCHER POPOVER */}
      {editingMath && (
        <div
          ref={editPopoverRef}
          style={getAnchoredAboveStyle(editingMath.rect, 410, 210)}
          className="w-[410px] max-w-[calc(100vw-32px)] shell-outer shadow-2xl"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              applyEditedMath(editDraftLatex);
            }}
            className="shell-inner p-3 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[11.5px] fw-510 text-[var(--fg)]">
                  {editingMath.kind === 'block' ? 'Edit Display Equation' : 'Edit Inline Equation'}
                </span>
                <div className="inline-flex rounded-[5px] border border-[var(--border)] bg-[var(--bg)] p-0.5 text-[10.5px]">
                  <button
                    type="button"
                    onClick={() => applyEditedMath(editDraftLatex, 'inline')}
                    className={`px-1.5 py-0.5 rounded-[4px] ${
                      editingMath.kind === 'inline'
                        ? 'bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                        : 'text-[var(--muted)] hover:text-[var(--fg)]'
                    }`}
                  >
                    Inline
                  </button>
                  <button
                    type="button"
                    onClick={() => applyEditedMath(editDraftLatex, 'block')}
                    className={`px-1.5 py-0.5 rounded-[4px] ${
                      editingMath.kind === 'block'
                        ? 'bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                        : 'text-[var(--muted)] hover:text-[var(--fg)]'
                    }`}
                  >
                    Block
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingMath(null)}
                className="text-[var(--muted)] hover:text-[var(--fg)] p-0.5 rounded"
                aria-label="Close equation editor"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Live KaTeX Preview */}
            <div className="px-3 py-2.5 rounded-[7px] border border-[var(--border-soft)] bg-[var(--bg)] text-center overflow-x-auto min-h-[42px] flex items-center justify-center">
              <MathBlock latex={editDraftLatex || '\\;'} display={editingMath.kind === 'block'} />
            </div>

            {/* LaTeX Input */}
            <input
              value={editDraftLatex}
              onChange={(e) => setEditDraftLatex(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  setEditingMath(null);
                  editor?.commands.focus();
                }
              }}
              placeholder="e.g. x^{2} + 4, \\frac{a+b}{c}, \\int_{a}^{b} x^2 \\, dx"
              autoFocus
              className="w-full h-8 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] mono text-[12px] text-[var(--fg)] outline-none focus:border-[var(--accent)]"
            />

            {/* One-click Grouping Switcher (e.g. x^2 + 4 <-> x^{2+4}) */}
            {editGroupings.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <div className="text-[10.5px] uppercase tracking-[0.06em] text-[var(--meta)] fw-510">
                  Switch Grouping
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {editGroupings.map((alt) => (
                    <button
                      key={alt.latex}
                      type="button"
                      onClick={() => {
                        setEditDraftLatex(alt.latex);
                        applyEditedMath(alt.latex);
                      }}
                      className="btn-quiet px-2.5 py-1 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--accent)] hover:bg-[var(--surface-elevated)] flex items-center gap-2"
                    >
                      <MathBlock latex={alt.latex} />
                      <span className="text-[10.5px] text-[var(--muted)]">{alt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Action Footer */}
            <div className="flex items-center justify-between pt-1 border-t border-[var(--border-soft)]">
              <button
                type="button"
                onClick={deleteEditedMath}
                className="btn-quiet px-2 py-1 rounded-[6px] text-[11.5px] text-[var(--muted)] hover:text-[var(--fg)] flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
              <div className="flex items-center gap-2">
                <span className="text-[10.5px] text-[var(--meta)]">
                  <span className="kbd">Enter</span> to save
                </span>
                <button
                  type="submit"
                  className="btn-tactile h-7 px-3 rounded-[6px] text-[12px] fw-510 flex items-center gap-1"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Apply</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
