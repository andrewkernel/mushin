import fs from 'node:fs/promises';
import path from 'node:path';

const ROOTS = ['src', 'electron'];

const FORBIDDEN_PATTERNS = [
  { name: 'eval() usage', re: /\beval\s*\(/ },
  { name: 'new Function() usage', re: /\bnew\s+Function\s*\(/ },
  { name: 'Hardcoded OpenAI/Anthropic key', re: /\b(?:sk-[a-zA-Z0-9_-]{20,}|sk-ant-[a-zA-Z0-9_-]{20,})\b/ },
  { name: 'Hardcoded GitHub PAT', re: /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/ },
  { name: 'Hardcoded AWS Access Key', re: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'Unsafe Electron nodeIntegration: true', re: /nodeIntegration\s*:\s*true/ },
  { name: 'Unsafe Electron contextIsolation: false', re: /contextIsolation\s*:\s*false/ },
  { name: 'Unsafe Electron sandbox: false', re: /sandbox\s*:\s*false/ },
  { name: 'Tailwind v4 w-510 width bug', re: /(^|[^a-zA-Z0-9-])w-510([^a-zA-Z0-9-]|$)/ },
];

async function walk(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      files.push(...(await walk(full)));
    } else if (/\.(ts|tsx|css)$/.test(e.name)) {
      files.push(full);
    }
  }
  return files;
}

let violations = 0;
let scanned = 0;

for (const root of ROOTS) {
  const files = await walk(path.resolve(root));
  for (const file of files) {
    scanned++;
    const content = await fs.readFile(file, 'utf8');
    const lines = content.split('\n');
    lines.forEach((line, idx) => {
      for (const rule of FORBIDDEN_PATTERNS) {
        if (rule.re.test(line)) {
          violations++;
          console.error(`✗ [${rule.name}] ${path.relative(process.cwd(), file)}:${idx + 1}`);
        }
      }
    });
  }
}

if (violations > 0) {
  console.error(`\nSecurity & hygiene audit failed with ${violations} violation(s).`);
  process.exit(1);
}

console.log(`✓ Security & static hygiene audit passed (${scanned} files scanned, 0 violations)`);
