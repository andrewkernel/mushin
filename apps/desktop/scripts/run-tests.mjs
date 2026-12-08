import assert from 'node:assert/strict';
import test from 'node:test';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs/promises';
import { build } from 'esbuild';

async function loadTsModule(relEntry) {
  const outFile = path.join(os.tmpdir(), `mushin-test-${path.basename(relEntry, '.ts')}-${Date.now()}.mjs`);
  await build({
    entryPoints: [path.resolve(relEntry)],
    bundle: true,
    platform: 'node',
    format: 'esm',
    outfile: outFile,
  });
  const mod = await import(`file://${outFile}`);
  await fs.unlink(outFile).catch(() => {});
  return mod;
}

const mathParser = await loadTsModule('src/lib/mathParser.ts');
const mathEval = await loadTsModule('src/lib/mathEval.ts');
const vaultGraph = await loadTsModule('src/lib/vaultGraph.ts');
const sampleVault = await loadTsModule('src/data/sampleVault.ts');
const themes = await loadTsModule('src/lib/themes.ts');
const exportHtml = await loadTsModule('src/lib/exportHtml.ts');

test('mathParser: detects x^2+4 with grouped exponent alternate', () => {
  const text = 'Consider x^2+4';
  const match = mathParser.detectMathAtCursor(text, text.length);
  assert.ok(match, 'Expected math match for x^2+4');
  assert.equal(match.raw, 'x^2+4');
  assert.ok(match.suggestions.length >= 2, 'Expected at least 2 grouping interpretations');
  assert.ok(match.suggestions[0].latex.includes('x^{2}'));
  assert.ok(match.suggestions.some((s) => s.latex.includes('x^{2 + 4}') || s.latex.includes('x^{2+4}')));
});

test('mathParser: parses arbitrary nested expressions via recursive descent', () => {
  const fracSugs = mathParser.convertExpressionToLatex('(x^2+4)/(sqrt(y-1))');
  assert.ok(fracSugs.length > 0 && fracSugs[0].latex.includes('\\frac') && fracSugs[0].latex.includes('\\sqrt'));

  const gaussSugs = mathParser.convertExpressionToLatex('e^(-x^2/2)');
  assert.ok(gaussSugs.length > 0 && gaussSugs[0].latex.includes('e^{'));
});

test('mathParser: avoids false positives on prose and URLs', () => {
  assert.equal(mathParser.detectMathAtCursor('hello world', 11), null);
  assert.equal(mathParser.detectMathAtCursor('https://github.com/andrewkernel/mushin', 38), null);
});

test('mathEval: safely evaluates numerical functions without eval()', () => {
  const f1 = mathEval.compileMathFn('2x + 3');
  assert.ok(f1.fn);
  assert.equal(f1.fn(4), 11);

  const f2 = mathEval.compileMathFn('sin(pi / 2) + cos(0)');
  assert.ok(f2.fn);
  assert.ok(Math.abs(f2.fn(0) - 2) < 1e-9);

  const f3 = mathEval.compileMathFn('x^2 + 4');
  assert.ok(f3.fn);
  assert.equal(f3.fn(3), 13);

  const bad = mathEval.compileMathFn('2 + * (');
  assert.equal(bad.fn, null);
  assert.ok(bad.error);
});

test('vaultGraph: builds live graph and ranks BM25 search hits', () => {
  const graph = vaultGraph.buildVaultGraph(sampleVault.SAMPLE_NOTES);
  assert.ok(graph.nodes.length >= sampleVault.SAMPLE_NOTES.length);
  assert.ok(graph.edges.length > 0);

  const hits = vaultGraph.searchVaultNotes(sampleVault.SAMPLE_NOTES, 'singular value decomposition');
  assert.ok(hits.length > 0);
  assert.equal(hits[0].noteId, 'svd');
});

test('exportHtml: generates valid zero-CDN offline interactive HTML', () => {
  const theme = themes.THEMES[0];
  for (const note of sampleVault.SAMPLE_NOTES) {
    const html = exportHtml.buildPortableHtml(note, theme);
    assert.ok(html.includes('<!DOCTYPE html>'));
    assert.ok(!/<script[^>]+src=["']https?:/i.test(html), 'Exported HTML must not reference external script CDNs');
    assert.ok(html.includes('Mushin'));
  }
});
