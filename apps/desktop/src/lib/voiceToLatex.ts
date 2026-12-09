/**
 * SPEC-062 · Voice-to-LaTeX Spoken Math Converter
 * SPEC-075 · LaTeX Equation -> Vectorized NumPy/Python Code Translator
 */

export function spokenMathToLatex(spoken: string): string {
  let s = spoken.trim().toLowerCase();
  if (!s) return '';

  // Integrals: "integral from 0 to pi of sin x dx"
  s = s.replace(
    /\bintegral\s+from\s+([^\s]+)\s+to\s+([^\s]+)\s+of\s+(.+?)(?:\s+d([a-z]))?$/i,
    (_, lo: string, hi: string, body: string, v?: string) =>
      `\\int_{${lo}}^{${hi}} ${body.trim()}\\,d${v || 'x'}`
  );

  // Summations: "sum from n equals 1 to infinity of ..."
  s = s.replace(
    /\bsum\s+from\s+([a-z])\s*(?:equals|=)\s*([^\s]+)\s+to\s+([^\s]+)\s+of\s+(.+)$/i,
    (_, idx: string, lo: string, hi: string, body: string) =>
      `\\sum_{${idx}=${lo}}^{${hi}} ${body.trim()}`
  );

  // Square root: "square root of X"
  s = s.replace(/\bsquare\s+root\s+of\s+([^,.;]+)/gi, '\\sqrt{$1}');

  // Fractions: "a over b"
  s = s.replace(/\b([a-z0-9^_{}]+)\s+over\s+([a-z0-9^_{}]+)\b/gi, '\\frac{$1}{$2}');

  // Exponents & words
  s = s
    .replace(/\b([a-z0-9]+)\s+squared\b/gi, '$1^2')
    .replace(/\b([a-z0-9]+)\s+cubed\b/gi, '$1^3')
    .replace(/\bto\s+the\s+power\s+of\s+([a-z0-9-]+)\b/gi, '^{$1}')
    .replace(/\binfinity\b/gi, '\\infty')
    .replace(/\b(alpha|beta|gamma|delta|theta|lambda|mu|sigma|omega|pi)\b/gi, '\\$1')
    .replace(/\bplus\b/gi, '+')
    .replace(/\bminus\b/gi, '-')
    .replace(/\btimes\b/gi, '\\cdot ')
    .replace(/\bequals\b/gi, '=')
    .replace(/\b(sin|cos|tan|ln|log|exp)\s+([a-z0-9]+)/gi, '\\$1($2)');

  return s.replace(/\s{2,}/g, ' ').trim();
}

export function latexToPythonNumpy(latex: string): string {
  let s = latex.trim().replace(/^\$\$|\$\$$/g, '').replace(/^\$|\$$/g, '').trim();
  // Replace \frac{a}{b} iteratively (handles non-nested fractions)
  let prev = '';
  while (s !== prev) {
    prev = s;
    s = s.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '(($1) / ($2))');
    s = s.replace(/\\sqrt\{([^{}]+)\}/g, 'np.sqrt($1)');
  }
  s = s
    .replace(/\\cdot|\\times/g, ' * ')
    .replace(/\\pi\b/g, 'np.pi')
    .replace(/\\(sin|cos|tan|exp|abs)\b/g, 'np.$1')
    .replace(/\\ln\b/g, 'np.log')
    .replace(/\\log\b/g, 'np.log10')
    .replace(/\\left|\\right/g, '')
    .replace(/\^\{([^{}]+)\}/g, '**($1)')
    .replace(/\^([a-zA-Z0-9])/g, '**$1')
    .replace(/\{|\}/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return `import numpy as np\n\ndef f(x):\n    return ${s}`;
}
