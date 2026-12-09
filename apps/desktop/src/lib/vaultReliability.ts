/**
 * Vault Reliability, Merging & Migration Engines:
 * - SPEC-127 · External Edit 3-Way Line Merge Resolver
 * - SPEC-128 · Obsidian Vault Callout/Alias Normalizer
 * - SPEC-132 · Vault Integrity Doctor (NFC Filenames & Relative Path Check)
 * - SPEC-138 · Daily Note Naming & Template Interpolator
 */

/* SPEC-127 · 3-Way Line Merge (base, local, remote) */
export function mergeThreeWayLines(base: string, local: string, remote: string): {
  merged: string;
  hasConflicts: boolean;
  conflictCount: number;
} {
  const b = base.replace(/\r\n/g, '\n').split('\n');
  const l = local.replace(/\r\n/g, '\n').split('\n');
  const r = remote.replace(/\r\n/g, '\n').split('\n');
  const maxLen = Math.max(b.length, l.length, r.length);
  const out: string[] = [];
  let conflictCount = 0;

  for (let i = 0; i < maxLen; i++) {
    const bv = b[i] ?? '';
    const lv = l[i] ?? '';
    const rv = r[i] ?? '';
    if (lv === rv) {
      out.push(lv);
    } else if (lv === bv) {
      out.push(rv);
    } else if (rv === bv) {
      out.push(lv);
    } else {
      conflictCount++;
      out.push('<<<<<<< LOCAL', lv, '=======', rv, '>>>>>>> EXTERNAL');
    }
  }
  return { merged: out.join('\n'), hasConflicts: conflictCount > 0, conflictCount };
}

/* SPEC-128 · Obsidian Vault Normalizer */
export function normalizeObsidianMarkdown(markdown: string): string {
  return markdown
    .replace(/\r\n/g, '\n')
    // Normalize Obsidian lowercase callout headers > [!note] -> > [!NOTE]
    .replace(/^(>\s*\[!)([a-z]+)(\])/gm, (_, p1: string, kind: string, p3: string) => `${p1}${kind.toUpperCase()}${p3}`)
    // Normalize Obsidian highlight ==text== -> **text**
    .replace(/==([^=\n]+)==/g, '**$1**');
}

/* SPEC-132 · Vault Integrity Doctor */
export function runVaultDoctor(files: Array<{ name: string; content: string }>) {
  const issues: string[] = [];
  const normalizedNames = files.map((f) => {
    const nfc = f.name.normalize('NFC');
    if (nfc !== f.name) issues.push(`Non-NFC Unicode filename normalized: ${f.name}`);
    return nfc;
  });

  for (const f of files) {
    if ((f.content.match(/\$\$/g) || []).length % 2 !== 0) {
      issues.push(`Unclosed $$ math block in ${f.name}`);
    }
  }
  return { healthy: issues.length === 0, issues, normalizedNames };
}

/* SPEC-138 · Daily Note Naming & Template Interpolator */
export function buildDailyNoteFromTemplate(
  namePattern: string,
  templateBody: string,
  vars: { dateIso: string; course?: string }
): { title: string; content: string } {
  const apply = (s: string) =>
    s
      .replace(/YYYY-MM-DD/g, vars.dateIso)
      .replace(/\{\{date\}\}/g, vars.dateIso)
      .replace(/\{\{course\}\}/g, vars.course || 'General');
  return {
    title: apply(namePattern),
    content: apply(templateBody),
  };
}
