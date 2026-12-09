/**
 * Importers & Publishing Adapters:
 * - SPEC-129 · Notion Markdown Export Cleaner (Strips 32-char UUIDs & repairs links)
 * - SPEC-130 · Roam Research JSON -> Mushin Markdown Converter
 * - SPEC-150 · Platform Markdown Flavor Adapter (GitHub, Hugo, Substack)
 * - SPEC-151 · Printable 2-Column Exam Cheat-Sheet HTML Packer
 */

/* SPEC-129 · Notion Export Cleaner */
export function cleanNotionExportMarkdown(filename: string, markdown: string): {
  title: string;
  markdown: string;
} {
  const title = filename
    .replace(/\.md$/i, '')
    .replace(/\s+[0-9a-f]{32}$/i, '')
    .trim();

  const cleaned = markdown
    // Strip 32-hex UUIDs from internal Markdown links: [Topic](Topic%20a1b2...32hex.md) -> [[Topic]]
    .replace(/\[([^\]]+)\]\([^)]*%20[0-9a-f]{32}\.md\)/gi, '[[$1]]')
    .replace(/\r\n/g, '\n');

  return { title: title || 'Imported Notion Note', markdown: cleaned };
}

/* SPEC-130 · Roam Research JSON -> Mushin Markdown */
interface RoamBlock {
  string?: string;
  children?: RoamBlock[];
}

export function convertRoamPageToMarkdown(page: { title: string; children?: RoamBlock[] }): string {
  const lines: string[] = [`# ${page.title}`, ''];
  const walk = (blocks: RoamBlock[] | undefined, depth: number) => {
    if (!blocks) return;
    for (const b of blocks) {
      if (b.string) {
        const text = b.string.replace(/\{\{\[\[TODO\]\]\}\}/g, '[ ]').replace(/\{\{\[\[DONE\]\]\}\}/g, '[x]');
        lines.push(`${'  '.repeat(depth)}- ${text}`);
      }
      walk(b.children, depth + 1);
    }
  };
  walk(page.children, 0);
  return lines.join('\n') + '\n';
}

/* SPEC-150 · Platform Markdown Flavor Adapter */
export function adaptMarkdownFlavor(
  markdown: string,
  flavor: 'github' | 'hugo' | 'substack'
): string {
  let out = markdown.replace(/\r\n/g, '\n');
  if (flavor === 'github') {
    out = out.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target: string, alias?: string) => alias || target);
    out = out.replace(/^:::artifact\s+(\w+).*$/gm, '> **Interactive Mushin Lab:** `/$1` (open in Mushin Desktop)');
  } else if (flavor === 'hugo') {
    out = out.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target: string, alias?: string) =>
      `[${alias || target}]({{< ref "${target.toLowerCase().replace(/\s+/g, '-')}" >}})`
    );
  } else {
    // Substack: flatten wikilinks & callouts cleanly
    out = out.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target: string, alias?: string) => `**${alias || target}**`);
    out = out.replace(/^>\s*\[!([A-Z]+)\]\s*/gm, '> **$1:** ');
  }
  return out;
}

/* SPEC-151 · Printable 2-Column Exam Cheat-Sheet HTML Packer */
export function buildTwoColumnCheatSheetHtml(title: string, sections: Array<{ heading: string; items: string[] }>): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const blocks = sections
    .map(
      (sec) =>
        `<div class="card"><h3>${esc(sec.heading)}</h3><ul>${sec.items.map((it) => `<li>${esc(it)}</li>`).join('')}</ul></div>`
    )
    .join('\n');

  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>
  @page { size: letter; margin: 0.35in; }
  body { font-family: -apple-system, sans-serif; font-size: 9.5pt; line-height: 1.32; color: #111; margin: 0; }
  h1 { font-size: 13pt; margin: 0 0 8px; border-bottom: 1.5px solid #111; padding-bottom: 3px; }
  .grid { column-count: 2; column-gap: 14px; }
  .card { break-inside: avoid; border: 1px solid #d4d4d8; border-radius: 5px; padding: 6px 8px; margin-bottom: 8px; }
  h3 { font-size: 10pt; margin: 0 0 4px; }
  ul { margin: 0; padding-left: 14px; }
  li { margin: 2px 0; }
</style></head><body><h1>${esc(title)}</h1><div class="grid">${blocks}</div></body></html>`;
}
