import type { NoteItem } from '../data/sampleVault';
import type { ThemeDefinition } from './themes';
import { resolveEquationNumbers } from './noteTransclusion';

interface ExtractedHeading {
  level: number;
  text: string;
  id: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonForScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section'
  );
}

const LATEX_SYMBOLS: Record<string, string> = {
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  epsilon: 'ε',
  varepsilon: 'ε',
  zeta: 'ζ',
  eta: 'η',
  theta: 'θ',
  vartheta: 'ϑ',
  iota: 'ι',
  kappa: 'κ',
  lambda: 'λ',
  mu: 'μ',
  nu: 'ν',
  xi: 'ξ',
  pi: 'π',
  rho: 'ρ',
  sigma: 'σ',
  tau: 'τ',
  upsilon: 'υ',
  phi: 'φ',
  varphi: 'φ',
  chi: 'χ',
  psi: 'ψ',
  omega: 'ω',
  Gamma: 'Γ',
  Delta: 'Δ',
  Theta: 'Θ',
  Lambda: 'Λ',
  Xi: 'Ξ',
  Pi: 'Π',
  Sigma: 'Σ',
  Phi: 'Φ',
  Psi: 'Ψ',
  Omega: 'Ω',
  times: '×',
  cdot: '·',
  pm: '±',
  mp: '∓',
  neq: '≠',
  ne: '≠',
  leq: '≤',
  le: '≤',
  geq: '≥',
  ge: '≥',
  approx: '≈',
  equiv: '≡',
  sim: '∼',
  propto: '∝',
  infty: '∞',
  partial: '∂',
  nabla: '∇',
  in: '∈',
  notin: '∉',
  subset: '⊂',
  subseteq: '⊆',
  cup: '∪',
  cap: '∩',
  forall: '∀',
  exists: '∃',
  iff: '⟺',
  implies: '⟹',
  to: '→',
  rightarrow: '→',
  leftarrow: '←',
  leftrightarrow: '↔',
  ll: '≪',
  gg: '≫',
  circ: '°',
  deg: '°',
  ldots: '…',
  cdots: '⋯',
  sum: '∑',
  prod: '∏',
  int: '∫',
  langle: '⟨',
  rangle: '⟩',
  Vert: '‖',
  vert: '|',
  quad: '&ensp;',
  qquad: '&emsp;',
  ';': '&thinsp;',
  ',': '&thinsp;',
  ':': '&thinsp;',
  '!': '',
  ' ': '&nbsp;',
};

const BLACKBOARD: Record<string, string> = {
  R: 'ℝ',
  C: 'ℂ',
  N: 'ℕ',
  Z: 'ℤ',
  Q: 'ℚ',
  E: '𝔼',
  P: 'ℙ',
};

const MATH_FUNCS = new Set([
  'sin',
  'cos',
  'tan',
  'cot',
  'sec',
  'csc',
  'arcsin',
  'arccos',
  'arctan',
  'sinh',
  'cosh',
  'tanh',
  'log',
  'ln',
  'exp',
  'det',
  'dim',
  'ker',
  'rank',
  'tr',
  'min',
  'max',
  'arg',
  'lim',
  'sup',
  'inf',
  'span',
]);

function readBracedGroup(src: string, startIdx: number): { content: string; nextIdx: number } {
  let i = startIdx;
  while (i < src.length && src[i] === ' ') i++;
  if (i >= src.length) return { content: '', nextIdx: i };
  if (src[i] !== '{') {
    if (src[i] === '\\') {
      const m = src.slice(i).match(/^\\[a-zA-Z]+|^\\./);
      if (m) return { content: m[0], nextIdx: i + m[0].length };
    }
    return { content: src[i], nextIdx: i + 1 };
  }
  let depth = 0;
  let j = i;
  for (; j < src.length; j++) {
    if (src[j] === '{') depth++;
    else if (src[j] === '}') {
      depth--;
      if (depth === 0) {
        return { content: src.slice(i + 1, j), nextIdx: j + 1 };
      }
    }
  }
  return { content: src.slice(i + 1), nextIdx: src.length };
}

/**
 * Zero-dependency offline LaTeX -> semantic HTML mathematical typesetter.
 * Supports fractions, radicals, superscripts/subscripts, Greek symbols,
 * blackboard bold, bold vectors, trig/operator functions, and large operators.
 */
function renderLatexToHtml(rawLatex: string): string {
  const src = rawLatex.trim();
  let out = '';
  let i = 0;

  while (i < src.length) {
    const ch = src[i];

    if (ch === '\\') {
      const cmdMatch = src.slice(i + 1).match(/^([a-zA-Z]+|[^a-zA-Z\s]|\s)/);
      if (!cmdMatch) {
        i++;
        continue;
      }
      const cmd = cmdMatch[1];
      i += 1 + cmd.length;

      if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac') {
        const num = readBracedGroup(src, i);
        const den = readBracedGroup(src, num.nextIdx);
        i = den.nextIdx;
        out += `<span class="m-frac"><span class="m-num">${renderLatexToHtml(num.content)}</span><span class="m-den">${renderLatexToHtml(den.content)}</span></span>`;
        continue;
      }

      if (cmd === 'sqrt') {
        const arg = readBracedGroup(src, i);
        i = arg.nextIdx;
        out += `<span class="m-sqrt"><span class="m-rad">√</span><span class="m-rad-body">${renderLatexToHtml(arg.content)}</span></span>`;
        continue;
      }

      if (cmd === 'mathbb') {
        const arg = readBracedGroup(src, i);
        i = arg.nextIdx;
        const mapped = BLACKBOARD[arg.content.trim()] || escapeHtml(arg.content);
        out += `<span class="m-bb">${mapped}</span>`;
        continue;
      }

      if (cmd === 'mathbf' || cmd === 'boldsymbol' || cmd === 'bm') {
        const arg = readBracedGroup(src, i);
        i = arg.nextIdx;
        out += `<span class="m-bf">${renderLatexToHtml(arg.content)}</span>`;
        continue;
      }

      if (cmd === 'text' || cmd === 'mathrm' || cmd === 'operatorname') {
        const arg = readBracedGroup(src, i);
        i = arg.nextIdx;
        out += `<span class="m-rm">${escapeHtml(arg.content)}</span>`;
        continue;
      }

      if (cmd === 'hat') {
        const arg = readBracedGroup(src, i);
        i = arg.nextIdx;
        out += `<span class="m-accent">${renderLatexToHtml(arg.content)}&#770;</span>`;
        continue;
      }

      if (cmd === 'vec') {
        const arg = readBracedGroup(src, i);
        i = arg.nextIdx;
        out += `<span class="m-accent">${renderLatexToHtml(arg.content)}&#8407;</span>`;
        continue;
      }

      if (cmd === 'bar' || cmd === 'overline') {
        const arg = readBracedGroup(src, i);
        i = arg.nextIdx;
        out += `<span class="m-bar">${renderLatexToHtml(arg.content)}</span>`;
        continue;
      }

      if (cmd === 'left' || cmd === 'right') {
        continue;
      }

      if (cmd === 'sum' || cmd === 'prod' || cmd === 'int') {
        const sym = LATEX_SYMBOLS[cmd];
        out += `<span class="m-bigop">${sym}</span>`;
        continue;
      }

      if (MATH_FUNCS.has(cmd)) {
        out += `<span class="m-fn">${cmd}</span>`;
        continue;
      }

      if (cmd in LATEX_SYMBOLS) {
        const sym = LATEX_SYMBOLS[cmd];
        const isBinaryOp = ['times', 'cdot', 'pm', 'mp', 'neq', 'ne', 'leq', 'le', 'geq', 'ge', 'approx', 'equiv', 'iff', 'implies', 'to', 'rightarrow', 'leftarrow', 'in', 'notin', 'll', 'gg'].includes(cmd);
        out += isBinaryOp ? `<span class="m-op">${sym}</span>` : sym;
        continue;
      }

      out += escapeHtml(cmd);
      continue;
    }

    if (ch === '^' || ch === '_') {
      const tag = ch === '^' ? 'sup' : 'sub';
      const grp = readBracedGroup(src, i + 1);
      i = grp.nextIdx;
      out += `<${tag} class="m-${tag}">${renderLatexToHtml(grp.content)}</${tag}>`;
      continue;
    }

    if (ch === '{' || ch === '}') {
      i++;
      continue;
    }

    if (ch === '=' || ch === '+' || ch === '-' || ch === '<' || ch === '>') {
      const display = ch === '-' ? '−' : escapeHtml(ch);
      out += `<span class="m-op">${display}</span>`;
      i++;
      continue;
    }

    if (/[a-zA-Z]/.test(ch)) {
      out += `<var class="m-var">${ch}</var>`;
      i++;
      continue;
    }

    out += escapeHtml(ch);
    i++;
  }

  return out;
}

function renderInlineMarkdown(text: string): string {
  // Split out inline math $...$ and inline code `...` first so formatting doesn't corrupt them
  const tokens: Array<{ type: 'text' | 'math' | 'code'; value: string }> = [];
  let i = 0;

  while (i < text.length) {
    if (text[i] === '`') {
      const end = text.indexOf('`', i + 1);
      if (end > i) {
        tokens.push({ type: 'code', value: text.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }
    if (text[i] === '$' && text[i + 1] !== '$') {
      const end = text.indexOf('$', i + 1);
      if (end > i) {
        tokens.push({ type: 'math', value: text.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }
    let nextSpecial = text.length;
    const nextTick = text.indexOf('`', i + 1);
    const nextDollar = text.indexOf('$', i + 1);
    if (nextTick !== -1 && nextTick < nextSpecial) nextSpecial = nextTick;
    if (nextDollar !== -1 && nextDollar < nextSpecial) nextSpecial = nextDollar;
    tokens.push({ type: 'text', value: text.slice(i, nextSpecial) });
    i = nextSpecial;
  }

  return tokens
    .map((tok) => {
      if (tok.type === 'code') {
        return `<code class="md-code">${escapeHtml(tok.value)}</code>`;
      }
      if (tok.type === 'math') {
        return `<span class="math-inline">${renderLatexToHtml(tok.value)}</span>`;
      }
      let safe = escapeHtml(tok.value);
      // [[wikilinks]]
      safe = safe.replace(/\[\[([^\]]+)\]\]/g, (_m, inner) => {
        const clean = String(inner).split('|').pop() || inner;
        return `<span class="wikilink">${clean}</span>`;
      });
      // **bold**
      safe = safe.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      // *italic*
      safe = safe.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');
      return safe;
    })
    .join('');
}

function renderMarkdownDocument(rawContent: string): { html: string; headings: ExtractedHeading[]; wikilinks: string[] } {
  const content = resolveEquationNumbers(rawContent).resolvedMarkdown;
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const headings: ExtractedHeading[] = [];
  const usedIds = new Map<string, number>();
  const wikilinksSet = new Set<string>();

  const linkRegex = /\[\[([^\]]+)\]\]/g;
  let lm: RegExpExecArray | null;
  while ((lm = linkRegex.exec(content)) !== null) {
    const label = lm[1].split('|')[0].trim();
    if (label) wikilinksSet.add(label);
  }

  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Skip HTML artifact comments and :::artifact directives
    if (/^<!--\s*artifact:/i.test(trimmed) || /^:::artifact\s+/i.test(trimmed)) {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      out.push(
        `<pre class="md-pre">${lang ? `<span class="md-pre-lang">${escapeHtml(lang)}</span>` : ''}<code>${escapeHtml(codeLines.join('\n'))}</code></pre>`
      );
      continue;
    }

    // Block math $$...$$
    if (trimmed.startsWith('$$')) {
      if (trimmed.endsWith('$$') && trimmed.length > 4) {
        const eq = trimmed.slice(2, -2).trim();
        out.push(`<div class="eq-block"><div class="math-display">${renderLatexToHtml(eq)}</div></div>`);
        i++;
        continue;
      }
      const mathLines: string[] = [trimmed.slice(2)];
      i++;
      while (i < lines.length && !lines[i].trim().endsWith('$$')) {
        mathLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) {
        const closing = lines[i].trim();
        mathLines.push(closing.slice(0, -2));
        i++;
      }
      out.push(`<div class="eq-block"><div class="math-display">${renderLatexToHtml(mathLines.join('\n'))}</div></div>`);
      continue;
    }

    // Headings
    const hMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const rawText = hMatch[2].trim();
      const baseSlug = `sec-${slugify(rawText)}`;
      const count = usedIds.get(baseSlug) || 0;
      usedIds.set(baseSlug, count + 1);
      const id = count === 0 ? baseSlug : `${baseSlug}-${count + 1}`;
      headings.push({ level, text: rawText.replace(/[*`$]/g, ''), id });
      out.push(`<h${level} id="${id}" class="md-h${level}">${renderInlineMarkdown(rawText)}</h${level}>`);
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      out.push('<hr class="md-hr" />');
      i++;
      continue;
    }

    // Markdown pipe table (| Col 1 | Col 2 |\n| --- | --- |\n| ... |)
    if (
      trimmed.startsWith('|') &&
      i + 1 < lines.length &&
      /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])
    ) {
      const parseRow = (rowLine: string) =>
        rowLine
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
      const headers = parseRow(lines[i]);
      i += 2; // skip header + separator
      const bodyRows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        bodyRows.push(parseRow(lines[i]));
        i++;
      }
      const thead = `<thead><tr>${headers.map((h) => `<th>${renderInlineMarkdown(h)}</th>`).join('')}</tr></thead>`;
      const tbody =
        bodyRows.length > 0
          ? `<tbody>${bodyRows
              .map(
                (r) =>
                  `<tr>${headers
                    .map((_, idx) => `<td>${renderInlineMarkdown(r[idx] ?? '')}</td>`)
                    .join('')}</tr>`
              )
              .join('')}</tbody>`
          : '';
      out.push(`<div class="md-table-wrap"><table class="md-table">${thead}${tbody}</table></div>`);
      continue;
    }

    // Blockquote or Obsidian-style Callout (> [!NOTE|TIP|WARNING|IMPORTANT|EXAM|THEOREM] Title)
    if (trimmed.startsWith('>')) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      const calloutMatch = qLines[0]?.match(/^\[!(NOTE|TIP|WARNING|IMPORTANT|EXAM|THEOREM)\]\s*(.*)$/i);
      if (calloutMatch) {
        const kind = calloutMatch[1].toLowerCase();
        const title = calloutMatch[2].trim() || calloutMatch[1].toUpperCase();
        const body = qLines.slice(1).join('\n').trim();
        out.push(
          `<div class="md-callout md-callout-${kind}"><div class="md-callout-title"><span class="md-callout-badge">${escapeHtml(calloutMatch[1].toUpperCase())}</span><span>${renderInlineMarkdown(title)}</span></div>${body ? `<div class="md-callout-body">${renderInlineMarkdown(body)}</div>` : ''}</div>`
        );
      } else {
        out.push(`<blockquote class="md-quote">${renderInlineMarkdown(qLines.join(' '))}</blockquote>`);
      }
      continue;
    }

    // Interactive checklist (- [ ] / - [x])
    if (/^[-*+]\s+\[([ xX])\]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+\[([ xX])\]\s+/.test(lines[i].trim())) {
        const m = lines[i].trim().match(/^[-*+]\s+\[([ xX])\]\s+(.*)$/);
        if (m) {
          const checked = m[1].toLowerCase() === 'x';
          items.push(
            `<li class="md-task-item${checked ? ' done' : ''}"><label><input type="checkbox"${checked ? ' checked' : ''} /><span>${renderInlineMarkdown(m[2])}</span></label></li>`
          );
        }
        i++;
      }
      out.push(`<ul class="md-task-list">${items.join('')}</ul>`);
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(`<li>${renderInlineMarkdown(lines[i].trim().replace(/^[-*+]\s+/, ''))}</li>`);
        i++;
      }
      out.push(`<ul class="md-ul">${items.join('')}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(`<li>${renderInlineMarkdown(lines[i].trim().replace(/^\d+\.\s+/, ''))}</li>`);
        i++;
      }
      out.push(`<ol class="md-ol">${items.join('')}</ol>`);
      continue;
    }

    // Paragraph (coalesce consecutive plain lines)
    const pLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,3}\s|[-*+]\s|\d+\.\s|>|```|\$\$|---|\*\*\*|<!--\s*artifact:|:::artifact\s+)/.test(lines[i].trim())
    ) {
      pLines.push(lines[i].trim());
      i++;
    }
    out.push(`<p class="md-p">${renderInlineMarkdown(pLines.join(' '))}</p>`);
  }

  return { html: out.join('\n'), headings, wikilinks: Array.from(wikilinksSet) };
}

function buildProjectileArtifactMarkup(): string {
  return `
  <section class="shell-outer artifact-card" id="mushin-projectile-sim" aria-label="Projectile Trajectory Simulation">
    <div class="shell-header">
      <div class="shell-title-group">
        <span class="shell-title">Projectile Trajectory Simulation</span>
        <span class="pill-tag mono">Interactive Artifact</span>
      </div>
      <div class="shell-actions">
        <button type="button" class="btn-chip" id="proj-launch-btn">Launch</button>
        <button type="button" class="btn-chip active" id="proj-drag-btn" aria-pressed="true">Air Drag: On</button>
      </div>
    </div>
    <div class="shell-inner">
      <div class="metrics-grid">
        <div class="metric-box">
          <div class="metric-label">Range (Vacuum / Drag)</div>
          <div class="metric-val mono" id="proj-range">58.7 m</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">Max Height (H)</div>
          <div class="metric-val mono" id="proj-height">14.7 m</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">Flight Time (T)</div>
          <div class="metric-val mono" id="proj-time">3.46 s</div>
        </div>
      </div>

      <div class="svg-stage">
        <svg id="proj-svg" viewBox="0 0 540 200" width="100%" height="200" role="img" aria-label="Projectile trajectory curve">
          <line x1="30" y1="44" x2="516" y2="44" stroke="var(--border-soft)" stroke-width="1" />
          <line x1="30" y1="90" x2="516" y2="90" stroke="var(--border-soft)" stroke-width="1" />
          <line x1="30" y1="136" x2="516" y2="136" stroke="var(--border-soft)" stroke-width="1" />
          <line x1="30" y1="178" x2="516" y2="178" stroke="var(--border)" stroke-width="1.2" />
          <line x1="34" y1="16" x2="34" y2="178" stroke="var(--border)" stroke-width="1.2" />
          <path id="proj-vac-area" fill="var(--accent)" opacity="0.08" d="" />
          <path id="proj-vac-path" fill="none" stroke="var(--accent)" stroke-width="2.4" stroke-linecap="round" d="" />
          <path id="proj-drag-path" fill="none" stroke="var(--muted)" stroke-width="1.8" stroke-dasharray="5 4" stroke-linecap="round" d="" />
          <circle id="proj-apex-dot" cx="0" cy="0" r="3.5" fill="var(--accent)" />
          <text id="proj-apex-label" x="0" y="0" fill="var(--muted)" font-size="10" class="mono"></text>
          <circle id="proj-anim-dot" cx="34" cy="178" r="4.5" fill="var(--fg)" stroke="var(--accent)" stroke-width="2" style="display:none" />
          <text x="512" y="194" text-anchor="end" fill="var(--meta)" font-size="10" class="mono">x (meters)</text>
          <text x="40" y="24" fill="var(--meta)" font-size="10" class="mono">y (m)</text>
        </svg>
        <div class="legend-row mono">
          <span><i class="legend-swatch solid"></i> Vacuum parabola</span>
          <span id="proj-drag-legend"><i class="legend-swatch dashed"></i> Quadratic air drag (F<sub>d</sub> = −cv²v̂)</span>
        </div>
      </div>

      <div class="sliders-grid-3">
        <label class="slider-field">
          <div class="slider-head"><span>Velocity v₀</span><span class="mono" id="proj-v0-val">24 m/s</span></div>
          <input type="range" id="proj-v0" min="10" max="40" step="1" value="24" />
        </label>
        <label class="slider-field">
          <div class="slider-head"><span>Launch Angle θ</span><span class="mono" id="proj-angle-val">45°</span></div>
          <input type="range" id="proj-angle" min="10" max="80" step="1" value="45" />
        </label>
        <label class="slider-field">
          <div class="slider-head"><span>Gravity g</span><span class="mono" id="proj-g-val">9.81 m/s²</span></div>
          <input type="range" id="proj-g" min="1.62" max="24.79" step="0.05" value="9.81" />
        </label>
      </div>

      <div class="preset-row">
        <span class="preset-label">Gravity presets:</span>
        <button type="button" class="btn-chip sm" data-g="1.62">Moon 1.62</button>
        <button type="button" class="btn-chip sm" data-g="3.72">Mars 3.72</button>
        <button type="button" class="btn-chip sm active" data-g="9.81">Earth 9.81</button>
        <button type="button" class="btn-chip sm" data-g="24.79">Jupiter 24.79</button>
      </div>
    </div>
  </section>`;
}

function buildSvdArtifactMarkup(): string {
  return `
  <section class="shell-outer artifact-card" id="mushin-svd-sim" aria-label="Eckart-Young SVD Low-Rank Spectrum">
    <div class="shell-header">
      <div class="shell-title-group">
        <span class="shell-title">Eckart–Young Low-Rank Spectrum</span>
        <span class="pill-tag mono">Interactive Artifact</span>
      </div>
      <div class="shell-actions">
        <span class="mono svd-badge" id="svd-summary-badge">k = 4 · 97.6% Frobenius energy</span>
      </div>
    </div>
    <div class="shell-inner">
      <div class="metrics-grid">
        <div class="metric-box">
          <div class="metric-label">Retained Energy (∑σᵢ² / ∑σ²)</div>
          <div class="metric-val mono" id="svd-energy">97.6%</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">Relative Error ‖A − Aₖ‖<sub>F</sub> / ‖A‖<sub>F</sub></div>
          <div class="metric-val mono" id="svd-error">15.4%</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">Effective Compression</div>
          <div class="metric-val mono" id="svd-compression">2.5× fewer params</div>
        </div>
      </div>

      <div class="svd-visual-split">
        <div class="svd-bars-stage" id="svd-bars" role="group" aria-label="Singular value spectrum bars"></div>
        <div class="svd-matrix-box">
          <div class="svd-matrix-caption mono">Rank-<span id="svd-matrix-k">4</span> Matrix A<sub>k</sub> Preview</div>
          <div class="svd-matrix-grid" id="svd-matrix-grid" aria-label="Low-rank matrix approximation grid"></div>
        </div>
      </div>

      <label class="slider-field svd-slider-row">
        <div class="slider-head">
          <span>Retained Singular Values (k) — click any bar or drag slider</span>
          <span class="mono" id="svd-k-val">k = 4 / 10</span>
        </div>
        <input type="range" id="svd-k" min="1" max="10" step="1" value="4" />
      </label>
    </div>
  </section>`;
}

function buildMindMapMarkup(): string {
  return `
  <section class="shell-outer mindmap-card" id="mushin-mindmap-panel" style="display:none;" aria-label="Mini Knowledge Mind Map">
    <div class="shell-header">
      <div class="shell-title-group">
        <span class="shell-title">Mini Knowledge Mind Map</span>
        <span class="pill-tag mono" id="mm-stats-pill">Concepts & Sections</span>
      </div>
      <div class="shell-actions">
        <span class="mm-hint" id="mm-hint-text">Click a section node to jump</span>
        <button type="button" class="btn-chip sm" id="mm-close-btn">Hide</button>
      </div>
    </div>
    <div class="shell-inner mindmap-inner">
      <svg id="mushin-mindmap-svg" viewBox="0 0 680 260" width="100%" height="260" role="img" aria-label="Note Knowledge Mind Map"></svg>
    </div>
  </section>`;
}

function buildPlotArtifactMarkup(customExpr?: string): string {
  const f1 = escapeHtml(customExpr?.trim() || 'sin(2*x) * exp(-0.18 * abs(x))');
  const f2 = customExpr?.trim() ? '' : 'exp(-0.18 * abs(x))';
  return `
  <section class="shell-outer artifact-card" id="mushin-plot-sim" aria-label="Interactive Function Plotter">
    <div class="artifact-head">
      <div class="artifact-title-row">
        <span class="artifact-title">Interactive Function Plotter</span>
        <span class="artifact-badge">Interactive Artifact</span>
      </div>
      <div class="artifact-actions">
        <button type="button" class="btn-chip plot-preset" data-f1="sin(2*x) * exp(-0.18 * abs(x))" data-f2="exp(-0.18 * abs(x))">Damped Wave</button>
        <button type="button" class="btn-chip plot-preset" data-f1="0.15*x^3 - x" data-f2="0.45*x^2 - 1">Cubic &amp; Deriv</button>
        <button type="button" class="btn-chip plot-preset" data-f1="exp(-x^2 / 2)" data-f2="-x * exp(-x^2 / 2)">Gaussian</button>
        <button type="button" class="btn-chip plot-preset" data-f1="sin(2*x) / (2*x)" data-f2="cos(x) * 0.5">Sinc</button>
      </div>
    </div>
    <div class="shell-inner artifact-body">
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-bottom:12px;">
        <label style="display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:7px;border:1px solid var(--border);background:var(--bg);font-size:12px;">
          <span style="width:8px;height:8px;border-radius:99px;background:var(--accent);flex-shrink:0;"></span>
          <span class="mono" style="color:var(--muted);">f(x) =</span>
          <input id="plot-f1" type="text" value="${f1}" style="flex:1;background:transparent;border:none;outline:none;color:var(--fg);font-family:ui-monospace,monospace;font-size:12px;" />
        </label>
        <label style="display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:7px;border:1px solid var(--border);background:var(--bg);font-size:12px;">
          <span style="width:8px;height:8px;border-radius:99px;background:var(--muted);flex-shrink:0;"></span>
          <span class="mono" style="color:var(--muted);">g(x) =</span>
          <input id="plot-f2" type="text" value="${f2}" style="flex:1;background:transparent;border:none;outline:none;color:var(--fg);font-family:ui-monospace,monospace;font-size:12px;" />
        </label>
      </div>
      <div id="plot-err" class="mono" style="font-size:11px;color:#f87171;min-height:14px;margin-bottom:6px;"></div>
      <div class="sim-canvas-wrap" style="padding:8px;">
        <svg id="plot-svg" viewBox="0 0 520 210" style="width:100%;height:210px;display:block;cursor:crosshair;">
          <line x1="0" y1="105" x2="520" y2="105" stroke="var(--border)" stroke-width="1" />
          <line x1="260" y1="0" x2="260" y2="210" stroke="var(--border)" stroke-width="1" />
          <line x1="130" y1="0" x2="130" y2="210" stroke="var(--border-soft)" stroke-width="1" />
          <line x1="390" y1="0" x2="390" y2="210" stroke="var(--border-soft)" stroke-width="1" />
          <line x1="0" y1="52.5" x2="520" y2="52.5" stroke="var(--border-soft)" stroke-width="1" />
          <line x1="0" y1="157.5" x2="520" y2="157.5" stroke="var(--border-soft)" stroke-width="1" />
          <path id="plot-path-g" fill="none" stroke="var(--muted)" stroke-width="1.5" stroke-dasharray="4 4" stroke-linecap="round" />
          <path id="plot-path-f" fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linecap="round" />
          <line id="plot-xhair" x1="0" y1="0" x2="0" y2="210" stroke="var(--border)" stroke-dasharray="2 3" stroke-width="1" style="display:none;" />
          <circle id="plot-dot" cx="0" cy="0" r="4" fill="var(--accent)" style="display:none;" />
        </svg>
        <div class="mono" style="display:flex;justify-content:space-between;font-size:11px;color:var(--muted);margin-top:6px;">
          <span id="plot-readout">Hover curve to inspect exact (x, f(x)) coordinates</span>
          <span id="plot-span-label">x ∈ [-8, 8]</span>
        </div>
      </div>
      <div class="slider-group" style="margin-top:12px;">
        <div class="slider-label-row">
          <span>Domain Span</span>
          <span class="mono" id="plot-dom-val">±8</span>
        </div>
        <input id="plot-domain" type="range" min="2" max="20" step="1" value="8" />
      </div>
    </div>
  </section>`;
}

function buildFourierArtifactMarkup(): string {
  return `
  <section class="shell-outer artifact-card" id="mushin-fourier-sim" aria-label="Fourier Series Synthesizer">
    <div class="shell-header">
      <div class="shell-title-group">
        <span class="shell-title">Fourier Series Synthesizer</span>
        <span class="pill-tag mono">Interactive Artifact</span>
      </div>
      <div class="shell-actions">
        <button type="button" class="btn-chip sm fourier-wave active" data-wave="square">Square</button>
        <button type="button" class="btn-chip sm fourier-wave" data-wave="sawtooth">Sawtooth</button>
        <button type="button" class="btn-chip sm fourier-wave" data-wave="triangle">Triangle</button>
      </div>
    </div>
    <div class="shell-inner">
      <div class="svg-stage">
        <svg viewBox="0 0 520 176" class="sim-svg">
          <line x1="24" y1="88" x2="496" y2="88" stroke="var(--border)" stroke-dasharray="3 4" />
          <path id="fourier-target" fill="none" stroke="var(--border)" stroke-width="1.5" stroke-dasharray="4 4" />
          <path id="fourier-approx" fill="none" stroke="var(--accent)" stroke-width="2.2" />
        </svg>
      </div>
      <div class="sliders-grid-3" style="grid-template-columns:1fr 1fr;margin-top:12px;">
        <label class="slider-field">
          <div class="slider-head"><span>Harmonics (N)</span><span class="mono" id="fourier-n-val">5</span></div>
          <input type="range" id="fourier-n" min="1" max="15" step="1" value="5" />
        </label>
        <label class="slider-field">
          <div class="slider-head"><span>Frequency (ω)</span><span class="mono" id="fourier-w-val">1×</span></div>
          <input type="range" id="fourier-w" min="1" max="4" step="1" value="1" />
        </label>
      </div>
      <div class="mono" style="display:flex;justify-content:space-between;font-size:11px;color:var(--muted);margin-top:10px;">
        <span id="fourier-eq">Fourier partial sum</span>
        <span id="fourier-rms" style="color:var(--fg);">RMS Error: 0.000</span>
      </div>
    </div>
  </section>`;
}

function buildComputeArtifactMarkup(): string {
  return `
  <section class="shell-outer artifact-card" id="mushin-compute-sim" aria-label="STEM Compute Cell">
    <div class="shell-header">
      <div class="shell-title-group">
        <span class="shell-title">STEM Compute Cell</span>
        <span class="pill-tag mono">Offline Live Eval</span>
      </div>
    </div>
    <div class="shell-inner">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
        <textarea id="compute-script" rows="6" spellcheck="false" class="mono" style="width:100%;padding:10px;border-radius:7px;border:1px solid var(--border);background:var(--bg);color:var(--fg);font-size:12px;line-height:1.55;resize:vertical;"># Offline STEM Compute Cell
v0 = 24
theta = 45 * pi / 180
g = 9.81
range_m = v0^2 * sin(2 * theta) / g
max_h = (v0 * sin(theta))^2 / (2 * g)</textarea>
        <div id="compute-output" class="mono" style="padding:10px;border-radius:7px;border:1px solid var(--border-soft);background:var(--bg);font-size:12px;line-height:1.7;"></div>
      </div>
    </div>
  </section>`;
}

function buildMatrixArtifactMarkup(): string {
  return `
  <section class="shell-outer artifact-card" id="mushin-matrix-sim" aria-label="2x2 Matrix & Eigenvalue Playground">
    <div class="shell-header">
      <div class="shell-title-group">
        <span class="shell-title">2×2 Matrix &amp; Eigenvalue Playground</span>
        <span class="pill-tag mono">Interactive Artifact</span>
      </div>
    </div>
    <div class="shell-inner" style="display:grid;grid-template-columns:1fr 1fr;gap:14px;align-items:center;">
      <div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;max-width:170px;margin-bottom:12px;">
          <input id="mat-00" type="number" step="0.1" value="1.6" class="mono" style="height:34px;text-align:center;border-radius:6px;border:1px solid var(--border);background:var(--bg);color:var(--fg);" />
          <input id="mat-01" type="number" step="0.1" value="0.5" class="mono" style="height:34px;text-align:center;border-radius:6px;border:1px solid var(--border);background:var(--bg);color:var(--fg);" />
          <input id="mat-10" type="number" step="0.1" value="0.2" class="mono" style="height:34px;text-align:center;border-radius:6px;border:1px solid var(--border);background:var(--bg);color:var(--fg);" />
          <input id="mat-11" type="number" step="0.1" value="1.1" class="mono" style="height:34px;text-align:center;border-radius:6px;border:1px solid var(--border);background:var(--bg);color:var(--fg);" />
        </div>
        <div id="mat-stats" class="mono" style="font-size:12px;color:var(--muted);line-height:1.7;"></div>
      </div>
      <div class="svg-stage">
        <svg viewBox="0 0 220 184" class="sim-svg" style="height:184px;">
          <line x1="12" y1="92" x2="208" y2="92" stroke="var(--border-soft)" />
          <line x1="110" y1="12" x2="110" y2="172" stroke="var(--border-soft)" />
          <path id="mat-orig" fill="none" stroke="var(--border)" stroke-dasharray="3 3" />
          <path id="mat-map" fill="var(--accent)" fill-opacity="0.15" stroke="var(--accent)" stroke-width="2" />
        </svg>
      </div>
    </div>
  </section>`;
}

function buildProbArtifactMarkup(): string {
  return `
  <section class="shell-outer artifact-card" id="mushin-prob-sim" aria-label="Normal Probability Explorer">
    <div class="shell-header">
      <div class="shell-title-group">
        <span class="shell-title">Probability Distribution Explorer (Normal)</span>
        <span class="pill-tag mono">Interactive Artifact</span>
      </div>
    </div>
    <div class="shell-inner">
      <div class="svg-stage">
        <svg viewBox="0 0 520 176" class="sim-svg">
          <line x1="28" y1="152" x2="492" y2="152" stroke="var(--border)" />
          <path id="prob-shade" fill="var(--accent)" fill-opacity="0.25" />
          <path id="prob-curve" fill="none" stroke="var(--accent)" stroke-width="2.2" />
        </svg>
      </div>
      <div class="sliders-grid-3" style="grid-template-columns:repeat(4,1fr);margin-top:12px;">
        <label class="slider-field"><div class="slider-head"><span>μ</span><span class="mono" id="prob-mu-v">0.0</span></div><input id="prob-mu" type="range" min="-3" max="3" step="0.1" value="0" /></label>
        <label class="slider-field"><div class="slider-head"><span>σ</span><span class="mono" id="prob-sd-v">1.2</span></div><input id="prob-sd" type="range" min="0.4" max="2.5" step="0.1" value="1.2" /></label>
        <label class="slider-field"><div class="slider-head"><span>a</span><span class="mono" id="prob-a-v">-1.0</span></div><input id="prob-a" type="range" min="-5" max="5" step="0.2" value="-1" /></label>
        <label class="slider-field"><div class="slider-head"><span>b</span><span class="mono" id="prob-b-v">1.5</span></div><input id="prob-b" type="range" min="-5" max="5" step="0.2" value="1.5" /></label>
      </div>
      <div id="prob-summary" class="mono" style="margin-top:10px;font-size:11.5px;color:var(--accent);font-weight:500;"></div>
    </div>
  </section>`;
}

function buildInlineInteractiveScript(
  hasProjectile: boolean,
  hasSvd: boolean,
  hasPlot: boolean,
  hasFourier: boolean,
  hasCompute: boolean,
  hasMatrix: boolean,
  hasProb: boolean,
  mindMapData: { title: string; folder: string; backlinks: string[]; headings: ExtractedHeading[] }
): string {
  const parts: string[] = [];

  parts.push(`(function() {
  // 1. Reader Theme Toggle (Exported Mushin Theme <-> High-Contrast Light/Dark)
  var themeBtn = document.getElementById('mushin-theme-toggle');
  if (themeBtn) {
    themeBtn.addEventListener('click', function() {
      var alt = document.documentElement.getAttribute('data-reader-alt') === '1';
      document.documentElement.setAttribute('data-reader-alt', alt ? '0' : '1');
      themeBtn.textContent = alt ? themeBtn.getAttribute('data-label-default') : themeBtn.getAttribute('data-label-alt');
    });
  }

  // 2. Toggleable Mini Knowledge Mind Map
  var mmData = ${safeJsonForScript(mindMapData)};
  var mmToggle = document.getElementById('mushin-mindmap-toggle');
  var mmPanel = document.getElementById('mushin-mindmap-panel');
  var mmClose = document.getElementById('mm-close-btn');
  var mmSvg = document.getElementById('mushin-mindmap-svg');
  var mmStats = document.getElementById('mm-stats-pill');
  var mmHint = document.getElementById('mm-hint-text');
  var mmRendered = false;

  function trunc(str, max) {
    return str.length > max ? str.slice(0, max - 1) + '…' : str;
  }

  function svgEl(tag, attrs) {
    var el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (var k in attrs) {
      if (Object.prototype.hasOwnProperty.call(attrs, k)) el.setAttribute(k, String(attrs[k]));
    }
    return el;
  }

  function renderMindMap() {
    if (!mmSvg || mmRendered) return;
    mmRendered = true;
    var leftItems = (mmData.backlinks || []).slice(0, 6);
    var rightItems = (mmData.headings || []).slice(0, 6);
    if (mmStats) {
      mmStats.textContent = leftItems.length + ' links · ' + rightItems.length + ' sections';
    }

    var cx = 340, cy = 130;
    var edgeLayer = svgEl('g', {});
    var nodeLayer = svgEl('g', {});
    mmSvg.appendChild(edgeLayer);
    mmSvg.appendChild(nodeLayer);

    // Subtle column captions
    var capL = svgEl('text', { x: 24, y: 22, fill: 'var(--meta)', 'font-size': 10, class: 'mono' });
    capL.textContent = 'LINKED CONCEPTS';
    nodeLayer.appendChild(capL);
    var capR = svgEl('text', { x: 656, y: 22, 'text-anchor': 'end', fill: 'var(--meta)', 'font-size': 10, class: 'mono' });
    capR.textContent = 'NOTE SECTIONS';
    nodeLayer.appendChild(capR);

    function addBranch(items, side) {
      var n = items.length;
      if (n === 0) {
        var empty = svgEl('text', {
          x: side === 'left' ? 115 : 565,
          y: cy + 4,
          'text-anchor': 'middle',
          fill: 'var(--meta)',
          'font-size': 11
        });
        empty.textContent = side === 'left' ? 'No linked concepts' : 'Single-section note';
        nodeLayer.appendChild(empty);
        return;
      }
      var topY = 52;
      var botY = 224;
      for (var i = 0; i < n; i++) {
        var y = n === 1 ? cy : topY + ((botY - topY) * i) / (n - 1);
        var x = side === 'left' ? 124 : 556;
        var ctrlX = side === 'left' ? 235 : 445;
        var item = items[i];
        var label = typeof item === 'string' ? item : item.text;

        var path = svgEl('path', {
          d: 'M ' + cx + ' ' + cy + ' C ' + ctrlX + ' ' + cy + ', ' + ctrlX + ' ' + y + ', ' + x + ' ' + y,
          fill: 'none',
          stroke: side === 'left' ? 'var(--accent)' : 'var(--border)',
          'stroke-width': 1.5,
          opacity: side === 'left' ? 0.55 : 0.9
        });
        edgeLayer.appendChild(path);

        var g = svgEl('g', { style: 'cursor:pointer' });
        var pillW = 196;
        var pillH = 26;
        var rx = side === 'left' ? x - pillW + 24 : x - 24;
        var rect = svgEl('rect', {
          x: rx,
          y: y - pillH / 2,
          width: pillW,
          height: pillH,
          rx: 7,
          fill: 'var(--surface-elevated)',
          stroke: 'var(--border)',
          'stroke-width': 1
        });
        var dot = svgEl('circle', {
          cx: side === 'left' ? rx + pillW - 11 : rx + 11,
          cy: y,
          r: 3.5,
          fill: side === 'left' ? 'var(--accent)' : 'var(--muted)'
        });
        var txt = svgEl('text', {
          x: side === 'left' ? rx + pillW - 22 : rx + 22,
          y: y + 4,
          'text-anchor': side === 'left' ? 'end' : 'start',
          fill: 'var(--fg-2)',
          'font-size': 11.5
        });
        txt.textContent = trunc(label, 24);

        g.appendChild(rect);
        g.appendChild(dot);
        g.appendChild(txt);
        nodeLayer.appendChild(g);

        (function(edgeRef, rectRef, itemRef, sideRef, labelRef) {
          g.addEventListener('mouseenter', function() {
            edgeRef.setAttribute('stroke', 'var(--accent)');
            edgeRef.setAttribute('stroke-width', '2.2');
            edgeRef.setAttribute('opacity', '1');
            rectRef.setAttribute('stroke', 'var(--accent)');
            if (mmHint) mmHint.textContent = sideRef === 'left' ? 'Concept link: ' + labelRef : 'Jump to: ' + labelRef;
          });
          g.addEventListener('mouseleave', function() {
            edgeRef.setAttribute('stroke', sideRef === 'left' ? 'var(--accent)' : 'var(--border)');
            edgeRef.setAttribute('stroke-width', '1.5');
            edgeRef.setAttribute('opacity', sideRef === 'left' ? '0.55' : '0.9');
            rectRef.setAttribute('stroke', 'var(--border)');
            if (mmHint) mmHint.textContent = 'Click a section node to jump';
          });
          g.addEventListener('click', function() {
            if (sideRef === 'right' && itemRef && itemRef.id) {
              var target = document.getElementById(itemRef.id);
              if (target) {
                target.scrollIntoView({ behavior: 'smooth', block: 'center' });
                target.classList.add('sec-flash');
                setTimeout(function() { target.classList.remove('sec-flash'); }, 1200);
              }
            } else if (mmHint) {
              mmHint.textContent = 'Linked concept in vault: ' + labelRef;
            }
          });
        })(path, rect, item, side, label);
      }
    }

    addBranch(leftItems, 'left');
    addBranch(rightItems, 'right');

    // Center hub node
    var hubW = 164, hubH = 44;
    var hub = svgEl('rect', {
      x: cx - hubW / 2,
      y: cy - hubH / 2,
      width: hubW,
      height: hubH,
      rx: 10,
      fill: 'var(--bg)',
      stroke: 'var(--accent)',
      'stroke-width': 1.8
    });
    var hubFolder = svgEl('text', {
      x: cx,
      y: cy - 5,
      'text-anchor': 'middle',
      fill: 'var(--accent)',
      'font-size': 9.5,
      class: 'mono'
    });
    hubFolder.textContent = trunc((mmData.folder || 'NOTE').toUpperCase(), 20);
    var hubTitle = svgEl('text', {
      x: cx,
      y: cy + 11,
      'text-anchor': 'middle',
      fill: 'var(--fg)',
      'font-size': 12,
      'font-weight': 600
    });
    hubTitle.textContent = trunc(mmData.title || 'Note', 20);
    nodeLayer.appendChild(hub);
    nodeLayer.appendChild(hubFolder);
    nodeLayer.appendChild(hubTitle);
  }

  function setMindMapOpen(open) {
    if (!mmPanel || !mmToggle) return;
    mmPanel.style.display = open ? 'block' : 'none';
    mmToggle.classList.toggle('active', open);
    mmToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) renderMindMap();
  }

  if (mmToggle) {
    mmToggle.addEventListener('click', function() {
      var isOpen = mmPanel && mmPanel.style.display !== 'none';
      setMindMapOpen(!isOpen);
    });
  }
  if (mmClose) {
    mmClose.addEventListener('click', function() { setMindMapOpen(false); });
  }
`);

  if (hasProjectile) {
    parts.push(`
  // 3. Interactive Projectile Motion Simulator
  (function initProjectile() {
    var v0El = document.getElementById('proj-v0');
    var angEl = document.getElementById('proj-angle');
    var gEl = document.getElementById('proj-g');
    var dragBtn = document.getElementById('proj-drag-btn');
    var launchBtn = document.getElementById('proj-launch-btn');
    if (!v0El || !angEl || !gEl) return;

    var showDrag = true;
    var animId = null;
    var latestVacPts = [];
    var presetBtns = document.querySelectorAll('#mushin-projectile-sim [data-g]');

    function update() {
      var v0 = parseFloat(v0El.value);
      var angle = parseFloat(angEl.value);
      var g = parseFloat(gEl.value);

      document.getElementById('proj-v0-val').textContent = v0.toFixed(0) + ' m/s';
      document.getElementById('proj-angle-val').textContent = angle.toFixed(0) + '°';
      document.getElementById('proj-g-val').textContent = g.toFixed(2) + ' m/s²';

      var rad = (angle * Math.PI) / 180;
      var vx0 = v0 * Math.cos(rad);
      var vy0 = v0 * Math.sin(rad);
      var totalT = (2 * vy0) / g;
      var maxR = vx0 * totalT;
      var peakH = (vy0 * vy0) / (2 * g);

      var w = 540, h = 200, padX = 34, padRight = 24, padTop = 20, padBot = 22;
      var plotW = w - padX - padRight;
      var plotH = h - padTop - padBot;
      var scaleX = plotW / Math.max(95, maxR * 1.06);
      var scaleY = plotH / Math.max(38, peakH * 1.22);

      var ptsVac = [];
      latestVacPts = [];
      var steps = 56;
      for (var i = 0; i <= steps; i++) {
        var t = (totalT * i) / steps;
        var x = vx0 * t;
        var y = Math.max(0, vy0 * t - 0.5 * g * t * t);
        var sx = padX + x * scaleX;
        var sy = h - padBot - y * scaleY;
        ptsVac.push(sx.toFixed(1) + ',' + sy.toFixed(1));
        latestVacPts.push([sx, sy]);
      }

      // Quadratic air drag integration
      var ptsDrag = [];
      var dx = 0, dy = 0, vx = vx0, vy = vy0;
      var dt = 0.03, k = 0.014, dragRange = 0;
      for (var j = 0; j < 260; j++) {
        var dsx = padX + dx * scaleX;
        var dsy = h - padBot - Math.max(0, dy) * scaleY;
        ptsDrag.push(dsx.toFixed(1) + ',' + dsy.toFixed(1));
        var speed = Math.hypot(vx, vy);
        vx += -k * speed * vx * dt;
        vy += (-g - k * speed * vy) * dt;
        dx += vx * dt;
        dy += vy * dt;
        dragRange = dx;
        if (dy < 0 && j > 2) break;
      }

      var vacD = 'M ' + ptsVac.join(' L ');
      var areaD = vacD + ' L ' + (padX + maxR * scaleX).toFixed(1) + ',' + (h - padBot) + ' L ' + padX + ',' + (h - padBot) + ' Z';
      document.getElementById('proj-vac-path').setAttribute('d', vacD);
      document.getElementById('proj-vac-area').setAttribute('d', areaD);

      var dragPathEl = document.getElementById('proj-drag-path');
      var dragLegend = document.getElementById('proj-drag-legend');
      dragPathEl.setAttribute('d', 'M ' + ptsDrag.join(' L '));
      dragPathEl.style.display = showDrag ? 'block' : 'none';
      if (dragLegend) dragLegend.style.opacity = showDrag ? '1' : '0.35';

      var apexX = padX + (maxR / 2) * scaleX;
      var apexY = h - padBot - peakH * scaleY;
      var apexDot = document.getElementById('proj-apex-dot');
      var apexLbl = document.getElementById('proj-apex-label');
      apexDot.setAttribute('cx', apexX.toFixed(1));
      apexDot.setAttribute('cy', apexY.toFixed(1));
      apexLbl.setAttribute('x', (apexX + 7).toFixed(1));
      apexLbl.setAttribute('y', Math.max(16, apexY - 6).toFixed(1));
      apexLbl.textContent = 'H=' + peakH.toFixed(1) + 'm';

      document.getElementById('proj-range').textContent = showDrag
        ? maxR.toFixed(1) + 'm / ' + dragRange.toFixed(1) + 'm'
        : maxR.toFixed(1) + ' m';
      document.getElementById('proj-height').textContent = peakH.toFixed(1) + ' m';
      document.getElementById('proj-time').textContent = totalT.toFixed(2) + ' s';

      presetBtns.forEach(function(b) {
        var val = parseFloat(b.getAttribute('data-g'));
        b.classList.toggle('active', Math.abs(val - g) < 0.08);
      });
    }

    v0El.addEventListener('input', update);
    angEl.addEventListener('input', update);
    gEl.addEventListener('input', update);

    if (dragBtn) {
      dragBtn.addEventListener('click', function() {
        showDrag = !showDrag;
        dragBtn.textContent = showDrag ? 'Air Drag: On' : 'Air Drag: Off';
        dragBtn.classList.toggle('active', showDrag);
        dragBtn.setAttribute('aria-pressed', showDrag ? 'true' : 'false');
        update();
      });
    }

    presetBtns.forEach(function(btn) {
      btn.addEventListener('click', function() {
        gEl.value = btn.getAttribute('data-g');
        update();
      });
    });

    if (launchBtn) {
      launchBtn.addEventListener('click', function() {
        if (animId) cancelAnimationFrame(animId);
        var dot = document.getElementById('proj-anim-dot');
        if (!dot || latestVacPts.length < 2) return;
        dot.style.display = 'block';
        var start = performance.now();
        var dur = 950;
        function step(now) {
          var p = Math.min(1, (now - start) / dur);
          var idx = Math.min(latestVacPts.length - 1, Math.floor(p * (latestVacPts.length - 1)));
          dot.setAttribute('cx', latestVacPts[idx][0].toFixed(1));
          dot.setAttribute('cy', latestVacPts[idx][1].toFixed(1));
          if (p < 1) {
            animId = requestAnimationFrame(step);
          } else {
            setTimeout(function() { dot.style.display = 'none'; }, 350);
          }
        }
        animId = requestAnimationFrame(step);
      });
    }

    update();
  })();
`);
  }

  if (hasSvd) {
    parts.push(`
  // 4. Interactive SVD Low-Rank Spectrum Simulator
  (function initSvd() {
    var kEl = document.getElementById('svd-k');
    var barsHost = document.getElementById('svd-bars');
    var gridHost = document.getElementById('svd-matrix-grid');
    if (!kEl || !barsHost || !gridHost) return;

    var spectrum = [94, 72, 54, 39, 26, 17, 11, 7, 4, 2];
    var totalSq = spectrum.reduce(function(acc, v) { return acc + v * v; }, 0);

    // Deterministic 8x8 basis modes for visual rank-k matrix approximation
    var N = 8;
    var cells = [];
    for (var r = 0; r < N; r++) {
      for (var c = 0; c < N; c++) {
        var cell = document.createElement('div');
        cell.className = 'svd-cell';
        gridHost.appendChild(cell);
        cells.push({ el: cell, r: r, c: c });
      }
    }

    var barCols = [];
    spectrum.forEach(function(val, idx) {
      var col = document.createElement('button');
      col.type = 'button';
      col.className = 'svd-bar-col';
      col.title = 'Set rank k = ' + (idx + 1) + ' (σ' + (idx + 1) + ' = ' + val + ')';
      col.innerHTML =
        '<div class="svd-bar-track"><div class="svd-bar-fill" style="height:' + val + '%"></div></div>' +
        '<span class="mono svd-bar-lbl">σ' + (idx + 1) + '</span>';
      col.addEventListener('click', function() {
        kEl.value = String(idx + 1);
        update();
      });
      barsHost.appendChild(col);
      barCols.push(col);
    });

    function update() {
      var k = parseInt(kEl.value, 10) || 1;
      var keptSq = 0;
      for (var i = 0; i < k; i++) keptSq += spectrum[i] * spectrum[i];
      var energyPct = (keptSq / totalSq) * 100;
      var errPct = Math.sqrt(Math.max(0, 1 - keptSq / totalSq)) * 100;
      var ratio = (10 / k).toFixed(1);

      document.getElementById('svd-summary-badge').textContent = 'k = ' + k + ' · ' + energyPct.toFixed(1) + '% Frobenius energy';
      document.getElementById('svd-energy').textContent = energyPct.toFixed(1) + '%';
      document.getElementById('svd-error').textContent = errPct.toFixed(1) + '%';
      document.getElementById('svd-compression').textContent = ratio + '× compact';
      document.getElementById('svd-k-val').textContent = 'k = ' + k + ' / 10';
      document.getElementById('svd-matrix-k').textContent = String(k);

      barCols.forEach(function(col, idx) {
        col.classList.toggle('active', idx < k);
      });

      // Synthesize visual rank-k outer-product reconstruction A_k = sum_{m=1..k} sigma_m u_m v_m^T
      var vals = [];
      var maxAbs = 0.001;
      for (var p = 0; p < cells.length; p++) {
        var r = cells[p].r, c = cells[p].c;
        var acc = 0;
        for (var m = 0; m < k; m++) {
          var u = Math.cos(((r + 0.5) * (m + 1) * Math.PI) / N);
          var v = Math.cos(((c + 0.5) * (m + 1) * Math.PI) / N + (m % 2) * 0.45);
          acc += spectrum[m] * u * v;
        }
        vals.push(acc);
        if (Math.abs(acc) > maxAbs) maxAbs = Math.abs(acc);
      }

      for (var q = 0; q < cells.length; q++) {
        var norm = (vals[q] / maxAbs + 1) / 2; // 0..1
        var opacity = (0.12 + norm * 0.84).toFixed(2);
        cells[q].el.style.opacity = opacity;
      }
    }

    kEl.addEventListener('input', update);
    update();
  })();
`);
  }

  if (hasPlot) {
    parts.push(`
  // 4. Interactive Offline Function Plotter (safe zero-eval parser)
  (function() {
    var f1El = document.getElementById('plot-f1');
    var f2El = document.getElementById('plot-f2');
    var domEl = document.getElementById('plot-domain');
    var svgEl = document.getElementById('plot-svg');
    if (!f1El || !domEl || !svgEl) return;

    var FUNCS = {
      sin: Math.sin, cos: Math.cos, tan: Math.tan,
      asin: Math.asin, acos: Math.acos, atan: Math.atan,
      sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
      exp: Math.exp, ln: Math.log, log: Math.log10,
      sqrt: Math.sqrt, abs: Math.abs, floor: Math.floor, ceil: Math.ceil
    };

    function compile(expr) {
      var s = (expr || '').trim();
      if (!s) return { fn: null };
      var toks = [], i = 0;
      while (i < s.length) {
        var ch = s[i];
        if (/\\s/.test(ch)) { i++; continue; }
        if (/[0-9.]/.test(ch)) {
          var num = '';
          while (i < s.length && /[0-9.]/.test(s[i])) num += s[i++];
          toks.push({ t: 'n', v: Number(num) });
        } else if (/[a-zA-Z]/.test(ch)) {
          var id = '';
          while (i < s.length && /[a-zA-Z0-9]/.test(s[i])) id += s[i++];
          toks.push({ t: 'i', v: id.toLowerCase() });
        } else if ('+-*/^()'.indexOf(ch) >= 0) {
          toks.push({ t: ch, v: ch }); i++;
        } else {
          return { fn: null, err: 'Unexpected: ' + ch };
        }
      }
      var out = [];
      for (var k = 0; k < toks.length; k++) {
        var cur = toks[k], prev = out[out.length - 1];
        if (prev) {
          var pVal = prev.t === 'n' || prev.t === ')' || (prev.t === 'i' && !FUNCS[prev.v]);
          var cVal = cur.t === 'n' || cur.t === '(' || cur.t === 'i';
          if (pVal && cVal) out.push({ t: '*', v: '*' });
        }
        out.push(cur);
      }
      function run(xVal) {
        var p = 0;
        function add() {
          var l = mul();
          while (p < out.length && (out[p].t === '+' || out[p].t === '-')) {
            var op = out[p++].t;
            l = op === '+' ? l + mul() : l - mul();
          }
          return l;
        }
        function mul() {
          var l = un();
          while (p < out.length && (out[p].t === '*' || out[p].t === '/')) {
            var op = out[p++].t;
            l = op === '*' ? l * un() : l / un();
          }
          return l;
        }
        function un() {
          if (p < out.length && (out[p].t === '+' || out[p].t === '-')) {
            var op = out[p++].t;
            var v = un();
            return op === '-' ? -v : v;
          }
          return pow();
        }
        function pow() {
          var b = prim();
          if (p < out.length && out[p].t === '^') { p++; return Math.pow(b, un()); }
          return b;
        }
        function prim() {
          var tk = out[p++];
          if (!tk) throw new Error('Incomplete expression');
          if (tk.t === 'n') return tk.v;
          if (tk.t === 'i') {
            if (tk.v === 'x') return xVal;
            if (tk.v === 'pi') return Math.PI;
            if (tk.v === 'e') return Math.E;
            if (FUNCS[tk.v]) {
              if (out[p] && out[p].t === '(') {
                p++; var a = add();
                if (!out[p] || out[p].t !== ')') throw new Error('Missing )');
                p++; return FUNCS[tk.v](a);
              }
              return FUNCS[tk.v](un());
            }
            throw new Error('Unknown: ' + tk.v);
          }
          if (tk.t === '(') {
            var a2 = add();
            if (!out[p] || out[p].t !== ')') throw new Error('Missing )');
            p++; return a2;
          }
          throw new Error('Syntax error');
        }
        var res = add();
        if (p < out.length) throw new Error('Unexpected token');
        return res;
      }
      try { run(1); return { fn: run }; } catch (e) { return { fn: null, err: e.message }; }
    }

    var fn1 = null, fn2 = null;
    function buildPath(fn, dom, yMax) {
      if (!fn) return '';
      var segs = [], cur = [], steps = 220;
      for (var i = 0; i <= steps; i++) {
        var x = -dom + (2 * dom * i) / steps;
        var y = fn(x);
        if (!isFinite(y) || Math.abs(y) > yMax * 4) {
          if (cur.length > 1) segs.push('M ' + cur.join(' L '));
          cur = [];
          continue;
        }
        var px = ((x + dom) / (2 * dom)) * 520;
        var py = 105 - (y / yMax) * 91;
        cur.push(px.toFixed(1) + ',' + py.toFixed(1));
      }
      if (cur.length > 1) segs.push('M ' + cur.join(' L '));
      return segs.join(' ');
    }

    function updatePlot() {
      var dom = Number(domEl.value);
      var yMax = Math.max(1.8, dom * 0.35);
      document.getElementById('plot-dom-val').textContent = '±' + dom;
      document.getElementById('plot-span-label').textContent = 'x ∈ [-' + dom + ', ' + dom + ']';
      var c1 = compile(f1El.value);
      var c2 = f2El && f2El.value.trim() ? compile(f2El.value) : { fn: null };
      fn1 = c1.fn; fn2 = c2.fn;
      document.getElementById('plot-err').textContent = c1.err || c2.err || '';
      document.getElementById('plot-path-f').setAttribute('d', buildPath(fn1, dom, yMax));
      document.getElementById('plot-path-g').setAttribute('d', buildPath(fn2, dom, yMax));
    }

    svgEl.addEventListener('mousemove', function(e) {
      var rect = svgEl.getBoundingClientRect();
      var dom = Number(domEl.value);
      var yMax = Math.max(1.8, dom * 0.35);
      var ratio = (e.clientX - rect.left) / Math.max(1, rect.width);
      var x = -dom + ratio * 2 * dom;
      var px = ratio * 520;
      var xhair = document.getElementById('plot-xhair');
      var dot = document.getElementById('plot-dot');
      xhair.setAttribute('x1', px.toFixed(1));
      xhair.setAttribute('x2', px.toFixed(1));
      xhair.style.display = 'block';
      var y1 = fn1 ? fn1(x) : NaN;
      var y2 = fn2 ? fn2(x) : NaN;
      if (isFinite(y1) && Math.abs(y1) <= yMax * 1.1) {
        dot.setAttribute('cx', px.toFixed(1));
        dot.setAttribute('cy', (105 - (y1 / yMax) * 91).toFixed(1));
        dot.style.display = 'block';
      } else {
        dot.style.display = 'none';
      }
      var msg = 'x = ' + x.toFixed(2) + '  ·  f(x) = ' + (isFinite(y1) ? y1.toFixed(3) : '—');
      if (isFinite(y2)) msg += '  ·  g(x) = ' + y2.toFixed(3);
      document.getElementById('plot-readout').textContent = msg;
    });

    svgEl.addEventListener('mouseleave', function() {
      document.getElementById('plot-xhair').style.display = 'none';
      document.getElementById('plot-dot').style.display = 'none';
      document.getElementById('plot-readout').textContent = 'Hover curve to inspect exact (x, f(x)) coordinates';
    });

    document.querySelectorAll('.plot-preset').forEach(function(btn) {
      btn.addEventListener('click', function() {
        f1El.value = btn.getAttribute('data-f1') || '';
        if (f2El) f2El.value = btn.getAttribute('data-f2') || '';
        updatePlot();
      });
    });

    f1El.addEventListener('input', updatePlot);
    if (f2El) f2El.addEventListener('input', updatePlot);
    domEl.addEventListener('input', updatePlot);
    updatePlot();
  })();
`);
  }

  if (hasFourier) {
    parts.push(`
  (function() {
    var root = document.getElementById('mushin-fourier-sim');
    if (!root) return;
    var wave = 'square';
    var nEl = document.getElementById('fourier-n');
    var wEl = document.getElementById('fourier-w');
    function updateFourier() {
      var N = Number(nEl.value) || 5;
      var freq = Number(wEl.value) || 1;
      document.getElementById('fourier-n-val').textContent = String(N);
      document.getElementById('fourier-w-val').textContent = freq + '×';
      var steps = 160, tPts = [], aPts = [], sqErr = 0;
      for (var i = 0; i <= steps; i++) {
        var xNorm = (i / steps) * 2 * Math.PI * freq;
        var sx = 24 + (i / steps) * 472;
        var phase = ((xNorm % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
        var ideal = wave === 'square' ? (phase < Math.PI ? 1 : -1)
          : wave === 'sawtooth' ? (1 - phase / Math.PI)
          : (phase < Math.PI ? (-1 + 2 * phase / Math.PI) : (3 - 2 * phase / Math.PI));
        var sum = 0;
        for (var k = 1; k <= N; k++) {
          if (wave === 'square') {
            var n = 2 * k - 1;
            sum += (4 / (Math.PI * n)) * Math.sin(n * xNorm);
          } else if (wave === 'sawtooth') {
            sum += (2 / (Math.PI * k)) * Math.sin(k * xNorm);
          } else {
            var nt = 2 * k - 1;
            var sgn = k % 2 === 1 ? -1 : 1;
            sum += (sgn * 8 * Math.cos(nt * xNorm)) / (Math.PI * Math.PI * nt * nt);
          }
        }
        sqErr += (ideal - sum) * (ideal - sum);
        tPts.push(sx.toFixed(1) + ',' + (88 - ideal * 56).toFixed(1));
        aPts.push(sx.toFixed(1) + ',' + (88 - sum * 56).toFixed(1));
      }
      document.getElementById('fourier-target').setAttribute('d', 'M ' + tPts.join(' L '));
      document.getElementById('fourier-approx').setAttribute('d', 'M ' + aPts.join(' L '));
      document.getElementById('fourier-rms').textContent = 'RMS Error: ' + Math.sqrt(sqErr / (steps + 1)).toFixed(3);
      document.getElementById('fourier-eq').textContent = wave.toUpperCase() + ' · N = ' + N + ' harmonics · ω = ' + freq + '×';
    }
    root.querySelectorAll('.fourier-wave').forEach(function(btn) {
      btn.addEventListener('click', function() {
        wave = btn.getAttribute('data-wave') || 'square';
        root.querySelectorAll('.fourier-wave').forEach(function(b) { b.classList.remove('active'); });
        btn.classList.add('active');
        updateFourier();
      });
    });
    nEl.addEventListener('input', updateFourier);
    wEl.addEventListener('input', updateFourier);
    updateFourier();
  })();
`);
  }

  if (hasCompute) {
    parts.push(`
  (function() {
    var root = document.getElementById('mushin-compute-sim');
    if (!root) return;
    var ta = document.getElementById('compute-script');
    var out = document.getElementById('compute-output');
    var FNS = { sin: Math.sin, cos: Math.cos, tan: Math.tan, exp: Math.exp, ln: Math.log, log: Math.log10, sqrt: Math.sqrt, abs: Math.abs };
    function evalSafe(expr) {
      var toks = [], i = 0;
      while (i < expr.length) {
        var c = expr[i];
        if (/\\s/.test(c)) { i++; continue; }
        if (/[0-9.]/.test(c)) { var n = ''; while (i < expr.length && /[0-9.]/.test(expr[i])) n += expr[i++]; toks.push({ t: 'n', v: Number(n) }); continue; }
        if (/[a-zA-Z]/.test(c)) { var id = ''; while (i < expr.length && /[a-zA-Z0-9_]/.test(expr[i])) id += expr[i++]; toks.push({ t: 'id', v: id.toLowerCase() }); continue; }
        if ('()+-*/^'.indexOf(c) !== -1) { toks.push({ t: c, v: c }); i++; continue; }
        return NaN;
      }
      var p = 0;
      function pk() { return toks[p]; }
      function parseAdd() { var l = parseMul(); while (pk() && (pk().t === '+' || pk().t === '-')) { var op = toks[p++].t; var r = parseMul(); l = op === '+' ? l + r : l - r; } return l; }
      function parseMul() { var l = parsePow(); while (pk() && (pk().t === '*' || pk().t === '/')) { var op = toks[p++].t; var r = parsePow(); l = op === '*' ? l * r : l / r; } return l; }
      function parsePow() { var l = parseUn(); if (pk() && pk().t === '^') { p++; return Math.pow(l, parsePow()); } return l; }
      function parseUn() { if (pk() && pk().t === '-') { p++; return -parseUn(); } if (pk() && pk().t === '+') { p++; return parseUn(); } return parsePri(); }
      function parsePri() {
        var tk = pk(); if (!tk) return NaN;
        if (tk.t === 'n') { p++; return tk.v; }
        if (tk.t === '(') { p++; var v = parseAdd(); if (pk() && pk().t === ')') p++; return v; }
        if (tk.t === 'id') {
          p++;
          if (tk.v === 'pi') return Math.PI;
          if (tk.v === 'e') return Math.E;
          if (FNS[tk.v] && pk() && pk().t === '(') { p++; var arg = parseAdd(); if (pk() && pk().t === ')') p++; return FNS[tk.v](arg); }
        }
        return NaN;
      }
      var res = parseAdd();
      return p === toks.length ? res : NaN;
    }
    function runCell() {
      var vars = {}, html = [];
      ta.value.split('\\n').forEach(function(raw) {
        var s = raw.trim();
        if (!s || s[0] === '#' || s.slice(0, 2) === '//') return;
        var m = s.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\\s*=\\s*(.+)$/);
        var name = m ? m[1] : 'result';
        var rhs = m ? m[2] : s;
        var expanded = rhs.replace(/\\b([a-zA-Z_][a-zA-Z0-9_]*)\\b/g, function(w, _p, off, full) {
          if (full[off + w.length] === '(') return w;
          var k = w.toLowerCase();
          return (k in vars) ? (vars[k] < 0 ? '(' + vars[k] + ')' : String(vars[k])) : w;
        });
        var val = evalSafe(expanded);
        if (!isNaN(val) && isFinite(val)) {
          if (m) vars[name.toLowerCase()] = val;
          html.push('<div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--border-soft);padding:2px 0;"><span style="color:var(--muted);">' + name + '</span><span style="color:var(--accent);font-weight:500;">' + Number(val.toFixed(6)) + '</span></div>');
        } else {
          html.push('<div style="color:#f87171;">' + name + ': syntax error</div>');
        }
      });
      out.innerHTML = html.join('') || '<span style="color:var(--muted);">Type expressions to evaluate…</span>';
    }
    ta.addEventListener('input', runCell);
    runCell();
  })();
`);
  }

  if (hasMatrix) {
    parts.push(`
  (function() {
    var root = document.getElementById('mushin-matrix-sim');
    if (!root) return;
    var ids = ['mat-00', 'mat-01', 'mat-10', 'mat-11'];
    function updateMat() {
      var a = Number(document.getElementById('mat-00').value) || 0;
      var b = Number(document.getElementById('mat-01').value) || 0;
      var c = Number(document.getElementById('mat-10').value) || 0;
      var d = Number(document.getElementById('mat-11').value) || 0;
      var det = a * d - b * c, tr = a + d, disc = tr * tr - 4 * det;
      var eig = disc >= 0
        ? ((tr + Math.sqrt(disc)) / 2).toFixed(2) + ', ' + ((tr - Math.sqrt(disc)) / 2).toFixed(2)
        : (tr / 2).toFixed(2) + ' ± ' + (Math.sqrt(-disc) / 2).toFixed(2) + 'i';
      document.getElementById('mat-stats').innerHTML =
        'det(A) = <b>' + det.toFixed(3) + '</b> · tr(A) = <b>' + tr.toFixed(3) + '</b><br/>λ = <span style="color:var(--accent);">' + eig + '</span>';
      var oPts = [], mPts = [];
      for (var i = 0; i <= 64; i++) {
        var t = (i / 64) * 2 * Math.PI, x = Math.cos(t), y = Math.sin(t);
        oPts.push((110 + x * 34).toFixed(1) + ',' + (92 - y * 34).toFixed(1));
        mPts.push((110 + (a * x + b * y) * 34).toFixed(1) + ',' + (92 - (c * x + d * y) * 34).toFixed(1));
      }
      document.getElementById('mat-orig').setAttribute('d', 'M ' + oPts.join(' L ') + ' Z');
      document.getElementById('mat-map').setAttribute('d', 'M ' + mPts.join(' L ') + ' Z');
    }
    ids.forEach(function(id) { document.getElementById(id).addEventListener('input', updateMat); });
    updateMat();
  })();
`);
  }

  if (hasProb) {
    parts.push(`
  (function() {
    var root = document.getElementById('mushin-prob-sim');
    if (!root) return;
    function erf(x) {
      var s = x < 0 ? -1 : 1, ax = Math.abs(x), t = 1 / (1 + 0.3275911 * ax);
      return s * (1 - (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) * Math.exp(-ax * ax));
    }
    function cdf(x, mu, sd) { return 0.5 * (1 + erf((x - mu) / (sd * Math.SQRT2))); }
    function updateProb() {
      var mu = Number(document.getElementById('prob-mu').value) || 0;
      var sd = Math.max(0.2, Number(document.getElementById('prob-sd').value) || 1);
      var ra = Number(document.getElementById('prob-a').value) || -1;
      var rb = Number(document.getElementById('prob-b').value) || 1;
      var a = Math.min(ra, rb), b = Math.max(ra, rb);
      document.getElementById('prob-mu-v').textContent = mu.toFixed(1);
      document.getElementById('prob-sd-v').textContent = sd.toFixed(1);
      document.getElementById('prob-a-v').textContent = a.toFixed(1);
      document.getElementById('prob-b-v').textContent = b.toFixed(1);
      var maxY = 1 / (sd * Math.sqrt(2 * Math.PI)), pts = [], sh = [];
      for (var i = 0; i <= 120; i++) {
        var x = -6 + (i / 120) * 12, z = (x - mu) / sd;
        var y = Math.exp(-0.5 * z * z) / (sd * Math.sqrt(2 * Math.PI));
        var sx = (28 + ((x + 6) / 12) * 464).toFixed(1), sy = (152 - (y / (maxY * 1.08)) * 122).toFixed(1);
        pts.push(sx + ',' + sy);
        if (x >= a && x <= b) sh.push(sx + ',' + sy);
      }
      document.getElementById('prob-curve').setAttribute('d', 'M ' + pts.join(' L '));
      document.getElementById('prob-shade').setAttribute('d', sh.length > 1 ? 'M ' + sh[0].split(',')[0] + ',152 L ' + sh.join(' L ') + ' L ' + sh[sh.length - 1].split(',')[0] + ',152 Z' : '');
      var p = Math.max(0, cdf(b, mu, sd) - cdf(a, mu, sd));
      document.getElementById('prob-summary').textContent = 'P(' + a.toFixed(1) + ' ≤ X ≤ ' + b.toFixed(1) + ') = ' + (p * 100).toFixed(2) + '%';
    }
    ['prob-mu', 'prob-sd', 'prob-a', 'prob-b'].forEach(function(id) { document.getElementById(id).addEventListener('input', updateProb); });
    updateProb();
  })();
`);
  }

  parts.push('})();');
  return parts.join('\n');
}

export function buildPortableHtml(note: NoteItem, theme: ThemeDefinition): string {
  const rendered = renderMarkdownDocument(note.content);
  const allBacklinks = Array.from(new Set([...(note.backlinks || []), ...rendered.wikilinks]));

  const lowerContent = note.content.toLowerCase();
  const hasProjectile =
    note.artifactType === 'projectile' ||
    lowerContent.includes(':::artifact projectile') ||
    lowerContent.includes('<!-- artifact:projectile') ||
    lowerContent.includes('/projectile');
  const hasSvd =
    note.artifactType === 'svd' ||
    lowerContent.includes(':::artifact svd') ||
    lowerContent.includes('<!-- artifact:svd') ||
    lowerContent.includes('/svd');
  const customPlotMatch = note.content.match(/^:::artifact\s+plot\s+(.+)$/im);
  const customPlotExpr = customPlotMatch ? customPlotMatch[1].trim() : undefined;
  const hasPlot =
    lowerContent.includes(':::artifact plot') ||
    lowerContent.includes('<!-- artifact:plot') ||
    lowerContent.includes('/plot');
  const hasFourier =
    lowerContent.includes(':::artifact fourier') ||
    lowerContent.includes('<!-- artifact:fourier') ||
    lowerContent.includes('/fourier');
  const hasCompute =
    lowerContent.includes(':::artifact compute') ||
    lowerContent.includes('<!-- artifact:compute') ||
    lowerContent.includes('/compute');
  const hasMatrix =
    lowerContent.includes(':::artifact matrix') ||
    lowerContent.includes('<!-- artifact:matrix') ||
    lowerContent.includes('/matrix');
  const hasProb =
    lowerContent.includes(':::artifact prob') ||
    lowerContent.includes('<!-- artifact:prob') ||
    lowerContent.includes('/prob');

  const exportDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const altLight = !theme.light;
  const altTokens = altLight
    ? {
        bg: '#f5f4f0',
        rail: '#eceae4',
        surface: '#e6e4dd',
        surfaceElevated: '#fcfbf8',
        fg: '#1f1e1a',
        fg2: '#3f3d36',
        muted: '#6b685f',
        meta: '#8b877d',
        border: 'rgba(31, 30, 26, 0.13)',
        borderSoft: 'rgba(31, 30, 26, 0.07)',
        accent: theme.tokens.accent === '#ffffff' ? '#2563eb' : theme.tokens.accent,
        accentOn: '#ffffff',
      }
    : {
        bg: '#08090a',
        rail: '#0d0e10',
        surface: '#141518',
        surfaceElevated: '#1b1d22',
        fg: '#f7f8f8',
        fg2: '#d0d6e0',
        muted: '#8a8f98',
        meta: '#62666d',
        border: 'rgba(255, 255, 255, 0.10)',
        borderSoft: 'rgba(255, 255, 255, 0.06)',
        accent: '#5e6ad2',
        accentOn: '#ffffff',
      };

  const headingFont = theme.monoHeadings
    ? 'ui-monospace, "SF Mono", "JetBrains Mono", Menlo, monospace'
    : '"New York", "Iowan Old Style", Georgia, serif';

  const cosmicBgCss = theme.cosmic
    ? 'background-image: radial-gradient(circle at 18% 12%, rgba(192,132,252,0.10), transparent 42%), radial-gradient(circle at 82% 8%, rgba(99,102,241,0.08), transparent 36%);'
    : '';

  const inlineJs = buildInlineInteractiveScript(
    hasProjectile,
    hasSvd,
    hasPlot,
    hasFourier,
    hasCompute,
    hasMatrix,
    hasProb,
    {
      title: note.title,
    folder: note.folder,
    backlinks: allBacklinks,
    headings: rendered.headings,
  });

  return `<!DOCTYPE html>
<html lang="en" data-reader-alt="0">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(note.title)} — Mushin Portable Note</title>
  <style>
    :root {
      --bg: ${theme.tokens.bg};
      --rail: ${theme.tokens.rail};
      --surface: ${theme.tokens.surface};
      --surface-elevated: ${theme.tokens.surfaceElevated};
      --fg: ${theme.tokens.fg};
      --fg-2: ${theme.tokens.fg2};
      --muted: ${theme.tokens.muted};
      --meta: ${theme.tokens.meta};
      --border: ${theme.tokens.border};
      --border-soft: ${theme.tokens.borderSoft};
      --accent: ${theme.tokens.accent};
      --accent-on: ${theme.tokens.accentOn};
    }

    html[data-reader-alt="1"] {
      --bg: ${altTokens.bg};
      --rail: ${altTokens.rail};
      --surface: ${altTokens.surface};
      --surface-elevated: ${altTokens.surfaceElevated};
      --fg: ${altTokens.fg};
      --fg-2: ${altTokens.fg2};
      --muted: ${altTokens.muted};
      --meta: ${altTokens.meta};
      --border: ${altTokens.border};
      --border-soft: ${altTokens.borderSoft};
      --accent: ${altTokens.accent};
      --accent-on: ${altTokens.accentOn};
    }

    * { box-sizing: border-box; }

    html, body {
      margin: 0;
      padding: 0;
      background: var(--bg);
      color: var(--fg);
      ${cosmicBgCss}
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "SF Pro Text", system-ui, sans-serif;
      -webkit-font-smoothing: antialiased;
      line-height: 1.68;
      transition: background-color 180ms ease, color 180ms ease;
    }

    .mono {
      font-family: ui-monospace, "SF Mono", "Berkeley Mono", "JetBrains Mono", Menlo, monospace;
      font-variant-numeric: tabular-nums;
    }

    .wrap {
      max-width: 760px;
      margin: 0 auto;
      padding: 40px 24px 64px;
    }

    .top-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding-bottom: 14px;
      margin-bottom: 28px;
      border-bottom: 1px solid var(--border);
      font-size: 12px;
      color: var(--muted);
    }

    .crumb {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .crumb-folder {
      color: var(--fg);
      font-weight: 510;
    }

    .top-controls {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .btn-chip {
      appearance: none;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--fg-2);
      font-family: inherit;
      font-size: 11.5px;
      font-weight: 510;
      padding: 5px 10px;
      border-radius: 7px;
      cursor: pointer;
      transition: border-color 120ms ease, background-color 120ms ease, color 120ms ease;
    }

    .btn-chip:hover {
      color: var(--fg);
      border-color: var(--accent);
    }

    .btn-chip.active {
      background: var(--surface-elevated);
      border-color: var(--accent);
      color: var(--fg);
    }

    .btn-chip.sm {
      font-size: 11px;
      padding: 3px 8px;
      border-radius: 6px;
    }

    .note-header {
      margin-bottom: 24px;
    }

    .note-title {
      font-family: ${headingFont};
      font-size: clamp(28px, 4.4vw, 38px);
      line-height: 1.15;
      letter-spacing: -0.025em;
      margin: 0 0 12px;
      color: var(--fg);
    }

    .backlink-row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 10px;
    }

    .backlink-pill {
      font-size: 11.5px;
      color: var(--muted);
      background: var(--surface);
      border: 1px solid var(--border-soft);
      border-radius: 999px;
      padding: 2px 10px;
    }

    /* Concentric nested-shell cards */
    .shell-outer {
      background: var(--rail);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 4px;
      margin: 24px 0;
    }

    .shell-header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 12px;
      font-size: 12px;
    }

    .shell-title-group {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .shell-title {
      font-weight: 510;
      color: var(--fg);
    }

    .pill-tag {
      font-size: 10.5px;
      padding: 2px 7px;
      border-radius: 5px;
      border: 1px solid var(--border);
      color: var(--muted);
    }

    .shell-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .shell-inner {
      background: var(--surface);
      border: 1px solid var(--border-soft);
      border-radius: 10px;
      padding: 16px;
    }

    /* Markdown Typography */
    .article {
      font-size: 15.5px;
      color: var(--fg-2);
    }

    .md-h1, .md-h2, .md-h3 {
      font-family: ${headingFont};
      color: var(--fg);
      letter-spacing: -0.02em;
      scroll-margin-top: 24px;
      transition: background-color 300ms ease;
      border-radius: 6px;
    }

    .md-h1 { font-size: 26px; margin: 30px 0 12px; line-height: 1.22; }
    .md-h2 { font-size: 20px; margin: 28px 0 10px; line-height: 1.28; padding-bottom: 6px; border-bottom: 1px solid var(--border-soft); }
    .md-h3 { font-size: 16.5px; margin: 22px 0 8px; }

    .sec-flash {
      background: color-mix(in srgb, var(--accent) 22%, transparent);
    }

    .md-p { margin: 0 0 15px; }
    .md-ul, .md-ol { margin: 0 0 16px; padding-left: 22px; }
    .md-ul li, .md-ol li { margin: 6px 0; }

    .md-quote {
      margin: 18px 0;
      padding: 10px 16px;
      border-left: 3px solid var(--accent);
      background: var(--surface);
      border-radius: 0 8px 8px 0;
      color: var(--muted);
    }

    .md-table-wrap {
      margin: 18px 0;
      overflow-x: auto;
      border: 1px solid var(--border);
      border-radius: 10px;
      background: var(--surface);
    }
    .md-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13.5px;
    }
    .md-table th, .md-table td {
      padding: 9px 13px;
      text-align: left;
      border-bottom: 1px solid var(--border-soft);
    }
    .md-table th {
      font-weight: 600;
      color: var(--fg);
      background: var(--rail);
    }
    .md-table tr:last-child td { border-bottom: none; }

    .md-callout {
      margin: 18px 0;
      padding: 12px 15px;
      border-radius: 10px;
      border: 1px solid var(--border);
      border-left: 3.5px solid var(--accent);
      background: var(--surface);
    }
    .md-callout-tip { border-left-color: #10b981; }
    .md-callout-warning { border-left-color: #f59e0b; }
    .md-callout-important, .md-callout-exam { border-left-color: #ef4444; }
    .md-callout-theorem { border-left-color: #8b5cf6; }
    .md-callout-title {
      display: flex;
      align-items: center;
      gap: 8px;
      font-weight: 600;
      font-size: 13.5px;
      color: var(--fg);
      margin-bottom: 4px;
    }
    .md-callout-badge {
      font-size: 10px;
      letter-spacing: 0.06em;
      padding: 2px 6px;
      border-radius: 4px;
      background: var(--rail);
      border: 1px solid var(--border-soft);
      color: var(--muted);
    }
    .md-callout-body { font-size: 13.5px; color: var(--muted); }

    .md-task-list {
      list-style: none;
      padding-left: 0;
      margin: 14px 0 18px;
    }
    .md-task-item { margin: 7px 0; }
    .md-task-item label {
      display: flex;
      align-items: flex-start;
      gap: 9px;
      cursor: pointer;
    }
    .md-task-item input[type="checkbox"] {
      margin-top: 4px;
      accent-color: var(--accent);
    }
    .md-task-item.done span {
      text-decoration: line-through;
      opacity: 0.65;
    }

    .md-hr {
      border: none;
      border-top: 1px solid var(--border);
      margin: 26px 0;
    }

    .md-code {
      font-family: ui-monospace, "SF Mono", Menlo, monospace;
      font-size: 0.88em;
      padding: 2px 6px;
      border-radius: 5px;
      background: var(--surface);
      border: 1px solid var(--border-soft);
      color: var(--fg);
    }

    .md-pre {
      position: relative;
      background: var(--rail);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 16px;
      overflow-x: auto;
      margin: 18px 0;
      font-family: ui-monospace, "SF Mono", Menlo, monospace;
      font-size: 13px;
      line-height: 1.55;
      color: var(--fg-2);
    }

    .md-pre-lang {
      position: absolute;
      top: 8px;
      right: 12px;
      font-size: 10px;
      text-transform: uppercase;
      color: var(--meta);
    }

    .wikilink {
      color: var(--accent);
      background: color-mix(in srgb, var(--accent) 12%, transparent);
      border: 1px solid color-mix(in srgb, var(--accent) 28%, transparent);
      padding: 1px 6px;
      border-radius: 5px;
      font-size: 0.93em;
      font-weight: 500;
    }

    /* Offline Publication Math Typesetting */
    .eq-block {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 18px 20px;
      margin: 20px 0;
      overflow-x: auto;
      text-align: center;
    }

    .math-display {
      font-family: "Cambria Math", "STIX Two Math", "New York", Georgia, serif;
      font-size: 21px;
      color: var(--fg);
      display: inline-block;
      line-height: 1.5;
    }

    .math-inline {
      font-family: "Cambria Math", "STIX Two Math", "New York", Georgia, serif;
      font-size: 1.06em;
      color: var(--fg);
      padding: 0 2px;
    }

    .m-var { font-style: italic; }
    .m-fn, .m-rm { font-style: normal; }
    .m-bf { font-style: normal; font-weight: 700; }
    .m-bb { font-style: normal; font-weight: 500; }
    .m-op { margin: 0 0.24em; font-style: normal; }
    .m-bigop { font-size: 1.38em; vertical-align: -0.1em; margin-right: 0.12em; font-style: normal; }
    .m-sup, .m-sub { font-size: 0.72em; line-height: 0; }
    .m-bar { text-decoration: overline; }
    .m-frac {
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      vertical-align: middle;
      margin: 0 0.2em;
      font-size: 0.88em;
      line-height: 1.15;
    }
    .m-num { padding: 0 4px 2px; border-bottom: 1px solid currentColor; }
    .m-den { padding: 2px 4px 0; }
    .m-sqrt { display: inline-flex; align-items: baseline; }
    .m-rad { font-size: 1.1em; margin-right: 1px; }
    .m-rad-body { border-top: 1px solid currentColor; padding: 0 3px; }

    /* Interactive Artifacts */
    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px;
      margin-bottom: 14px;
    }

    .metric-box {
      padding: 10px 12px;
      border-radius: 8px;
      border: 1px solid var(--border-soft);
      background: var(--bg);
    }

    .metric-label { font-size: 10.5px; color: var(--meta); }
    .metric-val { font-size: 14px; color: var(--fg); margin-top: 3px; font-weight: 510; }

    .svg-stage {
      border-radius: 8px;
      border: 1px solid var(--border-soft);
      background: var(--bg);
      padding: 10px 10px 8px;
      margin-bottom: 14px;
    }

    .legend-row {
      display: flex;
      flex-wrap: wrap;
      gap: 16px;
      font-size: 10.5px;
      color: var(--muted);
      padding: 4px 6px 0;
    }

    .legend-swatch {
      display: inline-block;
      width: 16px;
      height: 0;
      vertical-align: middle;
      margin-right: 5px;
    }

    .legend-swatch.solid { border-top: 2.4px solid var(--accent); }
    .legend-swatch.dashed { border-top: 2px dashed var(--muted); }

    .sliders-grid-3 {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 14px;
    }

    .slider-field {
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 12px;
      color: var(--muted);
    }

    .slider-head {
      display: flex;
      justify-content: space-between;
      gap: 8px;
    }

    .slider-head .mono { color: var(--fg); }

    input[type="range"] {
      width: 100%;
      accent-color: var(--accent);
      cursor: pointer;
    }

    .preset-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      margin-top: 12px;
      padding-top: 12px;
      border-top: 1px solid var(--border-soft);
    }

    .preset-label { font-size: 11px; color: var(--meta); margin-right: 4px; }

    /* SVD Artifact Layout */
    .svd-badge { font-size: 11px; color: var(--fg-2); }

    .svd-visual-split {
      display: grid;
      grid-template-columns: 1.65fr 1fr;
      gap: 12px;
      margin-bottom: 14px;
    }

    .svd-bars-stage {
      height: 152px;
      display: flex;
      align-items: flex-end;
      gap: 6px;
      padding: 12px 10px 8px;
      border-radius: 8px;
      border: 1px solid var(--border-soft);
      background: var(--bg);
    }

    .svd-bar-col {
      appearance: none;
      border: none;
      background: transparent;
      padding: 0;
      flex: 1;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
      gap: 6px;
      cursor: pointer;
    }

    .svd-bar-track {
      width: 100%;
      flex: 1;
      display: flex;
      align-items: flex-end;
    }

    .svd-bar-fill {
      width: 100%;
      border-radius: 3px;
      background: var(--border);
      opacity: 0.65;
      transition: background-color 140ms ease, opacity 140ms ease, transform 140ms ease;
    }

    .svd-bar-col.active .svd-bar-fill {
      background: var(--accent);
      opacity: 0.94;
    }

    .svd-bar-col:hover .svd-bar-fill {
      transform: translateY(-2px);
    }

    .svd-bar-lbl { font-size: 10px; color: var(--meta); }
    .svd-bar-col.active .svd-bar-lbl { color: var(--fg-2); }

    .svd-matrix-box {
      border-radius: 8px;
      border: 1px solid var(--border-soft);
      background: var(--bg);
      padding: 10px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
    }

    .svd-matrix-caption { font-size: 10.5px; color: var(--muted); }

    .svd-matrix-grid {
      display: grid;
      grid-template-columns: repeat(8, 1fr);
      gap: 2px;
      width: 112px;
      height: 112px;
    }

    .svd-cell {
      border-radius: 2px;
      background: var(--accent);
      transition: opacity 160ms ease;
    }

    .svd-slider-row { margin-top: 4px; }

    /* Mind Map */
    .mindmap-inner { padding: 8px 10px; background: var(--bg); }
    .mm-hint { font-size: 11px; color: var(--muted); }

    /* Quiet Tasteful Footer */
    footer {
      margin-top: 56px;
      padding-top: 18px;
      border-top: 1px solid var(--border);
      font-size: 12px;
      color: var(--muted);
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }

    .footer-brand {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 5px 11px;
      border-radius: 7px;
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--fg);
      font-weight: 510;
      font-size: 11.5px;
    }

    .footer-dot {
      width: 7px;
      height: 7px;
      border-radius: 999px;
      background: var(--accent);
      display: inline-block;
    }

    @media (max-width: 640px) {
      .wrap { padding: 24px 16px 48px; }
      .metrics-grid, .sliders-grid-3, .svd-visual-split {
        grid-template-columns: 1fr;
      }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <header class="top-bar">
      <div class="crumb">
        <span class="crumb-folder">${escapeHtml(note.folder)}</span>
        <span>·</span>
        <span class="mono">${escapeHtml(note.audioTimestamp || 'Local Note')}</span>
        <span>·</span>
        <span>${escapeHtml(exportDate)}</span>
      </div>
      <div class="top-controls">
        <button type="button" class="btn-chip" id="mushin-mindmap-toggle" aria-expanded="false">
          Knowledge Mind Map (${allBacklinks.length + rendered.headings.length})
        </button>
        <button
          type="button"
          class="btn-chip"
          id="mushin-theme-toggle"
          data-label-default="${altLight ? 'Light Reader' : 'Dark Reader'}"
          data-label-alt="${escapeHtml(theme.name)} Theme"
        >${altLight ? 'Light Reader' : 'Dark Reader'}</button>
      </div>
    </header>

    ${buildMindMapMarkup()}

    <div class="note-header">
      <h1 class="note-title">${escapeHtml(note.title)}</h1>
      ${
        allBacklinks.length > 0
          ? `<div class="backlink-row">${allBacklinks
              .map((b) => `<span class="backlink-pill">${escapeHtml(b)}</span>`)
              .join('')}</div>`
          : ''
      }
    </div>

    ${
      note.formulaLatex && !note.content.includes(note.formulaLatex)
        ? `<div class="eq-block"><div class="math-display">${renderLatexToHtml(note.formulaLatex)}</div></div>`
        : ''
    }

    <article class="article">
      ${rendered.html}
    </article>

    ${hasProjectile ? buildProjectileArtifactMarkup() : ''}
    ${hasSvd ? buildSvdArtifactMarkup() : ''}
    ${hasPlot ? buildPlotArtifactMarkup(customPlotExpr) : ''}
    ${hasFourier ? buildFourierArtifactMarkup() : ''}
    ${hasCompute ? buildComputeArtifactMarkup() : ''}
    ${hasMatrix ? buildMatrixArtifactMarkup() : ''}
    ${hasProb ? buildProbArtifactMarkup() : ''}

    <footer>
      <span>Self-contained interactive HTML · Works 100% offline · Zero cloud lock-in</span>
      <span class="footer-brand"><i class="footer-dot"></i> Built with Mushin — Local-First AI Workspace</span>
    </footer>
  </div>

  <script>
${inlineJs}
  </script>
</body>
</html>`;
}
