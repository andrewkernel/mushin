/**
 * Interop, Deep Links & Data Export Engines:
 * - SPEC-152 · Interactive Lab State JSON Serializer/Parser (:::artifact <kind> {json})
 * - SPEC-153 · Deep-Link URI Parser & Builder (mushin://open?note=...&heading=...)
 * - SPEC-156 · Lab Dataset CSV & JSON Exporter
 * - SPEC-158 · LaTeX -> MathML Converter for Keynote/Pages/Word Clipboard
 */

/* SPEC-152 · Lab State Serializer */
export function serializeLabDirective(kind: string, state: Record<string, unknown>): string {
  return `:::artifact ${kind.toLowerCase()} ${JSON.stringify(state)}`;
}

export function parseLabDirective(line: string): { kind: string; state: Record<string, unknown> | null } | null {
  const m = line.trim().match(/^:::artifact\s+([a-z0-9_-]+)(?:\s+(.+))?$/i);
  if (!m) return null;
  const kind = m[1].toLowerCase();
  const rest = m[2]?.trim();
  if (!rest || !rest.startsWith('{')) return { kind, state: null };
  try {
    const parsed = JSON.parse(rest) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return { kind, state: parsed as Record<string, unknown> };
    }
  } catch {
    // ignore malformed json
  }
  return { kind, state: null };
}

/* SPEC-153 · Deep-Link URI Builder & Parser */
export function buildMushinDeepLink(noteTitle: string, heading?: string): string {
  const params = new URLSearchParams({ note: noteTitle });
  if (heading) params.set('heading', heading);
  return `mushin://open?${params.toString()}`;
}

export function parseMushinDeepLink(uri: string): { note: string; heading?: string } | null {
  if (!uri.startsWith('mushin://open')) return null;
  const qIdx = uri.indexOf('?');
  if (qIdx === -1) return null;
  const params = new URLSearchParams(uri.slice(qIdx + 1));
  const note = params.get('note');
  if (!note) return null;
  return { note, heading: params.get('heading') || undefined };
}

/* SPEC-156 · Lab Dataset CSV Exporter */
export function exportDatasetToCsv(headers: string[], rows: Array<Array<string | number>>): string {
  const esc = (v: string | number) => {
    const s = String(v);
    return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n') + '\n';
}

/* SPEC-158 · Lightweight LaTeX -> MathML Converter */
export function latexToMathMl(rawLatex: string): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const inner = rawLatex
    .trim()
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, (_, a: string, b: string) =>
      `<mfrac><mrow><mi>${esc(a)}</mi></mrow><mrow><mi>${esc(b)}</mi></mrow></mfrac>`
    )
    .replace(/\\sqrt\{([^{}]+)\}/g, (_, a: string) => `<msqrt><mi>${esc(a)}</mi></msqrt>`)
    .replace(/([a-zA-Z0-9]+)\^([a-zA-Z0-9]+)/g, (_, b: string, e: string) =>
      `<msup><mi>${esc(b)}</mi><mn>${esc(e)}</mn></msup>`
    );
  return `<math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><mrow>${inner}</mrow></math>`;
}
