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
const themeCustomizer = await loadTsModule('src/lib/themeCustomizer.ts');
const diagramParser = await loadTsModule('src/lib/diagramParser.ts');
const spacedRepetition = await loadTsModule('src/lib/spacedRepetition.ts');
const versionHistory = await loadTsModule('src/lib/versionHistory.ts');
const outline = await loadTsModule('src/lib/outline.ts');
const studioPrompt = await loadTsModule('src/lib/studioPrompt.ts');
const computeCell = await loadTsModule('src/lib/computeCell.ts');
const exportLatex = await loadTsModule('src/lib/exportLatex.ts');
const matrixMath = await loadTsModule('src/lib/matrixMath.ts');
const formulaSheet = await loadTsModule('src/lib/formulaSheet.ts');
const unitConverter = await loadTsModule('src/lib/unitConverter.ts');
const citations = await loadTsModule('src/lib/citations.ts');
const calculusMath = await loadTsModule('src/lib/calculusMath.ts');
const vaultStats = await loadTsModule('src/lib/vaultStats.ts');
const circuitMath = await loadTsModule('src/lib/circuitMath.ts');
const chemMath = await loadTsModule('src/lib/chemMath.ts');
const regressionMath = await loadTsModule('src/lib/regressionMath.ts');
const complexMath = await loadTsModule('src/lib/complexMath.ts');
const semanticSearch = await loadTsModule('src/lib/semanticSearch.ts');
const studyAnalytics = await loadTsModule('src/lib/studyAnalytics.ts');
const surface3dMath = await loadTsModule('src/lib/surface3dMath.ts');
const studyPlanner = await loadTsModule('src/lib/studyPlanner.ts');
const vaultBundle = await loadTsModule('src/lib/vaultBundle.ts');
const textTransforms = await loadTsModule('src/lib/textTransforms.ts');
const periodicTable = await loadTsModule('src/lib/periodicTable.ts');
const latexSnippets = await loadTsModule('src/lib/latexSnippets.ts');
const quickCalc = await loadTsModule('src/lib/quickCalc.ts');
const quantumMath = await loadTsModule('src/lib/quantumMath.ts');
const opticsMath = await loadTsModule('src/lib/opticsMath.ts');
const graphAlgoMath = await loadTsModule('src/lib/graphAlgoMath.ts');
const vaultHealth = await loadTsModule('src/lib/vaultHealth.ts');
const stemConstants = await loadTsModule('src/lib/stemConstants.ts');
const mathSymbols = await loadTsModule('src/lib/mathSymbols.ts');
const noteTemplates = await loadTsModule('src/lib/noteTemplates.ts');
const graphAura = await loadTsModule('src/lib/graphAura.ts');
const ambientIntent = await loadTsModule('src/lib/ambientIntent.ts');
const symbolicMath = await loadTsModule('src/lib/symbolicMath.ts');
const backlinks = await loadTsModule('src/lib/backlinks.ts');
const linearSystemMath = await loadTsModule('src/lib/linearSystemMath.ts');
const dimensionalAnalysis = await loadTsModule('src/lib/dimensionalAnalysis.ts');
const truthTableMath = await loadTsModule('src/lib/truthTableMath.ts');
const statsMath = await loadTsModule('src/lib/statsMath.ts');
const draftJournal = await loadTsModule('src/lib/draftJournal.ts');
const odeMath = await loadTsModule('src/lib/odeMath.ts');
const formulaIndex = await loadTsModule('src/lib/formulaIndex.ts');
const thermoMath = await loadTsModule('src/lib/thermoMath.ts');
const bodeMath = await loadTsModule('src/lib/bodeMath.ts');
const bioMath = await loadTsModule('src/lib/bioMath.ts');
const fsrs = await loadTsModule('src/lib/fsrs.ts');
const stemSolvers = await loadTsModule('src/lib/stemSolvers.ts');
const probDistMath = await loadTsModule('src/lib/probDistMath.ts');
const algebraChecker = await loadTsModule('src/lib/algebraChecker.ts');
const noteTransclusion = await loadTsModule('src/lib/noteTransclusion.ts');
const pidMath = await loadTsModule('src/lib/pidMath.ts');
const titrationMath = await loadTsModule('src/lib/titrationMath.ts');
const bayesMath = await loadTsModule('src/lib/bayesMath.ts');
const jupyterCodec = await loadTsModule('src/lib/jupyterCodec.ts');
const academicTemplates = await loadTsModule('src/lib/academicTemplates.ts');
const matrixDecomp = await loadTsModule('src/lib/matrixDecomp.ts');
const glossaryEngine = await loadTsModule('src/lib/glossaryEngine.ts');
const multivarCalc = await loadTsModule('src/lib/multivarCalc.ts');
const proofChecker = await loadTsModule('src/lib/proofChecker.ts');
const engLabsMath = await loadTsModule('src/lib/engLabsMath.ts');
const automataMath = await loadTsModule('src/lib/automataMath.ts');
const voiceToLatex = await loadTsModule('src/lib/voiceToLatex.ts');
const studyModes = await loadTsModule('src/lib/studyModes.ts');
const frontmatter = await loadTsModule('src/lib/frontmatter.ts');
const physicsEngines = await loadTsModule('src/lib/physicsEngines.ts');
const csEngines = await loadTsModule('src/lib/csEngines.ts');
const graphIntelligence = await loadTsModule('src/lib/graphIntelligence.ts');
const examEngines = await loadTsModule('src/lib/examEngines.ts');
const importers = await loadTsModule('src/lib/importers.ts');
const latexMacros = await loadTsModule('src/lib/latexMacros.ts');
const editorExtensionsLib = await loadTsModule('src/lib/editorExtensionsLib.ts');
const advancedMath = await loadTsModule('src/lib/advancedMath.ts');
const chemBioEngines = await loadTsModule('src/lib/chemBioEngines.ts');
const hardwareEngines = await loadTsModule('src/lib/hardwareEngines.ts');
const aiStudyEngines = await loadTsModule('src/lib/aiStudyEngines.ts');
const graphAdvanced = await loadTsModule('src/lib/graphAdvanced.ts');
const studyAdvanced = await loadTsModule('src/lib/studyAdvanced.ts');
const vaultReliability = await loadTsModule('src/lib/vaultReliability.ts');
const interopEngines = await loadTsModule('src/lib/interopEngines.ts');
const platformEngines = await loadTsModule('src/lib/platformEngines.ts');
const editorCoreWave8 = await loadTsModule('src/lib/editorCoreWave8.ts');
const aiCopilotWave8 = await loadTsModule('src/lib/aiCopilotWave8.ts');
const researchGraphWave8 = await loadTsModule('src/lib/researchGraphWave8.ts');
const studyWave9 = await loadTsModule('src/lib/studyWave9.ts');
const vaultSyncWave9 = await loadTsModule('src/lib/vaultSyncWave9.ts');
const publishWave9 = await loadTsModule('src/lib/publishWave9.ts');
const securitySdkWave10 = await loadTsModule('src/lib/securitySdkWave10.ts');
const appleGrowthWave10 = await loadTsModule('src/lib/appleGrowthWave10.ts');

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

test('mathParser: converts chemical formulas (H2O, H2SO4, C6H12O6) cleanly without false positives', () => {
  assert.equal(mathParser.convertChemistryToLatex('H2O'), '\\mathrm{H}_{2}\\mathrm{O}');
  assert.equal(mathParser.convertChemistryToLatex('H2SO4'), '\\mathrm{H}_{2}\\mathrm{S}\\mathrm{O}_{4}');
  assert.equal(mathParser.convertChemistryToLatex('C6H12O6'), '\\mathrm{C}_{6}\\mathrm{H}_{12}\\mathrm{O}_{6}');
  assert.equal(mathParser.convertChemistryToLatex('Hello'), null);
  const match = mathParser.detectMathAtCursor('React H2SO4', 11);
  assert.ok(match && match.raw === 'H2SO4' && match.suggestions[0].latex.includes('\\mathrm{H}_{2}'));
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

test('exportHtml: generates valid zero-CDN offline interactive HTML (including /plot)', () => {
  const theme = themes.THEMES[0];
  for (const note of sampleVault.SAMPLE_NOTES) {
    const html = exportHtml.buildPortableHtml(note, theme);
    assert.ok(html.includes('<!DOCTYPE html>'));
    assert.ok(!/<script[^>]+src=["']https?:/i.test(html), 'Exported HTML must not reference external script CDNs');
    assert.ok(html.includes('Mushin'));
  }

  const plotNote = {
    id: 'plot-test',
    title: 'Harmonic Analysis',
    folder: 'Math',
    updatedAt: 'Now',
    content: '# Harmonic Analysis\n\n:::artifact plot\n\nInspect damped waves.',
    backlinks: ['Fourier Transform'],
  };
  const plotHtml = exportHtml.buildPortableHtml(plotNote, theme);
  assert.ok(plotHtml.includes('mushin-plot-sim'), 'Expected interactive Function Plotter markup');
  const scriptMatch = plotHtml.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(scriptMatch, 'Expected inline script block');
  new Function(scriptMatch[1]);

  const fourierNote = {
    id: 'fourier-test',
    title: 'Fourier Series',
    folder: 'Signals',
    updatedAt: 'Now',
    content: '# Fourier Series\n\n:::artifact fourier\n\nInspect harmonics.',
    backlinks: [],
  };
  const fourierHtml = exportHtml.buildPortableHtml(fourierNote, theme);
  assert.ok(fourierHtml.includes('mushin-fourier-sim'), 'Expected interactive Fourier Synthesizer markup');
  const fScriptMatch = fourierHtml.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(fScriptMatch, 'Expected inline Fourier script block');
  new Function(fScriptMatch[1]);

  const computeNote = {
    id: 'compute-test',
    title: 'Kinematics Lab',
    folder: 'Physics',
    updatedAt: 'Now',
    content: '# Kinematics Lab\n\n:::artifact compute\n\nVerify values.',
    backlinks: [],
  };
  const computeHtml = exportHtml.buildPortableHtml(computeNote, theme);
  assert.ok(computeHtml.includes('mushin-compute-sim'), 'Expected interactive Compute Cell markup');
  const cScriptMatch = computeHtml.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(cScriptMatch, 'Expected inline Compute Cell script block');
  new Function(cScriptMatch[1]);

  const matProbNote = {
    id: 'mat-prob-test',
    title: 'Linear Stats',
    folder: 'Math',
    updatedAt: 'Now',
    content: '# Linear Stats\n\n:::artifact matrix\n\n:::artifact prob',
    backlinks: [],
  };
  const matProbHtml = exportHtml.buildPortableHtml(matProbNote, theme);
  assert.ok(matProbHtml.includes('mushin-matrix-sim') && matProbHtml.includes('mushin-prob-sim'));
  const mpScript = matProbHtml.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(mpScript, 'Expected inline matrix/prob script block');
  new Function(mpScript[1]);
});

test('themeCustomizer: strips external CSS imports/URLs and round-trips portable theme JSON', () => {
  const dirty = `@import url("https://evil.example/a.css"); body { background: url(https://tracker.example/px.png); color: red; }`;
  const { css, blockedCount } = themeCustomizer.sanitizeCustomCss(dirty);
  assert.equal(blockedCount, 2);
  assert.ok(!css.includes('https://'));
  assert.ok(css.includes('color: red'));

  const json = themeCustomizer.serializeThemePackage('My Custom', 'linear', true, {
    accentOverride: '#38bdf8',
    editorFontSize: 16,
    editorMaxWidth: 720,
    customCss: 'h1 { letter-spacing: -0.02em; }',
  });
  const parsed = themeCustomizer.parseThemePackage(json);
  assert.ok(parsed.pkg);
  assert.equal(parsed.pkg.baseThemeId, 'linear');
  assert.equal(parsed.pkg.customizations.accentOverride, '#38bdf8');
  assert.equal(parsed.pkg.customizations.editorFontSize, 16);
});

test('diagramParser: parses chained arrows and edge labels into layered layout', () => {
  const d = diagramParser.parseDiagramDsl('Capture -> Enhance -[clean]-> Transcribe -> Notes');
  assert.equal(d.nodes.length, 4);
  assert.equal(d.edges.length, 3);
  assert.equal(d.edges[1].label, 'clean');
  assert.ok(d.nodes[3].col > d.nodes[0].col);
});

test('spacedRepetition: schedules SM-2 intervals and extracts flashcards from notes', () => {
  const cards = spacedRepetition.extractFlashcardsFromNotes(sampleVault.SAMPLE_NOTES);
  assert.ok(cards.length >= 4, 'Expected flashcards extracted from sample notes');
  const first = cards[0];
  const r1 = spacedRepetition.scheduleSm2(first, 4, 1000);
  assert.equal(r1.repetitions, 1);
  assert.equal(r1.intervalDays, 1);
  const r2 = spacedRepetition.scheduleSm2(r1, 4, 2000);
  assert.equal(r2.repetitions, 2);
  assert.equal(r2.intervalDays, 6);
  const lapse = spacedRepetition.scheduleSm2(r2, 1, 3000);
  assert.equal(lapse.repetitions, 0);
  assert.equal(lapse.intervalDays, 1);
});

test('versionHistory: computes added and removed line deltas accurately', () => {
  const delta = versionHistory.computeLineDelta('line A\nline B', 'line A\nline C\nline D');
  assert.equal(delta.added, 2);
  assert.equal(delta.removed, 1);
});

test('outline: extracts headings and ignores headings inside fenced code blocks', () => {
  const md = [
    '# Linear Algebra',
    'Intro text',
    '## Eigenvalues',
    '```python',
    '# not a heading',
    '```',
    '### Spectral Theorem',
  ].join('\n');
  const h = outline.extractDocumentOutline(md);
  assert.equal(h.length, 3);
  assert.equal(h[0].text, 'Linear Algebra');
  assert.equal(h[0].level, 1);
  assert.equal(h[1].text, 'Eigenvalues');
  assert.equal(h[2].text, 'Spectral Theorem');
  assert.equal(h[2].level, 3);
});

test('studioPrompt: preserves default prompt when omitted and appends custom focus when provided', () => {
  const defaultPrompt = studioPrompt.buildStudioReportPrompt('report');
  assert.equal(defaultPrompt, studioPrompt.REPORT_PROMPTS.report.instruction);
  assert.equal(studioPrompt.buildStudioReportPrompt('report', '   '), defaultPrompt);

  const customPrompt = studioPrompt.buildStudioReportPrompt(
    'study-guide',
    '  Focus on   matrix proofs & edge cases  '
  );
  assert.ok(customPrompt.includes(studioPrompt.REPORT_PROMPTS['study-guide'].instruction));
  assert.ok(customPrompt.includes('User Custom Focus & Specific Instructions'));
  assert.ok(customPrompt.includes('Focus on matrix proofs & edge cases'));

  const fallbackDefault = studioPrompt.buildFallbackReportMarkdown(
    { title: 'SVD', folder: 'Math', content: '# SVD\n\n$$A = U\\Sigma V^T$$' },
    'briefing'
  );
  assert.ok(!fallbackDefault.includes('Custom Focus:'));

  const fallbackCustom = studioPrompt.buildFallbackReportMarkdown(
    { title: 'SVD', folder: 'Math', content: '# SVD\n\n$$A = U\\Sigma V^T$$' },
    'briefing',
    'Explain geometric rotation vs scaling'
  );
  assert.ok(fallbackCustom.includes('> **Custom Focus:** Explain geometric rotation vs scaling'));

  const multi = studioPrompt.combineNotesForStudio(
    [
      { title: 'Lec 1', folder: 'PHYS 101', content: '# Kinematics' },
      { title: 'Lec 2', folder: 'PHYS 101', content: '# Dynamics' },
    ],
    'PHYS 101 (2 notes)'
  );
  assert.equal(multi.sourceCount, 2);
  assert.ok(multi.content.includes('Source 1: Lec 1') && multi.content.includes('Source 2: Lec 2'));
});

test('computeCell: evaluates chained STEM variables safely without eval()', () => {
  const res = computeCell.evaluateComputeCell('# test\nv0 = 20\ntheta = pi / 4\ng = 10\nR = v0^2 * sin(2 * theta) / g');
  assert.ok(Math.abs(res.variables.r - 40) < 1e-6);
  const errRes = computeCell.evaluateComputeCell('bad = 2 + * (');
  assert.ok(errRes.lines[0].error);
});

test('exportLatex: builds compilable .tex and Anki .tsv decks', () => {
  const tex = exportLatex.buildLatexDocument({
    title: 'Eigenvalues & SVD',
    folder: 'MATH 240',
    content: '# Overview\n\nLet $A = U\\Sigma V^T$.\n\n- Key property',
  });
  assert.ok(tex.includes('\\documentclass[11pt]{article}'));
  assert.ok(tex.includes('Eigenvalues \\& SVD'));
  assert.ok(tex.includes('$A = U\\Sigma V^T$'));
  assert.ok(tex.includes('\\begin{itemize}'));

  const cards = spacedRepetition.extractFlashcardsFromNotes(sampleVault.SAMPLE_NOTES);
  const tsv = exportLatex.buildAnkiTsv(cards);
  assert.ok(tsv.startsWith('#separator:tab'));
  assert.ok(tsv.split('\n').length >= cards.length + 3);
});

test('matrixMath: computes determinant, trace, rank, inverse & complex eigenvalues', () => {
  const rot = matrixMath.analyzeMatrix2x2([
    [0, -1],
    [1, 0],
  ]);
  assert.equal(rot.det, 1);
  assert.equal(rot.trace, 0);
  assert.equal(rot.rank, 2);
  assert.ok(rot.eigenvalues[0].includes('i'));

  const singular = matrixMath.analyzeMatrix2x2([
    [2, 4],
    [1, 2],
  ]);
  assert.equal(singular.det, 0);
  assert.equal(singular.rank, 1);
  assert.equal(singular.invertible, false);
  assert.equal(singular.inverse, null);

  const m3 = matrixMath.analyzeMatrix3x3([
    [1, 0, 0],
    [0, 2, 0],
    [0, 0, 3],
  ]);
  assert.equal(m3.det, 6);
  assert.equal(m3.trace, 6);
  assert.equal(m3.rank, 3);
});

test('formulaSheet: extracts deduplicated display equations into a printable Markdown sheet', () => {
  const md = formulaSheet.buildFormulaSheetMarkdown('Midterm Sheet', sampleVault.SAMPLE_NOTES);
  assert.ok(md.includes('# Midterm Sheet'));
  assert.ok(md.includes('$$'));
  assert.ok(md.includes('Compiled '));
});

test('unitConverter: converts STEM units accurately across energy, temp, and angle', () => {
  const k = unitConverter.convertUnit('temperature', 0, 'C', 'K');
  assert.ok(Math.abs(k - 273.15) < 1e-6);
  const f = unitConverter.convertUnit('temperature', 100, 'C', 'F');
  assert.ok(Math.abs(f - 212) < 1e-6);
  const deg = unitConverter.convertUnit('angle', Math.PI, 'rad', 'deg');
  assert.ok(Math.abs(deg - 180) < 1e-6);
  const j = unitConverter.convertUnit('energy', 1, 'cal', 'J');
  assert.ok(Math.abs(j - 4.184) < 1e-6);
});

test('citations: formats BibTeX with arXiv eprint and DOI cleanly', () => {
  const bib = citations.formatBibtex({
    author: 'Gilbert Strang',
    title: 'Linear Algebra and Learning from Data',
    year: '2019',
    venue: 'Wellesley-Cambridge Press',
    identifier: '10.1137/1.9781611975673',
  });
  assert.ok(bib.startsWith('@article{strang2019linear,'));
  assert.ok(bib.includes('doi     = {10.1137/1.9781611975673}'));
});

test('calculusMath: computes numerical derivative and Simpson definite integral accurately', () => {
  // f(x) = x^2 -> f'(3) = 6, integral from 0 to 3 = 9
  const res = calculusMath.analyzeCalculusFn('x^2', 3, 0, 3);
  assert.equal(res.ok, true);
  assert.ok(Math.abs(res.fx0 - 9) < 1e-6);
  assert.ok(Math.abs(res.slope - 6) < 1e-4);
  assert.ok(Math.abs(res.integral - 9) < 1e-4);
});

test('vaultStats: aggregates notes, folders, words, equations & artifacts', () => {
  const s = vaultStats.computeVaultStats(sampleVault.SAMPLE_NOTES);
  assert.equal(s.noteCount, sampleVault.SAMPLE_NOTES.length);
  assert.ok(s.wordCount > 100);
  assert.ok(s.equationCount >= 3);
});

test('circuitMath: computes RC time constant, cutoff frequency & stored energy', () => {
  const rc = circuitMath.analyzeRcCircuit(1000, 10, 5);
  assert.ok(Math.abs(rc.tauSec - 0.01) < 1e-9);
  assert.ok(Math.abs(rc.cutoffHz - 1 / (2 * Math.PI * 0.01)) < 1e-4);
  assert.ok(Math.abs(rc.maxCurrentMa - 5) < 1e-6);
  assert.ok(Math.abs(rc.storedEnergyMj - 0.125) < 1e-6);
});

test('chemMath: parses parenthesized chemical formulas and computes molar mass & moles', () => {
  const water = chemMath.analyzeStoichiometry('H2O', 18.015);
  assert.equal(water.ok, true);
  assert.ok(Math.abs(water.molarMass - 18.015) < 0.01);
  assert.ok(Math.abs(water.moles - 1.0) < 0.01);

  const caoh2 = chemMath.analyzeStoichiometry('Ca(OH)2', 74.09);
  assert.equal(caoh2.ok, true);
  assert.ok(Math.abs(caoh2.molarMass - 74.092) < 0.05);
  assert.equal(caoh2.breakdown.find((b) => b.symbol === 'O')?.count, 2);

  const bad = chemMath.analyzeStoichiometry('NotAFormula123');
  assert.equal(bad.ok, false);
});

test('regressionMath: computes exact OLS slope, intercept & R^2 for linear lab data', () => {
  const fit = regressionMath.computeLinearRegression('0, 1\n1, 3\n2, 5\n3, 7');
  assert.equal(fit.ok, true);
  assert.ok(Math.abs(fit.slope - 2) < 1e-9);
  assert.ok(Math.abs(fit.intercept - 1) < 1e-9);
  assert.ok(Math.abs(fit.rSquared - 1) < 1e-9);
});

test('complexMath: computes polar form, product, and quotient accurately', () => {
  const res = complexMath.analyzeComplexPair({ re: 3, im: 4 }, { re: 0, im: 1 });
  assert.ok(Math.abs(res.z1Polar.r - 5) < 1e-9);
  assert.ok(Math.abs(res.z2Polar.deg - 90) < 1e-9);
  // (3 + 4i) * i = -4 + 3i
  assert.equal(res.product.re, -4);
  assert.equal(res.product.im, 3);
  // (3 + 4i) / i = 4 - 3i
  assert.ok(res.quotient && Math.abs(res.quotient.re - 4) < 1e-9 && Math.abs(res.quotient.im + 3) < 1e-9);
});

test('semanticSearch: finds related notes via TF-IDF cosine + LaTeX tokens and retrieves RAG chunks', () => {
  const related = semanticSearch.findRelatedNotes(sampleVault.SAMPLE_NOTES[0], sampleVault.SAMPLE_NOTES, 3);
  assert.ok(Array.isArray(related));
  const chunks = semanticSearch.retrieveVaultRagChunks('singular value decomposition matrix', sampleVault.SAMPLE_NOTES, 'nonexistent', 2);
  assert.ok(chunks.length >= 1);
  assert.equal(chunks[0].noteId, 'svd');
});

test('studyAnalytics: computes 56-day heatmap and consecutive streak days', () => {
  const now = new Date(2026, 11, 8, 12, 0, 0).getTime();
  const d0 = studyAnalytics.formatLocalDateKey(now);
  const d1 = studyAnalytics.formatLocalDateKey(now - 86_400_000);
  const logs = {
    [d1]: { date: d1, cardsReviewed: 5, examsCompleted: 0, minutesStudied: 25 },
    [d0]: { date: d0, cardsReviewed: 8, examsCompleted: 1, minutesStudied: 30 },
  };
  const summary = studyAnalytics.computeStudyAnalytics(logs, 56, now);
  assert.equal(summary.currentStreak, 2);
  assert.equal(summary.totalReviews, 13);
  assert.equal(summary.totalExams, 1);
  assert.equal(summary.heatmapDays.length, 56);
});

test('surface3dMath: generates sorted 3D quads and integrates RK4 ODE trajectories', () => {
  const quads = surface3dMath.buildProjectedSurfaceQuads('saddle', 35, 50, 10);
  assert.equal(quads.length, 100);
  assert.ok(quads[0].depth <= quads[quads.length - 1].depth);

  // Harmonic oscillator conserves x^2 + y^2 = r^2 under RK4
  const traj = surface3dMath.integratePhaseTrajectory('harmonic', 2, 0, 0.05, 100);
  const last = traj[traj.length - 1];
  assert.ok(Math.abs(Math.hypot(last.x, last.y) - 2) < 1e-3);
});

test('studyPlanner: sorts incomplete upcoming deadlines before completed items', () => {
  const sorted = studyPlanner.sortPlannerItems([
    { id: '1', title: 'Done', course: 'Math', kind: 'pset', dueDate: '2026-12-01', completed: true },
    { id: '2', title: 'Later', course: 'Math', kind: 'exam', dueDate: '2026-12-20', completed: false },
    { id: '3', title: 'Soon', course: 'Physics', kind: 'exam', dueDate: '2026-12-10', completed: false },
  ]);
  assert.equal(sorted[0].id, '3');
  assert.equal(sorted[1].id, '2');
  assert.equal(sorted[2].id, '1');
});

test('vaultBundle: serializes and restores portable .mushin.json vault archives cleanly', () => {
  const json = vaultBundle.serializeVaultBundle('MIT-STEM', ['MATH 240'], sampleVault.SAMPLE_NOTES);
  const { bundle, error } = vaultBundle.parseVaultBundle(json);
  assert.equal(error, undefined);
  assert.ok(bundle && bundle.notes.length === sampleVault.SAMPLE_NOTES.length);
  assert.equal(bundle.vaultName, 'MIT-STEM');
  assert.equal(vaultBundle.parseVaultBundle('{"bad":true}').bundle, null);
});

test('textTransforms: formats tables, normalizes LaTeX, polishes arrows, and generates TOC', () => {
  const tbl = textTransforms.formatMarkdownTables('| A | B |\n|---|---|\n| 1 | 200 |');
  assert.equal(tbl.tablesFormatted, 1);
  assert.ok(tbl.content.includes('| 1   | 200 |'));

  const lx = textTransforms.normalizeLatexDelimiters('Inline \\(x^2\\) and \\[E=mc^2\\]');
  assert.equal(lx.fixes, 2);
  assert.ok(lx.content.includes('$x^2$') && lx.content.includes('$$E=mc^2$$'));

  const pol = textTransforms.polishTypography('A -> B and x <= y');
  assert.ok(pol.content.includes('A → B') && pol.content.includes('x ≤ y'));

  const toc = textTransforms.generateTableOfContents('# Title\n\n## Intro\n\n### Details');
  assert.ok(toc.includes('## Contents') && toc.includes('- Intro') && toc.includes('  - Details'));
});

test('textTransforms: analyzes readability, extracts #tags, equations, and note flashcards', () => {
  const md = '# Kinematics #physics #exam\n\nEnergy is $E = mc^2$.\n\n- [ ] Review\n- [x] Done\n\nImpulse :: Change in momentum\nQ: Unit of force?\nA: Newton (N)';
  const stats = textTransforms.analyzeNoteReadability(md);
  assert.equal(stats.equations, 1);
  assert.equal(stats.openTasks, 1);
  assert.equal(stats.doneTasks, 1);
  assert.ok(stats.words > 10);

  const tags = textTransforms.extractNoteTags(md);
  assert.deepEqual(tags, ['exam', 'physics']);

  const cards = textTransforms.parseFlashcardsFromNote(md);
  assert.equal(cards.length, 2);
  assert.equal(cards[0].front, 'Impulse');
  assert.equal(cards[1].back, 'Newton (N)');
});

test('periodicTable: searches elements, formats isotopes, and computes molar mass with parentheses', () => {
  assert.ok(periodicTable.PERIODIC_ELEMENTS.length >= 45);
  const au = periodicTable.searchElements('Au')[0];
  assert.equal(au.z, 79);
  assert.ok(periodicTable.formatIsotopeLatex(au).includes('_{79}'));

  const h2so4 = periodicTable.computeMolarMass('H2SO4');
  assert.ok(h2so4 && Math.abs(h2so4.totalMass - 98.072) < 0.1);

  const caoh2 = periodicTable.computeMolarMass('Ca(OH)2');
  assert.ok(caoh2 && Math.abs(caoh2.totalMass - 74.092) < 0.1);
});

test('latexSnippets: provides 25 categorized searchable LaTeX & proof templates', () => {
  assert.ok(latexSnippets.LATEX_SNIPPETS.length >= 25);
  const maxwell = latexSnippets.searchLatexSnippets('maxwell');
  assert.ok(maxwell.length >= 1 && maxwell[0].id === 'maxwell');
});

test('quickCalc: evaluates math, unit conversion, base conversion, elements, molar mass, and constants', () => {
  const m = quickCalc.evaluateQuickQuery('= 2 * 3 + 4');
  assert.ok(m && m.kind === 'math' && m.insertText === '10');

  const u = quickCalc.evaluateQuickQuery('100 km to m');
  assert.ok(u && u.kind === 'unit' && u.value.includes('1.0000e+5'));

  const b = quickCalc.evaluateQuickQuery('bin(42)');
  assert.ok(b && b.kind === 'base' && b.value === '0b101010');

  const h = quickCalc.evaluateQuickQuery('0xFF');
  assert.ok(h && h.kind === 'base' && h.insertText === '255');

  const el = quickCalc.evaluateQuickQuery('elem Au');
  assert.ok(el && el.kind === 'element' && el.label.includes('Gold'));

  const mw = quickCalc.evaluateQuickQuery('molar H2O');
  assert.ok(mw && mw.kind === 'molar' && mw.value.startsWith('18.015'));

  const c = quickCalc.evaluateQuickQuery('const planck');
  assert.ok(c && c.kind === 'constant' && c.label.includes('Planck'));
});

test('quantumMath: computes 1D infinite well and harmonic oscillator eigenstates accurately', () => {
  const box = quantumMath.computeQuantumState('box', 3, null, 4, 0, 100);
  assert.equal(box.energyRatio, 9);
  assert.equal(box.nodes, 2);
  assert.ok(Math.abs(box.expectationX - 2) < 0.05);

  const ho = quantumMath.computeQuantumState('harmonic', 1, null, 4, 0, 100);
  assert.equal(ho.energyRatio, 0.5);
  assert.ok(Math.abs(ho.expectationX) < 0.05);
});

test('opticsMath: solves thin-lens equation for real, virtual, and focal-point cases', () => {
  const realImg = opticsMath.solveThinLens('converging', 5, 10, 2);
  assert.ok(realImg.isReal && !realImg.isUpright);
  assert.ok(Math.abs(realImg.imageDistance - 10) < 1e-4);
  assert.ok(Math.abs(realImg.magnification - -1) < 1e-4);

  const virtImg = opticsMath.solveThinLens('diverging', 5, 10, 2);
  assert.ok(!virtImg.isReal && virtImg.isUpright);

  const infImg = opticsMath.solveThinLens('converging', 5, 5, 2);
  assert.equal(infImg.imageDistance, null);
});

test('graphAlgoMath: finds optimal weighted shortest path with Dijkstra and A*', () => {
  const diamond = graphAlgoMath.GRAPH_ALGO_PRESETS[0];
  const dij = graphAlgoMath.runGraphAlgorithm(diamond, 'dijkstra');
  assert.equal(dij.totalCost, 9);
  assert.deepEqual(dij.shortestPath, ['S', 'A', 'B', 'D', 'C', 'T']);

  const astar = graphAlgoMath.runGraphAlgorithm(diamond, 'astar');
  assert.equal(astar.totalCost, 9);
  assert.ok(astar.steps.length >= 2);
});

test('vaultHealth: detects broken wikilinks, unbalanced LaTeX, stubs, and duplicate titles', () => {
  const mockNotes = [
    { id: '1', title: 'Alpha', folder: 'Physics', content: 'See [[MissingNote]] and $$E=mc^2', updatedAt: '', backlinks: [] },
    { id: '2', title: 'Alpha', folder: 'Math', content: 'Short stub', updatedAt: '', backlinks: [] },
  ];
  const report = vaultHealth.analyzeVaultHealth(mockNotes);
  assert.equal(report.brokenLinks.length, 1);
  assert.equal(report.unbalancedLatex.length, 1);
  assert.equal(report.duplicateTitles.length, 1);
  assert.equal(report.stubNotes.length, 2);
  assert.ok(report.score < 100);
  const md = vaultHealth.formatVaultHealthMarkdown(report);
  assert.ok(md.includes('Broken Wikilinks'));
});

test('expanded STEM libraries: 13 themes, 24 constants, 60+ symbols, 12 templates, 12 unit categories', () => {
  assert.ok(themes.THEMES.length >= 13);
  assert.ok(stemConstants.STEM_CONSTANTS.length >= 24);
  assert.ok(mathSymbols.QUICK_MATH_SYMBOLS.length >= 60);
  assert.ok(noteTemplates.STEM_NOTE_TEMPLATES.length >= 12);
  assert.ok(Object.keys(unitConverter.UNIT_CATEGORIES).length >= 12);
});

test('graphAura: computes Vault Aura score, Grind rank tiers, and work-weighted Node Aura', () => {
  assert.equal(graphAura.GRAPH_AURA_ORDER.length, 4);
  const tel = graphAura.computeVaultAuraTelemetry(sampleVault.SAMPLE_NOTES, 12);
  assert.ok(tel.auraScore > 300);
  assert.ok(['GRINDER', 'SCHOLAR', 'ARCHITECT', 'POLYMATH', 'APEX'].includes(tel.rank));
  assert.ok(tel.progressPct >= 4 && tel.progressPct <= 100);
  assert.equal(graphAura.hexToRgba('#818cf8', 0.5), 'rgba(129, 140, 248, 0.5)');
});

test('stemLectureParser: captures full equations across 5 STEM disciplines with zero prose false positives', () => {
  const stemExprs = [
    'int_0^inf e^(-x^2) dx = sqrt(pi)/2',
    'lim_(x->0) sin(x)/x = 1',
    'sum_(n=1)^inf 1/n^2 = pi^2/6',
    'df/dx + dg/dy = 0',
    'grad f = (df/dx, df/dy, df/dz)',
    'Ax = lambda x',
    '||Ax - b||_2^2',
    'x_hat = (A^T A)^(-1) A^T b',
    'P(A|B) = P(B|A)P(A)/P(B)',
    'E = 1/2 m v^2 + mgh',
    'i hbar dpsi/dt = H psi',
    'Delta x Delta p >= hbar/2',
    'div E = rho/eps0',
    'curl B = mu0 J',
    '<psi|H|psi>',
    'dU = T dS - P dV',
    '2H2 + O2 -> 2H2O',
    'CO2 + H2O <-> H2CO3',
    'Delta G = Delta H - T Delta S',
    'pH = -log[H+]',
    'O(n log n)',
    'Theta(V + E)',
    'forall x in R, x^2 >= 0',
    'A union B',
  ];
  for (const expr of stemExprs) {
    const line = `Notes: ${expr}`;
    const match = mathParser.detectMathAtCursor(line, line.length);
    assert.ok(match, `Expected full match for "${expr}"`);
    assert.equal(match.raw.trim(), expr, `Expected full span for "${expr}", got "${match.raw}"`);
    assert.ok(match.suggestions[0]?.latex.length > 0);
  }

  const proseTraps = [
    'The professor said we have an exam on Friday at 3pm',
    'See chapter 4 and section 2.1 for homework',
    'Check https://mit.edu/course/18-06 for slides',
    'We discussed COVID-19 and B2B SaaS models',
    'I need to review this before office hours tomorrow',
  ];
  for (const prose of proseTraps) {
    assert.equal(mathParser.detectMathAtCursor(prose, prose.length), null, `Unexpected false positive on: ${prose}`);
  }
});

test('ambientIntent: skims active cursor line for standalone sqrt, graph, labs, integrals & proofs', () => {
  const bareSqrt = ambientIntent.detectAmbientIntent('# Note\nSome bottom text', 'sqrt');
  assert.ok(bareSqrt && bareSqrt.kind === 'math' && bareSqrt.insertMarkdown === '$\\sqrt{x}$');

  const bareGraph = ambientIntent.detectAmbientIntent('# Note\nSome bottom text', 'graph');
  assert.ok(bareGraph && bareGraph.artifactId === 'plot');

  const customPlot = ambientIntent.detectAmbientIntent('# Note', 'create a graph for 3x^2 + 2');
  assert.ok(customPlot && customPlot.artifactId === 'plot' && customPlot.insertMarkdown === ':::artifact plot 3x^2 + 2');

  const g = ambientIntent.detectAmbientIntent('# Calc\nLet us graph the function now');
  assert.ok(g && g.artifactId === 'plot');

  const sq = ambientIntent.detectAmbientIntent('Take the sqrt of x^2 + 1');
  assert.ok(sq && sq.kind === 'math' && sq.insertMarkdown === '$\\sqrt{x^2 + 1}$');

  const q = ambientIntent.detectAmbientIntent('Solve the particle in a box eigenstates');
  assert.ok(q && q.artifactId === 'quantum');

  const alg = ambientIntent.detectAmbientIntent('Trace dijkstra shortest path');
  assert.ok(alg && alg.artifactId === 'algo');

  const mx = ambientIntent.detectAmbientIntent("Write down Maxwell's equations");
  assert.ok(mx && mx.kind === 'snippet' && mx.insertMarkdown.includes('\\nabla \\cdot \\mathbf{E}'));

  // Does not duplicate an artifact that was just inserted
  assert.equal(ambientIntent.detectAmbientIntent('Let us graph the function\n:::artifact plot'), null);
});

test('symbolicMath: differentiates polynomials/trig/exp and solves linear, real & complex quadratics', () => {
  const d1 = symbolicMath.symbolicDifferentiate('3x^3 - 2x^2 + 5x - 1');
  assert.ok(d1 && d1.derivative === '9x^2 - 4x + 5');

  const d2 = symbolicMath.symbolicDifferentiate('sin(3x)');
  assert.ok(d2 && d2.derivative === '3cos(3x)');

  const d3 = symbolicMath.symbolicDifferentiate('e^(4x)');
  assert.ok(d3 && d3.derivative === '4e^{4x}');

  const qReal = symbolicMath.solveAlgebraicEquation('2x^2 - 5x + 2 = 0');
  assert.ok(qReal && qReal.kind === 'quadratic' && qReal.discriminant === 9);
  assert.deepEqual(qReal.roots, ['2', '0.5']);

  const qComplex = symbolicMath.solveAlgebraicEquation('x^2 + 2x + 5 = 0');
  assert.ok(qComplex && qComplex.discriminant === -16 && qComplex.summary.includes('± 2i'));

  const lin = symbolicMath.solveAlgebraicEquation('3x - 9 = 0');
  assert.ok(lin && lin.kind === 'linear' && lin.roots[0] === '3');
});

test('backlinks: extracts contextual linked & unlinked mentions and converts unlinked mentions cleanly', () => {
  const target = { id: 'a', title: 'Eigenvalues', folder: 'Math', content: '# Eigenvalues', updatedAt: '', backlinks: [] };
  const n1 = { id: 'b', title: 'SVD', folder: 'Math', content: 'We use [[Eigenvalues]] of A^T A.', updatedAt: '', backlinks: [] };
  const n2 = { id: 'c', title: 'Quantum', folder: 'Physics', content: 'Energy levels are eigenvalues of H.', updatedAt: '', backlinks: [] };
  const res = backlinks.findContextualBacklinks(target, [target, n1, n2]);
  assert.equal(res.linked.length, 1);
  assert.equal(res.linked[0].noteId, 'b');
  assert.equal(res.unlinked.length, 1);
  assert.equal(res.unlinked[0].noteId, 'c');

  const converted = backlinks.linkFirstUnlinkedMention(n2.content, target.title);
  assert.ok(converted.includes('[[Eigenvalues]]'));
});

test('exportHtml: preserves custom :::artifact plot <expr> formula in exported offline HTML', () => {
  const html = exportHtml.buildPortableHtml(
    {
      id: 'p1',
      title: 'Parabola Test',
      folder: 'Math',
      content: '# Parabola\n\n:::artifact plot 3x^2 + 2',
      updatedAt: '',
      backlinks: [],
    },
    themes.THEMES[0],
    'TestVault'
  );
  assert.ok(html.includes('value="3x^2 + 2"'));
});

test('linearSystemMath: solves 3x3 and 2x2 systems via Gaussian elimination and detects singular matrices', () => {
  const res = linearSystemMath.solveLinearSystem(
    [
      [2, 1, -1],
      [-3, -1, 2],
      [-2, 1, 2],
    ],
    [8, -11, -3]
  );
  assert.equal(res.status, 'unique');
  assert.deepEqual(res.solution, [2, 3, -1]);
  assert.ok(res.residualNorm !== null && res.residualNorm < 1e-6);
  assert.ok(res.steps.length >= 4);

  const sing = linearSystemMath.solveLinearSystem(
    [
      [1, 2],
      [2, 4],
    ],
    [3, 6]
  );
  assert.equal(sing.status, 'singular');
  assert.equal(sing.solution, null);
});

test('symbolicMath: performs symbolic integration and Maclaurin Taylor series expansions', () => {
  const i1 = symbolicMath.symbolicIntegrate('3x^2 - 2x + 5');
  assert.ok(i1 && i1.integral === 'x^3 - x^2 + 5x + C');

  const i2 = symbolicMath.symbolicIntegrate('1/x');
  assert.ok(i2 && i2.integral === 'ln|x| + C');

  const t1 = symbolicMath.getTaylorExpansion('sin(x)');
  assert.ok(t1 && t1.latex.includes('\\frac{x^3}{3!}'));
});

test('dimensionalAnalysis: verifies SI dimensional consistency and catches mismatches', () => {
  const ok1 = dimensionalAnalysis.checkDimensionalConsistency('E = m * c^2');
  assert.equal(ok1.consistent, true);
  assert.equal(ok1.lhsDim, '[M · L^2 · T^-2]');

  const ok2 = dimensionalAnalysis.checkDimensionalConsistency('v = sqrt(2 * g * h)');
  assert.equal(ok2.consistent, true);

  const bad = dimensionalAnalysis.checkDimensionalConsistency('F = m * v');
  assert.equal(bad.consistent, false);
});

test('truthTableMath: classifies tautologies, contradictions, and computes DNF', () => {
  const taut = truthTableMath.generateTruthTable('(A -> B) <-> (!A || B)');
  assert.equal(taut.classification, 'Tautology');
  assert.equal(taut.rows.length, 4);

  const contra = truthTableMath.generateTruthTable('A && !A');
  assert.equal(contra.classification, 'Contradiction');

  const xor = truthTableMath.generateTruthTable('A ^ B');
  assert.equal(xor.classification, 'Contingency');
  assert.ok(xor.dnf.includes('¬A') && xor.dnf.includes('¬B'));
});

test('statsMath: computes descriptive statistics, quartiles, 95% CI, t-stat & histogram bins', () => {
  const vals = statsMath.parseNumericDataset('10, 12, 14, 16, 18');
  const s = statsMath.computeDescriptiveStats(vals, 14);
  assert.ok(s);
  assert.equal(s.count, 5);
  assert.equal(s.mean, 14);
  assert.equal(s.median, 14);
  assert.equal(s.iqr, 4);
  assert.equal(s.tStat, 0);
  assert.equal(s.bins.length, 6);
});

test('draftJournal: records, recovers diverged drafts, and auto-clears matching snapshots', () => {
  const map = new Map();
  const store = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
  };

  draftJournal.recordDraftSnapshot('n1', 'Quantum', 'Updated $\\psi(x)$', store, 1000);
  const hit = draftJournal.findRecoverableDraft('n1', 'Old disk content', store);
  assert.ok(hit);
  assert.equal(hit.title, 'Quantum');
  assert.ok(hit.content.includes('\\psi(x)'));

  const same = draftJournal.findRecoverableDraft('n1', 'Updated $\\psi(x)$', store);
  assert.equal(same, null);

  draftJournal.recordDraftSnapshot('n2', 'Calc', 'Dirty draft', store, 2000);
  draftJournal.clearDraftSnapshot('n2', store);
  assert.equal(draftJournal.findRecoverableDraft('n2', 'Disk', store), null);
  assert.equal(draftJournal.formatDraftAge(1_000_000 - 120_000, 1_000_000), '2m ago');
});

test('exportHtml: renders Markdown tables, Obsidian callouts, and interactive checklists', () => {
  const theme = themes.THEMES[0];
  const note = {
    id: 'rich-export',
    title: 'Kinematics Lab',
    folder: 'Physics',
    updatedAt: 'Now',
    tags: ['physics'],
    content: [
      '# Kinematics Lab',
      '',
      '| Variable | Meaning | Units |',
      '| --- | --- | --- |',
      '| v_0 | Initial velocity | m/s |',
      '',
      '> [!THEOREM] Energy Conservation',
      '> Total mechanical energy is constant.',
      '',
      '- [x] Derive equations of motion',
      '- [ ] Verify with sensor data',
    ].join('\n'),
  };
  const html = exportHtml.buildPortableHtml(note, theme);
  assert.ok(html.includes('<table class="md-table">'));
  assert.ok(html.includes('<th>Variable</th>'));
  assert.ok(html.includes('<td>Initial velocity</td>'));
  assert.ok(html.includes('md-callout-theorem'));
  assert.ok(html.includes('Energy Conservation'));
  assert.ok(html.includes('md-task-list'));
  assert.ok(html.includes('checked'));
});

test('odeMath: safely compiles dy/dx = f(x, y), builds slope field, and integrates RK4 curves', () => {
  const fn = odeMath.compileOdeFn('y');
  assert.ok(fn);
  // dy/dx = y with y(0) = 1 -> y(1) = e ≈ 2.71828
  const bounds = { xMin: -2, xMax: 2, yMin: -4, yMax: 4 };
  const segs = odeMath.computeSlopeField(fn, bounds, 9, 7);
  assert.equal(segs.length, 63);

  const pts = odeMath.integrateRk4Bidirectional(fn, 0, 1, bounds, 0.05, 40);
  const atOne = pts.find((p) => Math.abs(p.x - 1) < 0.03);
  assert.ok(atOne);
  assert.ok(Math.abs(atOne.y - Math.E) < 1e-4, `Expected ~e, got ${atOne.y}`);

  // Reject invalid syntax cleanly
  assert.equal(odeMath.compileOdeFn('y + * 2'), null);
});

test('quickCalc: evaluates instant stats and boolean truth tables offline', () => {
  const st = quickCalc.evaluateQuickQuery('stats 10, 12, 14, 16, 18');
  assert.ok(st);
  assert.ok(st.value.includes('μ=14.000'));

  const tr = quickCalc.evaluateQuickQuery('truth (A -> B) <-> (!A || B)');
  assert.ok(tr);
  assert.ok(tr.value.includes('Tautology'));
});

test('formulaIndex: extracts equations, theorems & exam hints across vault while ignoring code fences', () => {
  const sampleNotes = [
    {
      id: 'f1',
      title: 'Electrostatics',
      folder: 'Physics',
      updatedAt: 'Now',
      tags: ['physics'],
      content: [
        '# Gauss Law',
        '',
        '$$\\nabla \\cdot \\mathbf{E} = \\frac{\\rho}{\\varepsilon_0}$$',
        '',
        '```latex',
        '$$ignored_code_block = 0$$',
        '```',
        '',
        '> [!THEOREM] Divergence Theorem',
        '> Flux through a closed surface equals the volume integral of divergence.',
        '',
        '> [!EXAM] Boundary Condition',
        '> Remember tangential E is continuous across interfaces.',
      ].join('\n'),
    },
  ];

  const entries = formulaIndex.extractVaultFormulaIndex(sampleNotes);
  assert.equal(entries.length, 3);
  assert.equal(entries[0].kind, 'equation');
  assert.equal(entries[0].section, 'Gauss Law');
  assert.equal(entries[1].kind, 'theorem');
  assert.equal(entries[2].kind, 'exam');

  const onlyTheorems = formulaIndex.filterFormulaIndex(entries, 'divergence', 'theorem');
  assert.equal(onlyTheorems.length, 1);

  const md = formulaIndex.exportFormulaIndexMarkdown(entries);
  assert.ok(md.includes('Master Vault Formula & Theorem Index'));
  assert.ok(md.includes('\\varepsilon_0'));
});

test('thermoMath: computes Ideal vs Van der Waals isotherms, Carnot efficiency & isothermal work', () => {
  const res = thermoMath.computeThermoAnalysis({
    gasId: 'co2',
    tempHotK: 400,
    tempColdK: 200,
    moles: 1,
  });
  assert.equal(res.points.length, 64);
  assert.ok(Math.abs(res.carnotEfficiency - 0.5) < 1e-9);
  assert.equal(res.subcritical, false);
  assert.ok(res.isothermalWorkJ > 0);
});

test('bodeMath: computes 1st-order -3 dB cutoff and 2nd-order resonant Q-factor accurately', () => {
  const lp1 = bodeMath.computeBodeResponse({ kind: 'lowpass1', cutoffHz: 100, damping: 0.707, samples: 81 });
  // Midpoint of 2 decades below..2 decades above is exact cutoff frequency (100 Hz)
  const mid = lp1.points[40];
  assert.ok(Math.abs(mid.freqHz - 100) < 1e-6);
  assert.ok(Math.abs(mid.magDb - -3.0103) < 0.02);
  assert.ok(Math.abs(mid.phaseDeg - -45) < 0.1);

  const lp2 = bodeMath.computeBodeResponse({ kind: 'lowpass2', cutoffHz: 100, damping: 0.25 });
  assert.ok(Math.abs(lp2.qFactor - 2) < 1e-9);
  assert.ok(lp2.resonantPeakDb > 5);
});

test('citations: extracts deduplicated arXiv IDs, DOIs, and [@keys] into BibTeX across vault', () => {
  const refs = citations.extractVaultCitations([
    { title: 'Note A', content: 'See arXiv:2301.07041 and DOI 10.1038/s41586-020-2649-2 and [@feynman1965].' },
    { title: 'Note B', content: 'Re-citing arXiv:2301.07041 here.' },
  ]);
  assert.equal(refs.length, 3);
  const arxivRef = refs.find((r) => r.kind === 'arxiv');
  assert.ok(arxivRef);
  assert.deepEqual(arxivRef.citedInNotes, ['Note A', 'Note B']);

  const bib = citations.exportVaultBibtex(refs);
  assert.ok(bib.includes('2301.07041'));
  assert.ok(bib.includes('10.1038/s41586-020-2649-2'));
  assert.ok(bib.includes('@misc{feynman1965'));
});

test('bioMath & quickCalc: translates DNA -> mRNA -> protein, reverse complement, GC% & Tm', () => {
  const res = bioMath.analyzeDnaSequence('ATGGCCATTGTATAG');
  assert.ok(res);
  assert.equal(res.mrna, 'AUGGCCAUUGUAUAG');
  assert.equal(res.protein1, 'MAIV*');
  assert.equal(res.protein3, 'Met-Ala-Ile-Val-STOP');
  assert.equal(res.reverseComplement, 'CTATACAATGGCCAT');
  assert.ok(res.gcPercent > 35 && res.gcPercent < 45);

  const qc = quickCalc.evaluateQuickQuery('dna ATGGCCATTGTATAG');
  assert.ok(qc);
  assert.equal(qc.value, 'Met-Ala-Ile-Val-STOP');
});

test('SPEC-101 & SPEC-108 (fsrs): schedules FSRS v5 reviews, retrievability decay & 14-day workload forecast', () => {
  const t0 = 1_700_000_000_000;
  const card = fsrs.createNewFsrsCard(t0);
  const r1 = fsrs.scheduleFsrsReview(card, 3, t0, 0.9);
  assert.equal(r1.next.reps, 1);
  assert.ok(r1.intervalDays >= 1);
  assert.ok(r1.next.stability > 0);

  const r2 = fsrs.scheduleFsrsReview(r1.next, 4, t0 + r1.intervalDays * 86_400_000, 0.9);
  assert.ok(r2.intervalDays > r1.intervalDays);

  const forecast = fsrs.forecastReviewWorkload([r1.next, r2.next], 14, t0);
  assert.equal(forecast.length, 14);
});

test('SPEC-029, 033, 034, 036 (stemSolvers): balances Fe+O2->Fe2O3, Master Theorem, CRT/modInv & error propagation', () => {
  const chem = stemSolvers.balanceChemicalEquation('Fe + O2 -> Fe2O3');
  assert.ok(chem);
  assert.deepEqual(chem.coefficients, [4, 3, 2]);
  assert.equal(chem.balanced, '4Fe + 3O2 -> 2Fe2O3');

  const mt = stemSolvers.solveMasterTheorem(2, 2, 1);
  assert.ok(mt);
  assert.equal(mt.masterCase, 2);
  assert.equal(mt.complexity, 'Θ(n log n)');

  assert.equal(stemSolvers.modInverse(3, 11), 4);
  assert.equal(stemSolvers.eulerTotient(36), 12);
  assert.equal(stemSolvers.isPrimeNumber(997), true);
  const crt = stemSolvers.solveChineseRemainder([{ rem: 2, mod: 3 }, { rem: 3, mod: 5 }]);
  assert.deepEqual(crt, { x: 8, modulus: 15 });

  const err = stemSolvers.propagateSingleVarError('x^2', 3, 0.1);
  assert.ok(err);
  assert.ok(Math.abs(err.value - 9) < 1e-6);
  assert.ok(Math.abs(err.uncertainty - 0.6) < 1e-3);
});

test('SPEC-039 & SPEC-040 (probDistMath & algebraChecker): computes Normal/Binomial/Poisson & pinpoints algebra errors', () => {
  assert.ok(Math.abs(probDistMath.normalCdf(1.96) - 0.975002) < 1e-4);
  assert.ok(Math.abs(probDistMath.normalInvCdf(0.975) - 1.96) < 1e-3);
  assert.ok(Math.abs(probDistMath.binomialPmf(2, 4, 0.5) - 0.375) < 1e-6);
  assert.ok(Math.abs(probDistMath.poissonPmf(0, 1) - Math.exp(-1)) < 1e-6);

  const ok = algebraChecker.verifyAlgebraicDerivation('(x+1)^2 = x^2 + 2*x + 1');
  assert.ok(ok?.allValid);
  const bad = algebraChecker.verifyAlgebraicDerivation('(x+1)^2 = x^2 + 3*x + 1');
  assert.equal(bad?.allValid, false);
});

test('SPEC-001 & SPEC-002 (noteTransclusion): resolves ![[Note#Heading]] with cycle guard & numbers \\label/\\eqref', () => {
  const vault = [
    { id: '1', title: 'Defs', folder: 'Math', updatedAt: 'Now', tags: [], content: '# Energy\n$E = mc^2$\n# Next\nOther' },
    { id: '2', title: 'LoopA', folder: 'Math', updatedAt: 'Now', tags: [], content: '![[LoopA]]' },
  ];
  const embedded = noteTransclusion.resolveTransclusions('Intro\n![[Defs#Energy]]', vault);
  assert.ok(embedded.includes('$E = mc^2$'));
  assert.ok(!embedded.includes('Other'));

  const cyc = noteTransclusion.resolveTransclusions('![[LoopA]]', vault);
  assert.ok(cyc.includes('Circular Transclusion Blocked'));

  const eq = noteTransclusion.resolveEquationNumbers('$$F = ma \\label{eq:newton}$$\nBy \\eqref{eq:newton}.');
  assert.equal(eq.labels['eq:newton'], 1);
  assert.ok(eq.resolvedMarkdown.includes('\\tag{1}'));
  assert.ok(eq.resolvedMarkdown.includes('By (1).'));
});

test('SPEC-049, 053, 057 (pidMath, titrationMath, bayesMath): simulates PID, exact pH titration & Bayes posterior', () => {
  const pid = pidMath.simulatePidStepResponse({ kp: 2.5, ki: 1.0, kd: 0.6 });
  assert.ok(pid.samples.length > 100);
  assert.ok(pid.steadyStateError < 0.05);

  const titr = titrationMath.computeTitrationCurve({ acidId: 'acetic', acidConcM: 0.1, acidVolMl: 25, baseConcM: 0.1 });
  assert.equal(titr.equivalenceVolMl, 25);
  assert.ok(Math.abs(titr.halfEquivPh - 4.76) < 0.05);
  assert.ok(titr.equivalencePh > 8.0);

  const bayes = bayesMath.computeBayesAnalysis({ prior: 0.01, sensitivity: 0.99, specificity: 0.99 });
  assert.ok(Math.abs(bayes.posteriorPositive - 0.5) < 0.01);
});

test('SPEC-141, 142, 143 (jupyterCodec & academicTemplates): round-trips .ipynb, builds IEEE .tex & HTML slides', () => {
  const md = '# Intro\n\nSome text.\n\n```python\nprint(2 + 2)\n```\n\n---\n\n## Slide 2\nKey point.';
  const nb = jupyterCodec.markdownToIpynb('Demo', md);
  assert.equal(nb.nbformat, 4);
  assert.equal(nb.cells.some((c) => c.cell_type === 'code'), true);

  const back = jupyterCodec.ipynbToMarkdown(JSON.stringify(nb));
  assert.ok(back && back.markdown.includes('print(2 + 2)'));

  const tex = academicTemplates.buildAcademicLatexDocument({ template: 'ieee', title: 'Test Paper', markdown: md });
  assert.ok(tex.includes('\\documentclass[conference]{IEEEtran}'));
  assert.ok(tex.includes('\\section{Intro}'));

  const slides = academicTemplates.buildSlideDeckHtml('Demo', md);
  assert.ok(slides.includes('data-idx="1"'));
  assert.ok(slides.includes('ArrowRight'));
});

test('SPEC-023 (matrixDecomp): computes exact LU, QR, Cholesky, and RREF decompositions', () => {
  const A = [[4, 12, -16], [12, 37, -43], [-16, -43, 98]];
  const chol = matrixDecomp.choleskyDecomposition(A);
  assert.ok(chol);
  assert.ok(Math.abs(chol[0][0] - 2) < 1e-6);
  assert.ok(Math.abs(chol[1][0] - 6) < 1e-6);
  assert.ok(Math.abs(chol[2][2] - 3) < 1e-6);

  const lu = matrixDecomp.luDecomposition([[2, 3], [4, 9]]);
  assert.ok(lu);
  assert.ok(Math.abs(lu.L[1][0] - 2) < 1e-6);
  assert.ok(Math.abs(lu.U[1][1] - 3) < 1e-6);

  const qr = matrixDecomp.qrDecomposition([[1, 1], [0, 1]]);
  assert.ok(qr);
  assert.ok(Math.abs(qr.Q[0][0] - 1) < 1e-6);

  const rref = matrixDecomp.rrefMatrix([[2, 4], [1, 3]]);
  assert.ok(Math.abs(rref[0][0] - 1) < 1e-6 && Math.abs(rref[0][1]) < 1e-6);
});

test('SPEC-096 & SPEC-097 (glossaryEngine): extracts bolded definitions and cross-note LaTeX symbol counts', () => {
  const notes = [
    { id: '1', title: 'Quantum', folder: 'Physics', updatedAt: 'Now', tags: [], content: '- **Hamiltonian**: Total energy operator $\\psi$ and $\\hbar$.' },
    { id: '2', title: 'Waves', folder: 'Physics', updatedAt: 'Now', tags: [], content: 'Wavefunction $\\psi$ oscillates with $\\omega$.' },
  ];
  const gloss = glossaryEngine.extractConceptGlossary(notes);
  assert.equal(gloss.length, 1);
  assert.equal(gloss[0].term, 'Hamiltonian');

  const syms = glossaryEngine.extractSymbolTable(notes);
  assert.equal(syms[0].symbol, '\\psi');
  assert.equal(syms[0].count, 2);
});

test('SPEC-021, 022, 024, 025, 027, 028, 032 (multivarCalc): grad, limits, Laplace, Hessian, roots, series & Lagrange bound', () => {
  const g = multivarCalc.computeGradient2D('x^2 + 3*y');
  assert.ok(g && g.dfdx.includes('2x') && g.dfdy === '3');

  const lim = multivarCalc.evaluateLimit('sin(x)/x', 0);
  assert.ok(lim && lim.exists && lim.lhopitalUsed && Math.abs(lim.limit - 1) < 1e-4);

  const lap = multivarCalc.computeLaplaceTransform('sin(3t)');
  assert.ok(lap && lap.plain === '3/(s^2 + 9)');

  const hess = multivarCalc.classifyHessian2D(4, 0, 2);
  assert.equal(hess.classification, 'Local Minimum');

  const roots = multivarCalc.findPolynomialRoots([1, -3, 2]);
  assert.equal(roots.length, 2);
  assert.ok(roots.some((r) => Math.abs(r.re - 1) < 1e-4));
  assert.ok(roots.some((r) => Math.abs(r.re - 2) < 1e-4));

  assert.equal(multivarCalc.adviseSeriesConvergence('1/n^2')?.verdict, 'Converges');
  assert.equal(multivarCalc.adviseSeriesConvergence('1/n')?.verdict, 'Diverges');
  assert.ok(Math.abs(multivarCalc.computeLagrangeErrorBound(1, 0.1, 0, 2) - 0.001 / 6) < 1e-9);
});

test('SPEC-030 (proofChecker): verifies valid Modus Ponens + Modus Tollens proofs and flags invalid steps', () => {
  const ok = proofChecker.verifyNaturalDeductionProof([
    { line: 1, formula: 'P -> Q', rule: 'Premise' },
    { line: 2, formula: 'P', rule: 'Premise' },
    { line: 3, formula: 'Q', rule: 'MP', refs: [1, 2] },
  ]);
  assert.equal(ok.allValid, true);

  const bad = proofChecker.verifyNaturalDeductionProof([
    { line: 1, formula: 'P -> Q', rule: 'Premise' },
    { line: 2, formula: 'Q', rule: 'Premise' },
    { line: 3, formula: 'P', rule: 'MP', refs: [1, 2] },
  ]);
  assert.equal(bad.allValid, false);
});

test('SPEC-041, 043, 045, 047, 052, 058 (engLabs & automata): Mohr, OpAmp, Kinetics, DFA, Lorentz & Pipe Flow', () => {
  const m = engLabsMath.computeMohrsCircle(100, 0, 0);
  assert.equal(m.sigma1, 100);
  assert.equal(m.maxShear, 50);

  const op = engLabsMath.computeOpAmp({ topology: 'inverting', rInOhm: 1000, rFeedbackOhm: 10000, vIn: 0.5 });
  assert.equal(op.gain, -10);
  assert.equal(op.vOut, -5);

  const kin = engLabsMath.computeEnzymeKinetics({ vMax: 100, km: 5, inhibitionMode: 'competitive', inhibitorConc: 5, ki: 5 });
  assert.equal(kin.effKm, 10);

  const lor = engLabsMath.computeLorentzTransform(0.6, 1, 0);
  assert.ok(Math.abs(lor.gamma - 1.25) < 1e-6);

  const flow = engLabsMath.computePipeFlow({ densityKgM3: 1000, viscosityPaS: 0.001, diameterM: 0.05, velocity1: 1, diameter2M: 0.025, p1Pa: 100000 });
  assert.equal(flow.regime, 'Turbulent');
  assert.ok(Math.abs(flow.velocity2 - 4) < 1e-6);

  const dfa = automataMath.runDfa(automataMath.DFA_PRESETS[2], '110'); // 6 is divisible by 3
  assert.equal(dfa.accepted, true);
  assert.equal(automataMath.runDfa(automataMath.DFA_PRESETS[2], '101').accepted, false);
});

test('SPEC-062, 075, 102, 112 (voiceToLatex & studyModes): spoken math, LaTeX->NumPy, cloze cards & derivation puzzle', () => {
  const tex = voiceToLatex.spokenMathToLatex('integral from 0 to pi of sin x dx');
  assert.ok(tex.includes('\\int_{0}^{\\pi}') && tex.includes('\\sin(x)'));

  const py = voiceToLatex.latexToPythonNumpy('\\frac{\\sin(x)}{\\sqrt{x^2 + 1}}');
  assert.ok(py.includes('np.sin(x)') && py.includes('np.sqrt(x**2 + 1)'));

  const clozes = studyModes.generateEquationClozeCards('$$E = mc^2$$');
  assert.equal(clozes.length, 1);
  assert.equal(clozes[0].answerLatex, 'mc^2');

  const puz = studyModes.createDerivationPuzzle(['Step 1', 'Step 2', 'Step 3']);
  assert.ok(puz);
  assert.equal(studyModes.checkDerivationOrder(puz, ['Step 1', 'Step 2', 'Step 3']).correct, true);
});

test('SPEC-017 (frontmatter): parses and round-trips structured YAML frontmatter', () => {
  const md = '---\ncourse: PHYS 301\nstatus: review\ntags: [quantum, midterm]\n---\n# Lecture 1\nBody';
  const parsed = frontmatter.parseFrontmatter(md);
  assert.equal(parsed.frontmatter?.course, 'PHYS 301');
  assert.deepEqual(parsed.frontmatter?.tags, ['quantum', 'midterm']);
  const out = frontmatter.serializeFrontmatter(parsed.frontmatter, parsed.body);
  assert.ok(out.includes('course: PHYS 301') && out.includes('# Lecture 1'));
});

test('SPEC-035, 042, 050, 051, 059 (physicsEngines): dimensionless, Smith chart, beam, E-field & Hohmann transfer', () => {
  const dim = physicsEngines.computeDimensionlessGroups({ velocity: 343, length: 1 });
  assert.ok(Math.abs(dim.mach - 1) < 1e-6);

  const sm = physicsEngines.computeSmithChartPoint(50, 0, 50);
  assert.ok(Math.abs(sm.gammaMag) < 1e-6 && Math.abs(sm.vswr - 1) < 1e-4);

  const beam = physicsEngines.computeBeamDiagrams(4, 100, 2);
  assert.equal(beam.rA, 50);
  assert.equal(beam.maxMomentNm, 100);

  const ef = physicsEngines.computeElectricField2D([{ q: 1e-9, x: 0, y: 0 }], 1, 0);
  assert.ok(ef.ex > 8 && ef.potentialV > 8);

  const hoh = physicsEngines.computeHohmannTransfer(6678, 42164); // LEO to GEO
  assert.ok(hoh.totalDeltaVKmS > 3.5 && hoh.totalDeltaVKmS < 4.5);
});

test('SPEC-055, 056, 060 (csEngines): CPU cache LRU, sort benchmarks & toy RSA encrypt/decrypt', () => {
  const c = csEngines.simulateCpuCache({ addresses: [0, 64, 0, 64], numSets: 4, ways: 2, blockSizeBytes: 64 });
  assert.equal(c.hits, 2);
  assert.equal(c.misses, 2);

  const s = csEngines.benchmarkSorts([5, 1, 4, 2, 8]);
  assert.deepEqual(s.insertion.sorted, [1, 2, 4, 5, 8]);
  assert.deepEqual(s.merge.sorted, [1, 2, 4, 5, 8]);

  const rsa = csEngines.generateToyRsaKeys(61, 53, 17);
  assert.ok(rsa);
  const cipher = rsa.encrypt(65);
  assert.equal(rsa.decrypt(cipher), 65);
});

test('SPEC-083, 088, 092, 098 (graphIntelligence): shortest path, drift detector, smart query & orphan rescue', () => {
  const notes = [
    { id: '1', title: 'Vectors', folder: 'Math', updatedAt: 'Now', tags: ['exam'], content: 'See [[Matrices]]. **Norm**: length of vector. $v$' },
    { id: '2', title: 'Matrices', folder: 'Math', updatedAt: 'Now', tags: [], content: 'Leads to [[SVD]]. **Norm**: Frobenius matrix size.' },
    { id: '3', title: 'SVD', folder: 'Math', updatedAt: 'Now', tags: ['exam'], content: 'Singular value decomposition of matrices and vectors.' },
    { id: '4', title: 'OrphanNote', folder: 'Math', updatedAt: 'Now', tags: [], content: 'Singular value decomposition of matrices.' },
  ];
  assert.deepEqual(graphIntelligence.findShortestLearningPath(notes, 'Vectors', 'SVD'), ['Vectors', 'Matrices', 'SVD']);
  assert.equal(graphIntelligence.detectDefinitionDrift(notes).length, 1);
  assert.equal(graphIntelligence.evaluateSmartQuery(notes, 'tag:#exam AND has:equation').length, 1);
  const rescue = graphIntelligence.suggestLinksForOrphan(notes[3], notes, 2);
  assert.equal(rescue[0].title, 'SVD');
});

test('SPEC-105, 109, 113, 115 (examEngines): mistake causes, cram deck, readiness score & leeches', () => {
  const causes = examEngines.summarizeMistakeCauses([
    { id: '1', course: 'PHYS', topic: 'Gauss', cause: 'sign-error', loggedAt: 1 },
    { id: '2', course: 'PHYS', topic: 'Ampere', cause: 'sign-error', loggedAt: 2 },
  ]);
  assert.equal(causes['sign-error'], 2);

  const cram = examEngines.selectCramDeck([{ tags: ['midterm-1'] }, { tags: ['final'] }], '#midterm-1');
  assert.equal(cram.length, 1);

  const ready = examEngines.computeExamReadinessScore({ cards: [], unresolvedReviewFlags: 0, recentQuizAccuracy: 0.9 });
  assert.ok(ready.score >= 60);

  const leeches = examEngines.detectLeechCards([{ lapses: 5 }, { lapses: 1 }], 4);
  assert.equal(leeches.length, 1);
});

test('SPEC-129, 130, 150, 151 (importers): Notion UUID cleaner, Roam JSON, flavor adapter & 2-col cheat sheet', () => {
  const notion = importers.cleanNotionExportMarkdown(
    'Quantum Notes 1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d.md',
    'See [Wave](Wave%201a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d.md)'
  );
  assert.equal(notion.title, 'Quantum Notes');
  assert.ok(notion.markdown.includes('[[Wave]]'));

  const roam = importers.convertRoamPageToMarkdown({
    title: 'Daily',
    children: [{ string: '{{[[TODO]]}} Study SVD', children: [{ string: 'Review proof' }] }],
  });
  assert.ok(roam.includes('- [ ] Study SVD') && roam.includes('  - Review proof'));

  const gh = importers.adaptMarkdownFlavor('See [[SVD]]\n:::artifact ode', 'github');
  assert.ok(gh.includes('See SVD') && gh.includes('/ode'));

  const sheet = importers.buildTwoColumnCheatSheetHtml('Midterm 1', [{ heading: 'Kinematics', items: ['v = v0 + at'] }]);
  assert.ok(sheet.includes('column-count: 2') && sheet.includes('Kinematics'));
});

test('SPEC-003, 005, 013, 016, 019 (latexMacros & editorExtensionsLib): macros, footnotes, table sort/CSV, auto-pair & word diff', () => {
  const macros = latexMacros.parseLatexMacros('\\newcommand{\\R}{\\mathbb{R}}\n\\newcommand{\\pd}[2]{\\frac{\\partial #1}{\\partial #2}}');
  assert.equal(macros.length, 2);
  assert.equal(latexMacros.expandLatexMacros('x \\in \\R, \\pd{u}{t}', macros), 'x \\in \\mathbb{R}, \\frac{\\partial u}{\\partial t}');

  const fn = editorExtensionsLib.extractFootnotes('Text[^1].\n[^1]: Proof details.');
  assert.equal(fn.definitions['1'], 'Proof details.');

  const tbl = editorExtensionsLib.parseDelimitedToTable('Name,Val\nB,20\nA,10');
  const sorted = editorExtensionsLib.sortTableRows(tbl, 1, true);
  assert.equal(sorted[1][0], 'A');
  assert.equal(editorExtensionsLib.evaluateTableFormula(tbl, 1, 'SUM'), 30);

  assert.equal(editorExtensionsLib.wrapSelectionWithOperator('a+b', '/'), '\\frac{a+b}{}');
  const diff = editorExtensionsLib.computeWordDiff('a b c', 'a x c');
  assert.ok(diff.some((d) => d.type === 'remove' && d.text === 'b'));
  assert.ok(diff.some((d) => d.type === 'add' && d.text === 'x'));
});

test('SPEC-026, 031, 037, 038 (advancedMath): definite integral, line integral, inequality & Einstein tensor check', () => {
  const def = advancedMath.verifyDefiniteIntegral('x^2', 0, 3);
  assert.ok(def && Math.abs(def.numerical - 9) < 1e-4);

  // ∫_C (-y dx + x dy) around unit circle = 2π by Green's theorem
  const circ = advancedMath.computeLineIntegral2D({
    fx: (_x, y) => -y,
    fy: (x) => x,
    rx: (t) => Math.cos(t),
    ry: (t) => Math.sin(t),
    tMin: 0,
    tMax: 2 * Math.PI,
  });
  assert.ok(Math.abs(circ - 2 * Math.PI) < 1e-2);

  const ineq = advancedMath.solveQuadraticInequality(1, 0, -4, '<');
  assert.equal(ineq.interval, '(-2.000, 2.000)');

  assert.equal(advancedMath.validateEinsteinIndices('A^i B_i C^j').valid, true);
  assert.equal(advancedMath.validateEinsteinIndices('A^i B^i').valid, false);
});

test('SPEC-044, 046, 048, 054 (chemBio & hardware): SMILES, orbitals, RISC-V pipeline hazards & 2-layer MLP', () => {
  const asp = chemBioEngines.analyzeSmiles('CC(=O)Oc1ccccc1C(=O)O');
  assert.ok(asp && asp.functionalGroups.includes('Aromatic Benzene Ring') && asp.functionalGroups.includes('Carboxylic Acid (-COOH)'));

  const orb = chemBioEngines.analyzeAtomicOrbital(3, 2, 0);
  assert.ok(orb && orb.subshell === '3d' && orb.radialNodes === 0 && orb.angularNodes === 2);

  const pipe = hardwareEngines.analyzeRiscvPipeline([
    { op: 'LW', rd: 'x1', rs1: 'x2', rs2: null },
    { op: 'ADD', rd: 'x3', rs1: 'x1', rs2: 'x4' },
  ], true);
  assert.equal(pipe.stallCycles, 1);

  const mlp = hardwareEngines.trainSmallMlp2D([
    { x1: 0, x2: 0, y: 0 },
    { x1: 0, x2: 1, y: 1 },
    { x1: 1, x2: 0, y: 1 },
    { x1: 1, x2: 1, y: 1 },
  ], 300, 1.0);
  assert.equal(mlp.accuracy, 1);
});

test('SPEC-065, 067, 068, 073, 078, 079, 087 (aiStudyEngines): Socratic ladder, prereqs, audio eqs, classifier, budget, digest & lit matrix', () => {
  assert.equal(aiStudyEngines.buildSocraticHintLadder('Find velocity', 'Kinematics').length, 4);
  const missing = aiStudyEngines.detectMissingPrerequisites('We study Singular Value Decomposition', ['Eigenvalues']);
  assert.ok(missing.includes('Orthogonal Matrices'));

  const enriched = aiStudyEngines.enrichTranscriptWithEquations([{ time: '00:05', text: 'integral from 0 to pi of sin x dx' }]);
  assert.ok(enriched[0].detectedLatex?.includes('\\int'));

  assert.equal(aiStudyEngines.suggestFolderAndTags('Quantum Hamiltonian $$H\\psi=E\\psi$$').folder, 'Physics');
  assert.ok(aiStudyEngines.estimateContextBudget({ activeNote: 'abcd', ragChunks: '', selection: '', history: '' }).totalTokens === 1);
  assert.ok(aiStudyEngines.compileDailyLectureDigest([], '2026-12-09').includes('Daily Lecture Digest'));
  assert.ok(aiStudyEngines.buildLiteratureMatrixMarkdown([{ title: 'Attention', method: 'Transformer', dataset: 'WMT', metric: '28.4 BLEU' }]).includes('Transformer'));
});

test('SPEC-090, 091, 095 (graphAdvanced): community detection, nested tag tree & tamper-evident lab log chain', () => {
  const comm = graphAdvanced.detectGraphCommunities(['a', 'b', 'c', 'd'], [{ from: 'a', to: 'b' }, { from: 'c', to: 'd' }]);
  assert.equal(comm.a, comm.b);
  assert.equal(comm.c, comm.d);

  const tree = graphAdvanced.buildTagTaxonomyTree(['#physics/quantum/spin', '#physics/optics']);
  assert.equal(tree[0].name, 'physics');
  assert.equal(tree[0].children.length, 2);

  let chain = graphAdvanced.appendLabLogEntry([], 'Experiment 1: V=5.0V', '2026-12-09T00:00:00Z');
  chain = graphAdvanced.appendLabLogEntry(chain, 'Experiment 2: I=0.5A', '2026-12-09T01:00:00Z');
  assert.equal(graphAdvanced.verifyLabLogChain(chain), true);
  chain[0].content = 'Tampered';
  assert.equal(graphAdvanced.verifyLabLogChain(chain), false);
});

test('SPEC-104, 107, 110, 118, 119, 120 (studyAdvanced): mock exam, parametric STEM, Q::A sync, distractors, decay & quiz HTML', () => {
  assert.equal(studyAdvanced.scoreMockExam([{ maxPoints: 50, earnedPoints: 45 }, { maxPoints: 50, earnedPoints: 45 }]).letter, 'A');
  const prob = studyAdvanced.generateParametricProblem('ohms', 42);
  assert.equal(prob.unit, 'A');

  const sync = studyAdvanced.syncQaBlocksWithCards('- Force :: ma\n- Energy :: mc^2', [{ id: '1', front: 'Force', back: 'old' }]);
  assert.equal(sync.added.length, 1);
  assert.equal(sync.updated.length, 1);

  assert.equal(studyAdvanced.generateStemDistractors(10, 'm/s').length, 3);
  const quizHtml = studyAdvanced.buildSelfGradingQuizHtml('Quiz 1', [{ prompt: '2+2?', options: ['3', '4'], correctIndex: 1 }]);
  assert.ok(quizHtml.includes('grade()') && quizHtml.includes('Quiz 1'));
});

test('SPEC-127, 128, 132, 138, 152, 153, 156, 158 (vaultReliability & interopEngines): 3-way merge, Obsidian, doctor, daily note, lab JSON, deep link, CSV & MathML', () => {
  const m = vaultReliability.mergeThreeWayLines('a\nb', 'a\nb-local', 'a-remote\nb');
  assert.equal(m.hasConflicts, false);
  assert.equal(m.merged, 'a-remote\nb-local');

  assert.ok(vaultReliability.normalizeObsidianMarkdown('> [!note] Hi ==key==').includes('> [!NOTE] Hi **key**'));
  assert.equal(vaultReliability.runVaultDoctor([{ name: 'a.md', content: '$$x^2$$' }]).healthy, true);
  assert.equal(vaultReliability.buildDailyNoteFromTemplate('YYYY-MM-DD — {{course}}', '# {{date}}', { dateIso: '2026-12-09', course: 'CS229' }).title, '2026-12-09 — CS229');

  const dir = interopEngines.serializeLabDirective('pid', { kp: 2, ki: 1 });
  assert.equal(interopEngines.parseLabDirective(dir)?.state?.kp, 2);
  const uri = interopEngines.buildMushinDeepLink('Quantum', 'Spin');
  assert.deepEqual(interopEngines.parseMushinDeepLink(uri), { note: 'Quantum', heading: 'Spin' });
  assert.ok(interopEngines.exportDatasetToCsv(['x', 'y'], [[1, 2]]).includes('1,2'));
  assert.ok(interopEngines.latexToMathMl('\\frac{a}{b}').includes('<mfrac>'));
});

test('SPEC-177, 178, 180, 187, 199 (platformEngines): keybinding conflicts, WCAG contrast, migrations, syllabus & wrapped', () => {
  const conflicts = platformEngines.detectKeybindingConflicts([
    { id: 'a', combo: 'Mod+K', label: 'A' },
    { id: 'b', combo: 'mod+k', label: 'B' },
  ]);
  assert.equal(conflicts.length, 1);

  const contrast = platformEngines.computeWcagContrast('#ffffff', '#000000');
  assert.ok(contrast && contrast.ratio === 21 && contrast.passAAA);

  const mig = platformEngines.runStateMigrations({ schemaVersion: 1, theme: 'old' }, [
    { toVersion: 2, migrate: (s) => ({ ...s, theme: 'apple-dark' }) },
  ]);
  assert.equal(mig.schemaVersion, 2);
  assert.equal(mig.theme, 'apple-dark');

  const dl = platformEngines.extractSyllabusDeadlines('Midterm Exam — Oct 14\nHomework 3 - Nov 2');
  assert.equal(dl.length, 2);
  assert.equal(dl[0].kind, 'exam');

  const wrap = platformEngines.buildYearInResearchWrapped([{ id: '1', title: 'N', folder: 'Physics', updatedAt: 'Now', content: '$$E=mc^2$$\n:::artifact ode' }], 42);
  assert.equal(wrap.totalEquations, 1);
  assert.equal(wrap.totalLabs, 1);
  assert.equal(wrap.topDiscipline, 'Physics');
});

test('Wave 8 — Pillar 1 (SPEC-004/006/007/008/009/010/011/012/014/015/018/020): editor core suite', () => {
  const folds = editorCoreWave8.computeFoldableHeadingRanges('# A\nline\n## B\nsub\n# C\nend');
  assert.equal(folds[0].endLine, 3);
  assert.equal(editorCoreWave8.reorderMarkdownBlocks('A\n\nB\n\nC', 2, 0), 'C\n\nA\n\nB');
  const ranges = editorCoreWave8.findMultiCursorRanges('x + x = 2x', 'x');
  assert.equal(ranges.length, 3);
  assert.equal(editorCoreWave8.applyMultiCursorReplace('x + x', ranges.slice(0, 2), 'y'), 'y + y');

  const sp = editorCoreWave8.swapSplitPanes(
    editorCoreWave8.updateSplitPaneRatio({ enabled: true, primaryNoteId: 'n1', secondaryNoteId: 'n2', ratio: 0.9 }, 0.9)
  );
  assert.equal(sp.ratio, 0.75);
  assert.equal(sp.primaryNoteId, 'n2');

  const prev = editorCoreWave8.extractWikilinkPreview('Quantum', [{ id: '1', title: 'Quantum', folder: 'Physics', updatedAt: 'Now', content: '# Quantum\nWave mechanics.\n$$H\\psi=E\\psi$$' }]);
  assert.equal(prev?.equations.length, 1);
  assert.equal(editorCoreWave8.applyVimNormalCommand(['a', 'b', 'c'], 1, 'dd').yanked, 'b');

  const mat = editorCoreWave8.parseLatexMatrix('\\begin{bmatrix} 1 & 2 \\\\ 3 & 4 \\end{bmatrix}');
  assert.equal(mat?.grid[1][1], '4');
  assert.ok(editorCoreWave8.serializeLatexMatrix(mat.grid).includes('3 & 4'));
  assert.equal(editorCoreWave8.tokenizeCodeLine('def f(x): return 42')[0].kind, 'keyword');
  assert.equal(editorCoreWave8.parseMermaidFlowchart('graph LR\nA[Input] --> B[Output]').edges.length, 1);
  assert.equal(editorCoreWave8.extractAudioMarkers('See [▶ 02:15] here')[0].seconds, 135);
  assert.equal(editorCoreWave8.computeSectionBreadcrumb('Math', 'Calc', '# Calc\n## Limits\ntext', 2).crumbs.pop(), 'Limits');
  assert.equal(editorCoreWave8.computeTypewriterScrollTop(500, 800, 0.45), 140);
});

test('Wave 8 — Pillar 4 (SPEC-061/063/064/066/069/070/071/072/074/076/077/080): local AI copilot suite', () => {
  assert.equal(aiCopilotWave8.mergeOverlappingTranscript('the matrix is orthogonal', 'is orthogonal and symmetric'), 'the matrix is orthogonal and symmetric');
  assert.ok(aiCopilotWave8.cleanOcrLatexOutput('x2 ≤ ∞').includes('x^2') && aiCopilotWave8.cleanOcrLatexOutput('x2 ≤ ∞').includes('\\infty'));

  const synth = aiCopilotWave8.buildGroundedSynthesisContext([{ id: '1', title: 'SVD', folder: 'Math', updatedAt: 'Now', content: 'A = U Sigma V^T' }]);
  assert.equal(synth.citations[0].index, 1);
  assert.equal(aiCopilotWave8.verifyClaimAgainstSources('orthogonal matrix decomposition', [{ title: 'SVD', content: 'Every matrix has an orthogonal decomposition.' }]).supported, true);
  assert.ok(aiCopilotWave8.generateDualHostPodcastScript([{ id: '1', title: 'SVD', folder: 'Math', updatedAt: 'Now', content: 'Key insight' }]).length >= 3);
  assert.equal(aiCopilotWave8.generateWeakSpotDrills([{ front: 'Gauss Law', back: 'div E = rho/eps0', lapses: 5 }]).length, 1);
  assert.equal(aiCopilotWave8.applyInlineAskDiff('hello world', 'world', 'mushin').updated, 'hello mushin');

  const v1 = aiCopilotWave8.embedText128('quantum mechanics hamiltonian wavefunction');
  const v2 = aiCopilotWave8.embedText128('quantum mechanics hamiltonian');
  assert.ok(aiCopilotWave8.cosineSimilarity128(v1, v2) > 0.7);
  assert.ok(aiCopilotWave8.auditProofForGaps('By induction, assume P(k) implies P(k+1).').length >= 1);
  assert.equal(aiCopilotWave8.routeAiTaskModel({ kind: 'tag', promptChars: 80 }).tier, 'local-fast');
  assert.equal(aiCopilotWave8.summarizeAiTelemetry([{ ttftMs: 120, totalMs: 500, tokens: 50, cached: true }]).cacheHitRate, 1);
  assert.equal(aiCopilotWave8.parseVoiceCommandIntent('insert bode plot').target, 'bode');
});

test('Wave 8 — Pillar 5 (SPEC-081/082/084/085/086/089/093/094/099/100): research & graph suite', () => {
  const card = researchGraphWave8.formatPdfQuoteCard('attention.pdf', 4, 'Scaled dot-product');
  assert.deepEqual(researchGraphWave8.parsePdfDeepLink(card), { pdfName: 'attention.pdf', page: 4 });
  assert.equal(researchGraphWave8.getMasteryNodeColor(0.92), '#10b981');
  assert.equal(researchGraphWave8.filterGraphByTimestamp([{ createdAtMs: 10 }, { createdAtMs: 50 }], 25).length, 1);
  assert.equal(researchGraphWave8.extractEgoGraph('a', [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }], 1).nodeIds.length, 2);

  const bibs = researchGraphWave8.parseBibtexEntries('@article{vaswani2017,\n  title = {Attention Is All You Need},\n  author = {Vaswani},\n  year = {2017}\n}');
  assert.equal(bibs[0].key, 'vaswani2017');
  assert.equal(researchGraphWave8.computeCanvasBoundingBox([{ id: '1', x: 10, y: 20, w: 100, h: 50 }]).maxX, 110);
  assert.equal(researchGraphWave8.findBridgeNotes([{ id: '1', title: 'A', folder: 'F', updatedAt: 'Now', content: '[[B]] [[C]]' }])[0].title, 'A');
  assert.equal(researchGraphWave8.extractPaperIdentifierFromUrl('https://arxiv.org/abs/1706.03762')?.id, '1706.03762');
  assert.ok(researchGraphWave8.exportGraphToSvg([{ id: 'a', label: 'A', x: 10, y: 10 }], []).includes('<svg'));
  assert.equal(researchGraphWave8.switchWorkspaceContext([{ id: 'w1', name: 'CS229', openTabIds: [], activeNoteId: '1', folderFilter: 'CS' }], 'w1')?.name, 'CS229');
});

test('Wave 9 — Pillars 6, 7 & 8 (SPEC-103..160): study, CRDT/trigram/vault sync & publishing suite', () => {
  const masks = studyWave9.toggleOcclusionMask([{ id: 'm1', xPct: 10, yPct: 10, wPct: 20, hPct: 20, label: 'Aorta', revealed: false }], 'm1');
  assert.equal(masks[0].revealed, true);
  assert.ok(studyWave9.gradeFeynmanExplanation('Force causes acceleration because of inertia', ['force', 'acceleration']).score >= 95);
  assert.equal(studyWave9.buildCommuteAudioQueue([{ front: 'Q', back: 'A' }]).length, 2);
  assert.equal(studyWave9.summarizeStudyMinutesByCourse([{ noteId: '1', course: 'PHYS', durationMin: 25, completedAt: 1 }]).PHYS, 25);
  assert.equal(studyWave9.scoreRapidFireDrill([{ correct: true, responseMs: 1200 }, { correct: true, responseMs: 900 }]).maxStreak, 2);
  assert.equal(studyWave9.buildAnkiDeckManifest('Deck', [{ front: 'F=ma', back: 'Newton 2' }]).cardCount, 1);

  const crdt = vaultSyncWave9.mergeCrdtNoteSets(
    [{ id: '1', content: 'old', lamportTs: 1, deviceId: 'mac' }],
    [{ id: '1', content: 'new', lamportTs: 2, deviceId: 'ipad' }]
  );
  assert.equal(crdt[0].content, 'new');
  assert.equal(vaultSyncWave9.parseGitPorcelainStatus('M  a.md\n?? b.md').untracked[0], 'b.md');
  const tri = new vaultSyncWave9.TrigramIndex();
  tri.addDocument('n1', 'Singular Value Decomposition \\Sigma');
  assert.deepEqual(tri.search('\\sigma'), ['n1']);
  assert.deepEqual(vaultSyncWave9.findOrphanedAssets(['a.png', 'b.png'], ['![img](a.png)']), ['b.png']);
  assert.equal(vaultSyncWave9.shouldLockVault(0, 5, 6 * 60_000), true);
  assert.equal(vaultSyncWave9.partitionExpiredTrash([{ deletedAtMs: 1000 }], 30, 40 * 86_400_000).expired.length, 1);
  assert.equal(vaultSyncWave9.upsertVaultProfile([], { id: 'v1', name: 'Lab', rootPath: '/lab', lastOpenedAt: 1 }).length, 1);
  assert.equal(vaultSyncWave9.classifySyncFile('big.wav', 50 * 1024 * 1024), 'local-only');
  assert.deepEqual(vaultSyncWave9.diffChangedNoteIds({ a: '1', b: '2' }, { a: '1', b: '3' }).changed, ['b']);
  assert.equal(vaultSyncWave9.summarizeVaultStorage([{ ext: '.md', bytes: 100 }, { ext: '.wav', bytes: 500 }]).totalBytes, 600);
  assert.equal(vaultSyncWave9.isFolderReadOnly('Fall2025/Phys', ['Fall2025']), true);
  assert.equal(vaultSyncWave9.computeArchiveChecksum('abc').length, 8);
  assert.equal(vaultSyncWave9.parseMushinCliArgs(['search', 'SVD']).command, 'search');

  assert.equal(publishWave9.buildStaticSiteManifest([{ id: '1', title: 'Intro', folder: 'F', updatedAt: 'Now', content: 'Hi' }]).pages[0].slug, 'intro');
  assert.ok(publishWave9.wrapSvgForHighDpiExport('<circle/>', 3840, 2160).includes('3840'));
  assert.equal(publishWave9.isSupportedLabKind('ode'), true);
  assert.ok(publishWave9.compileBookMarkdown('Thesis', [{ id: '1', title: 'Ch1', folder: 'F', updatedAt: 'Now', content: 'Body' }]).includes('Table of Contents'));
  assert.ok(publishWave9.buildOmmlEquationXml('E=mc^2').includes('m:oMathPara'));
  assert.equal(publishWave9.mapNoteToOverleafPath('Linear Algebra', 'SVD Proof'), 'sections/linear_algebra/svd_proof.tex');
  assert.ok(publishWave9.renderPrintPageBreaks('/pagebreak').includes('mushin-pagebreak'));
  assert.ok(publishWave9.buildSyncedAudioPlayerHtml('Lec 1', [{ time: '00:10', text: 'Hello' }]).includes('00:10'));
  assert.equal(publishWave9.buildDocsSidebarConfig([{ id: '1', title: 'API Guide', folder: 'Docs', updatedAt: 'Now', content: '' }])[0].link, '/docs/api-guide');
  assert.equal(publishWave9.planBatchCourseExport('PHYS301').length, 4);
  assert.ok(publishWave9.buildLocalHandoffUrl('192.168.1.5', 4040, 'tok').includes('token=tok'));
});

test('Wave 10 — Pillars 9 & 10 (SPEC-161..200): security SDK, fuzzing, Apple HIG & growth suite (200/200!)', () => {
  assert.equal(securitySdkWave10.validatePluginManifest({ id: 'p1', version: '1.0.0', capabilities: ['read:notes'] }).valid, true);
  assert.equal(securitySdkWave10.validatePluginManifest({ id: 'p2', version: '1.0.0', capabilities: ['fs:raw'] }).valid, false);
  assert.equal(securitySdkWave10.validateCustomLabBundle({ command: '/orbit', title: 'Orbit', entry: 'lab.js' }), true);
  assert.equal(securitySdkWave10.computeVisibleBlockRange([100, 100, 100, 100, 100], 250, 150, 0).startIdx, 2);
  assert.equal(securitySdkWave10.isNewerSemver('0.1.0', '0.2.0'), true);
  assert.equal(securitySdkWave10.auditPythonCellCode('import numpy as np\nx = np.sin(1)').safe, true);
  assert.equal(securitySdkWave10.auditPythonCellCode('import os\nos.system("rm")').safe, false);
  assert.equal(securitySdkWave10.E2E_SMOKE_SCENARIOS.length, 5);
  assert.equal(securitySdkWave10.evaluatePerfBudget({ bootMs: 500, parseP95Ms: 1, bundleGzipKb: 100 }, { bootMs: 520, parseP95Ms: 1, bundleGzipKb: 105 }).passed, true);

  const ring = new securitySdkWave10.PcmRingBuffer(8);
  ring.push(new Float32Array([1, 2, 3, 4, 5]));
  assert.equal(ring.readLatest(3)[2], 5);
  assert.equal(securitySdkWave10.runParserFuzzSuite((s) => mathParser.detectMathAtCursor(s, s.length)).crashes, 0);
  assert.equal(securitySdkWave10.authorizeMcpRequest('Bearer secret123', 'secret123'), true);
  assert.equal(securitySdkWave10.expandSlashMacro('/pf', [{ command: '/pf', template: '**Proof.**' }]), '**Proof.**');
  assert.equal(securitySdkWave10.buildResourceDiagnostics({ openNotes: 5, cachedGraphs: 1, activeAudioContexts: 1 }).healthy, true);
  assert.equal(securitySdkWave10.buildReleaseArtifactsManifest('0.2.0').targets.length, 4);
  assert.equal(securitySdkWave10.verifyModelChecksum('ABCD', 'abcd'), true);
  assert.ok(!securitySdkWave10.redactCrashLogPii('Error at /Users/andrew/secret sk-1234567890abcdef a@b.com').includes('andrew'));
  assert.equal(securitySdkWave10.transitionJobStatus({ id: 'j1', label: 'Whisper', status: 'failed', retries: 0 }, 'running').retries, 1);

  const spot = appleGrowthWave10.extractSpotlightMetadata({ id: '1', title: 'QM', folder: 'Physics', updatedAt: 'Now', content: 'Intro\n$$H\\psi=E\\psi$$' });
  assert.equal(spot.equationCount, 1);
  assert.ok(appleGrowthWave10.formatQuickCaptureEntry('Idea', '2026-12-09T14:22:00Z').includes('14:22'));
  const simp = appleGrowthWave10.simplifySketchStroke([{ x: 0, y: 0 }, { x: 5, y: 0.1 }, { x: 10, y: 0 }], 1.0);
  assert.equal(simp.length, 2);
  assert.ok(appleGrowthWave10.sketchPointsToSvgPath(simp).startsWith('M0.0,0.0'));
  assert.ok(appleGrowthWave10.latexToAccessibleSpeech('\\frac{a}{b}').includes('divided by'));
  assert.ok(appleGrowthWave10.createStudyRoomCode(42).startsWith('MSH-'));
  assert.equal(appleGrowthWave10.packReadOnlySharePayload({ id: '1', title: 'T', folder: 'F', updatedAt: 'Now', content: 'C' }).readOnly, true);
  assert.ok(appleGrowthWave10.buildOnboardingPlaygroundNote().includes('60-Second'));
  assert.equal(appleGrowthWave10.harmonizeAccentForeground('#ffffff'), '#000000');
  assert.equal(appleGrowthWave10.isVaultVersionCompatible(2), true);
  assert.ok(appleGrowthWave10.formatRaycastSearchItems([{ id: '1', title: 'SVD', folder: 'Math', updatedAt: 'Now', content: '' }])[0].deeplink.includes('mushin://open'));
  assert.equal(appleGrowthWave10.COURSE_PACK_CATALOG.length, 4);
  assert.equal(appleGrowthWave10.alignDualLanguageParagraphs('A\n\nB', 'X\n\nY').length, 2);
  assert.equal(appleGrowthWave10.HAPTIC_PATTERNS.snap.durationMs, 8);
  assert.ok(appleGrowthWave10.applyBionicReading('Quantum $x^2$').includes('**Quan**tum $x^2$'));
  assert.ok(appleGrowthWave10.packClassroomCourse('PHYS 101', []).includes('mushin-course/v1'));
  assert.ok(appleGrowthWave10.clipHtmlToMarkdown('<h1>Title</h1><p><strong>Bold</strong></p>').includes('# Title'));
  assert.equal(appleGrowthWave10.clampPipWindowBounds({ x: -100, y: 0, width: 200, height: 100 }, { width: 1440, height: 900 }).width, 320);
  assert.equal(appleGrowthWave10.validateSyncRelayConfig({ url: 'http://bad', requireTls: true, maxPayloadMb: 50 }).valid, false);
});
