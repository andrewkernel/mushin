/**
 * SPEC-141 · Academic LaTeX Journal Templates (IEEE, ACM, NeurIPS, APA)
 * SPEC-143 · Self-Contained Interactive Presentation Slide Deck Generator
 */

export type JournalTemplateId = 'ieee' | 'acm' | 'neurips' | 'apa';

export function buildAcademicLatexDocument(params: {
  template: JournalTemplateId;
  title: string;
  author?: string;
  markdown: string;
}): string {
  const author = params.author?.trim() || 'Mushin Research Author';
  const docClass =
    params.template === 'ieee'
      ? '\\documentclass[conference]{IEEEtran}'
      : params.template === 'acm'
        ? '\\documentclass[sigconf]{acmart}'
        : params.template === 'neurips'
          ? '\\documentclass{article}\n\\usepackage[preprint]{neurips_2025}'
          : '\\documentclass[man]{apa7}';

  const body = params.markdown
    .replace(/\r\n/g, '\n')
    .replace(/^###\s+(.+)$/gm, '\\subsubsection{$1}')
    .replace(/^##\s+(.+)$/gm, '\\subsection{$1}')
    .replace(/^#\s+(.+)$/gm, '\\section{$1}')
    .replace(/\*\*([^*\n]+)\*\*/g, '\\textbf{$1}')
    .replace(/\*([^*\n]+)\*/g, '\\textit{$1}')
    .replace(/^:::artifact\s+.*$/gm, '% [Interactive Mushin Lab omitted in print LaTeX]');

  return [
    docClass,
    '\\usepackage{amsmath,amssymb,amsthm,graphicx,hyperref}',
    '\\newtheorem{theorem}{Theorem}',
    '\\newtheorem{lemma}{Lemma}',
    '',
    `\\title{${params.title.replace(/[_#%&]/g, '\\$&')}}`,
    `\\author{${author}}`,
    '\\date{\\today}',
    '',
    '\\begin{document}',
    '\\maketitle',
    '',
    body.trim(),
    '',
    '\\end{document}',
    '',
  ].join('\n');
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * SPEC-143 · Splits Markdown on `---` or `## ` headings into an offline
 * keyboard-navigable (ArrowLeft/ArrowRight) Apple-styled HTML slide deck.
 */
export function buildSlideDeckHtml(title: string, markdown: string): string {
  const rawSlides = markdown
    .replace(/\r\n/g, '\n')
    .split(/\n---\n|\n(?=##\s+)/)
    .map((s) => s.trim())
    .filter(Boolean);

  const slides = rawSlides.length > 0 ? rawSlides : [`# ${title}`];
  const slideMarkup = slides
    .map((s, idx) => {
      const html = escapeHtml(s)
        .replace(/^###\s+(.+)$/gm, '<h3>$1</h3>')
        .replace(/^##\s+(.+)$/gm, '<h2>$1</h2>')
        .replace(/^#\s+(.+)$/gm, '<h1>$1</h1>')
        .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\n/g, '<br/>');
      return `<section class="slide${idx === 0 ? ' active' : ''}" data-idx="${idx}"><div class="slide-inner">${html}</div></section>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(title)} — Mushin Slides</title>
<style>
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif; background: #0a0a0c; color: #f5f5f7; overflow: hidden; }
  .slide { display: none; width: 100vw; height: 100vh; padding: 8vh 10vw; box-sizing: border-box; align-items: center; justify-content: center; }
  .slide.active { display: flex; }
  .slide-inner { max-width: 960px; width: 100%; font-size: 24px; line-height: 1.55; }
  h1 { font-size: 52px; letter-spacing: -0.03em; margin: 0 0 24px; }
  h2 { font-size: 38px; letter-spacing: -0.02em; margin: 0 0 18px; color: #c4b5fd; }
  .hud { position: fixed; bottom: 20px; right: 28px; font-family: ui-monospace, monospace; font-size: 13px; color: #8e8e93; }
</style>
</head>
<body>
${slideMarkup}
<div class="hud"><span id="pos">1</span> / ${slides.length} · ← / →</div>
<script>
  const slides = Array.from(document.querySelectorAll('.slide'));
  let cur = 0;
  function show(i) {
    cur = Math.max(0, Math.min(slides.length - 1, i));
    slides.forEach((el, idx) => el.classList.toggle('active', idx === cur));
    document.getElementById('pos').textContent = String(cur + 1);
  }
  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === ' ') show(cur + 1);
    if (e.key === 'ArrowLeft') show(cur - 1);
  });
</script>
</body>
</html>`;
}
