import { compileMathFn } from './mathEval';
import { convertUnitByName, formatConvertedValue } from './unitConverter';
import { computeMolarMass, searchElements, formatIsotopeLatex } from './periodicTable';
import { searchStemConstants } from './stemConstants';
import {
  getTaylorExpansion,
  solveAlgebraicEquation,
  symbolicDifferentiate,
  symbolicIntegrate,
} from './symbolicMath';
import { checkDimensionalConsistency } from './dimensionalAnalysis';
import { computeDescriptiveStats, parseNumericDataset } from './statsMath';
import { generateTruthTable } from './truthTableMath';
import { analyzeDnaSequence } from './bioMath';
import {
  balanceChemicalEquation,
  eulerTotient,
  isPrimeNumber,
  modInverse,
  propagateSingleVarError,
  solveMasterTheorem,
} from './stemSolvers';
import { binomialPmf, normalCdf, normalInvCdf, poissonPmf } from './probDistMath';
import { verifyAlgebraicDerivation } from './algebraChecker';
import {
  adviseSeriesConvergence,
  computeGradient2D,
  computeLaplaceTransform,
  evaluateLimit,
} from './multivarCalc';
import { latexToPythonNumpy, spokenMathToLatex } from './voiceToLatex';
import { computeLorentzTransform, computeMohrsCircle } from './engLabsMath';

export interface QuickCalcResult {
  kind: 'math' | 'unit' | 'base' | 'element' | 'molar' | 'constant' | 'symbolic';
  label: string;
  value: string;
  insertText: string;
  detail?: string;
}

export function evaluateQuickQuery(raw: string): QuickCalcResult | null {
  const q = raw.trim();
  if (!q) return null;

  // 0a. Symbolic differentiation: "diff 3x^3 - 2x^2 + 5x" or "d/dx sin(3x)"
  const diffMatch = q.match(/^(?:diff|deriv|d\/dx)\s+(.+)$/i);
  if (diffMatch) {
    const res = symbolicDifferentiate(diffMatch[1]);
    if (res) {
      return {
        kind: 'symbolic',
        label: `d/dx (${res.input})`,
        value: res.derivative,
        insertText: `$$${res.latex}$$`,
        detail: res.steps[0]?.replace(/\$/g, ''),
      };
    }
  }

  // 0b. Step-by-step algebraic equation solver: "solve 2x^2 - 5x + 2 = 0"
  const solveMatch = q.match(/^solve\s+(.+)$/i);
  if (solveMatch) {
    const res = solveAlgebraicEquation(solveMatch[1]);
    if (res) {
      return {
        kind: 'symbolic',
        label: `Solve ${res.input}`,
        value: res.summary,
        insertText: `$$${res.latex}$$\n\n${res.steps.map((s) => `- ${s}`).join('\n')}`,
        detail: `${res.kind} · ${res.steps.length} steps`,
      };
    }
  }

  // 0c. Symbolic indefinite integration: "int 3x^2 - 2x + 5" or "integrate sin(2x)"
  const intMatch = q.match(/^(?:int|integrate)\s+(.+)$/i);
  if (intMatch) {
    const res = symbolicIntegrate(intMatch[1]);
    if (res) {
      return {
        kind: 'symbolic',
        label: `∫ (${res.input}) dx`,
        value: res.integral,
        insertText: `$$${res.latex}$$`,
        detail: res.steps[0]?.replace(/\$/g, ''),
      };
    }
  }

  // 0d. Taylor / Maclaurin series expansion: "taylor sin(x)"
  const taylorMatch = q.match(/^taylor\s+(.+)$/i);
  if (taylorMatch) {
    const res = getTaylorExpansion(taylorMatch[1]);
    if (res) {
      return {
        kind: 'symbolic',
        label: `Taylor(${res.fn})`,
        value: res.expansion,
        insertText: `$$${res.latex}$$`,
        detail: `Maclaurin series (order ${res.order})`,
      };
    }
  }

  // 0e. Physics dimensional analysis check: "dim E = m * c^2"
  const dimMatch = q.match(/^dim\s+(.+)$/i);
  if (dimMatch) {
    const res = checkDimensionalConsistency(dimMatch[1]);
    if (!res.error) {
      return {
        kind: 'symbolic',
        label: `Dim Check: ${res.lhs} = ${res.rhs}`,
        value: res.consistent ? `✓ Consistent ${res.lhsDim}` : `✗ ${res.lhsDim} ≠ ${res.rhsDim}`,
        insertText: `\`${res.lhs}\` ${res.lhsDim} ${res.consistent ? '=' : '≠'} \`${res.rhs}\` ${res.rhsDim}`,
        detail: res.consistent ? 'Dimensionally valid SI equation' : 'Dimensional mismatch detected',
      };
    }
  }

  // 0f. Instant lab statistics: "stats 10, 12, 14, 16, 18"
  const statsMatch = q.match(/^stats?\s+(.+)$/i);
  if (statsMatch) {
    const vals = parseNumericDataset(statsMatch[1]);
    const stats = computeDescriptiveStats(vals);
    if (stats) {
      const ciLo = stats.mean - stats.ci95Half;
      const ciHi = stats.mean + stats.ci95Half;
      return {
        kind: 'symbolic',
        label: `Stats (n=${stats.count})`,
        value: `μ=${stats.mean.toFixed(3)} · s=${stats.stdSample.toFixed(3)} · med=${stats.median.toFixed(3)}`,
        insertText: `**Stats ($n=${stats.count}$):** $\\bar{x} = ${stats.mean.toFixed(3)}$, $s = ${stats.stdSample.toFixed(3)}$, median $= ${stats.median.toFixed(3)}$, 95% CI $[${ciLo.toFixed(3)},\\,${ciHi.toFixed(3)}]$`,
        detail: `95% CI [${ciLo.toFixed(2)}, ${ciHi.toFixed(2)}] · IQR ${stats.iqr.toFixed(2)}`,
      };
    }
  }

  // 0g. Instant Boolean truth table classifier: "truth (A -> B) <-> (!A || B)"
  const truthMatch = q.match(/^truth\s+(.+)$/i);
  if (truthMatch) {
    const table = generateTruthTable(truthMatch[1]);
    if (!table.error && table.rows.length > 0) {
      const trueCount = table.rows.filter((r) => r.output).length;
      return {
        kind: 'symbolic',
        label: `Logic: ${table.expression}`,
        value: `${table.classification} (${trueCount}/${table.rows.length} True)`,
        insertText: `**${table.classification}** for \`${table.expression}\` (${trueCount}/${table.rows.length} rows true). DNF: \`${table.dnf}\``,
        detail: `DNF: ${table.dnf}`,
      };
    }
  }

  // 0h. Instant DNA -> mRNA -> Protein translator: "dna ATGGCCATTGTA"
  const dnaMatch = q.match(/^(?:dna|codon|mrna)\s+([ATCGU\s]{3,})$/i);
  if (dnaMatch) {
    const bio = analyzeDnaSequence(dnaMatch[1]);
    if (bio) {
      return {
        kind: 'symbolic',
        label: `DNA (${bio.lengthBp} bp · GC ${bio.gcPercent.toFixed(1)}% · Tm ${bio.meltingTempC.toFixed(1)}°C)`,
        value: bio.protein3,
        insertText: `**DNA:** \`${bio.dna}\` → **mRNA:** \`${bio.mrna}\` → **Protein:** \`${bio.protein3}\` (GC ${bio.gcPercent.toFixed(1)}%, $T_m = ${bio.meltingTempC.toFixed(1)}^\\circ\\text{C}$)`,
        detail: `RevComp: ${bio.reverseComplement}`,
      };
    }
  }

  // 0i. SPEC-034: Chemical equation balancer ("balance Fe + O2 -> Fe2O3")
  const balMatch = q.match(/^balance\s+(.+)$/i);
  if (balMatch) {
    const res = balanceChemicalEquation(balMatch[1]);
    if (res) {
      return {
        kind: 'symbolic',
        label: 'Balanced Chemical Equation',
        value: res.balanced,
        insertText: `$$${res.latex}$$`,
        detail: `Coefficients: [${res.coefficients.join(', ')}]`,
      };
    }
  }

  // 0j. SPEC-036: Master Theorem solver ("master 2, 2, 1")
  const masterMatch = q.match(/^master\s+([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)$/i);
  if (masterMatch) {
    const res = solveMasterTheorem(Number(masterMatch[1]), Number(masterMatch[2]), Number(masterMatch[3]));
    if (res) {
      return {
        kind: 'symbolic',
        label: `Master Theorem (Case ${res.masterCase})`,
        value: res.complexity,
        insertText: `$$${res.latex}$$`,
        detail: res.explanation,
      };
    }
  }

  // 0k. SPEC-040: Inline algebraic derivation verifier ("check (x+1)^2 = x^2 + 2*x + 1")
  const checkMatch = q.match(/^check\s+(.+)$/i);
  if (checkMatch) {
    const res = verifyAlgebraicDerivation(checkMatch[1]);
    if (res) {
      return {
        kind: 'symbolic',
        label: 'Algebraic Derivation Check',
        value: res.summary,
        insertText: `> ${res.summary}`,
        detail: `${res.steps.length} step(s) probed across 8 domain points`,
      };
    }
  }

  // 0l. SPEC-033: Lab error propagation ("errprop x^2, 3, 0.1")
  const errMatch = q.match(/^errprop\s+([^,]+),\s*([-+\d.]+),\s*([\d.]+)$/i);
  if (errMatch) {
    const res = propagateSingleVarError(errMatch[1].trim(), Number(errMatch[2]), Number(errMatch[3]));
    if (res) {
      return {
        kind: 'symbolic',
        label: `Error Propagation f(x) = ${errMatch[1].trim()}`,
        value: res.formatted,
        insertText: `$${res.value.toPrecision(5)} \\pm ${res.uncertainty.toPrecision(3)}$ (${res.relativePct.toFixed(2)}\\%)`,
        detail: `Evaluated at x = ${errMatch[2]} ± ${errMatch[3]}`,
      };
    }
  }

  // 0m. SPEC-039: Probability distributions ("normcdf 1.96", "zscore 0.975", "binom 3,10,0.5", "poisson 2,3.5")
  const normMatch = q.match(/^normcdf\s+([-+\d.]+)(?:[,\s]+([-+\d.]+)[,\s]+([\d.]+))?$/i);
  if (normMatch) {
    const x = Number(normMatch[1]);
    const mu = normMatch[2] ? Number(normMatch[2]) : 0;
    const sd = normMatch[3] ? Number(normMatch[3]) : 1;
    const p = normalCdf(x, mu, sd);
    return {
      kind: 'symbolic',
      label: `Normal CDF Φ(${x})`,
      value: `P(X ≤ ${x}) = ${p.toFixed(6)}`,
      insertText: `$P(X \\le ${x}) = ${p.toFixed(6)}$`,
      detail: `Upper tail: ${(1 - p).toFixed(6)}`,
    };
  }
  const zMatch = q.match(/^(?:zscore|norminv)\s+([\d.]+)$/i);
  if (zMatch) {
    const p = Number(zMatch[1]);
    if (p > 0 && p < 1) {
      const z = normalInvCdf(p);
      return {
        kind: 'symbolic',
        label: `Standard Normal Quantile (p=${p})`,
        value: `z = ${z.toFixed(5)}`,
        insertText: `$z_{${p}} = ${z.toFixed(5)}$`,
      };
    }
  }
  const binomMatch = q.match(/^binom\s+(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)$/i);
  if (binomMatch) {
    const k = Number(binomMatch[1]);
    const n = Number(binomMatch[2]);
    const p = Number(binomMatch[3]);
    const pmf = binomialPmf(k, n, p);
    return {
      kind: 'symbolic',
      label: `Binomial PMF (n=${n}, p=${p})`,
      value: `P(X = ${k}) = ${pmf.toFixed(6)}`,
      insertText: `$P(X = ${k}) = ${pmf.toFixed(6)}$`,
    };
  }
  const poisMatch = q.match(/^poisson\s+(\d+)\s*,\s*([\d.]+)$/i);
  if (poisMatch) {
    const k = Number(poisMatch[1]);
    const lam = Number(poisMatch[2]);
    const pmf = poissonPmf(k, lam);
    return {
      kind: 'symbolic',
      label: `Poisson PMF (λ=${lam})`,
      value: `P(X = ${k}) = ${pmf.toFixed(6)}`,
      insertText: `$P(X = ${k}) = ${pmf.toFixed(6)}$`,
    };
  }

  // 0n. SPEC-029: Number theory ("modinv 3, 11", "phi 36", "prime 997")
  const modInvMatch = q.match(/^modinv\s+([-+]?\d+)\s*,\s*(\d+)$/i);
  if (modInvMatch) {
    const inv = modInverse(Number(modInvMatch[1]), Number(modInvMatch[2]));
    return {
      kind: 'symbolic',
      label: `Modular Inverse ${modInvMatch[1]}⁻¹ mod ${modInvMatch[2]}`,
      value: inv !== null ? String(inv) : 'No inverse (gcd ≠ 1)',
      insertText: inv !== null ? `$${modInvMatch[1]}^{-1} \\equiv ${inv} \\pmod{${modInvMatch[2]}}$` : 'No modular inverse',
    };
  }
  const phiMatch = q.match(/^phi\s+(\d+)$/i);
  if (phiMatch) {
    const n = Number(phiMatch[1]);
    const v = eulerTotient(n);
    return {
      kind: 'symbolic',
      label: `Euler Totient φ(${n})`,
      value: String(v),
      insertText: `$\\varphi(${n}) = ${v}$`,
    };
  }
  const primeMatch = q.match(/^prime\s+(\d+)$/i);
  if (primeMatch) {
    const n = Number(primeMatch[1]);
    const ok = isPrimeNumber(n);
    return {
      kind: 'symbolic',
      label: `Primality Test (${n})`,
      value: ok ? `${n} is Prime` : `${n} is Composite`,
      insertText: ok ? `${n} is prime` : `${n} is composite`,
    };
  }

  // 0o. SPEC-021/022/024/028/062/075/041/052: grad, lim, laplace, series, say, py, mohr, lorentz
  const gradMatch = q.match(/^grad\s+(.+)$/i);
  if (gradMatch) {
    const res = computeGradient2D(gradMatch[1]);
    if (res) {
      return {
        kind: 'symbolic',
        label: `Gradient ∇(${gradMatch[1].trim()})`,
        value: `⟨${res.dfdx}, ${res.dfdy}⟩`,
        insertText: `$$${res.latex}$$`,
      };
    }
  }
  const limMatch = q.match(/^lim\s+([^,]+),\s*([-+\d.]+)$/i);
  if (limMatch) {
    const res = evaluateLimit(limMatch[1].trim(), Number(limMatch[2]));
    if (res) {
      return {
        kind: 'symbolic',
        label: `Limit as x → ${limMatch[2]}`,
        value: res.summary,
        insertText: `$\\lim_{x \\to ${limMatch[2]}} (${limMatch[1].trim()}) = ${res.exists ? res.limit!.toFixed(5) : '\\text{DNE}'}$`,
      };
    }
  }
  const lapMatch = q.match(/^(i?laplace)\s+(.+)$/i);
  if (lapMatch) {
    const inv = lapMatch[1].toLowerCase().startsWith('i');
    const res = computeLaplaceTransform(lapMatch[2], inv);
    if (res) {
      return {
        kind: 'symbolic',
        label: `${inv ? 'Inverse ' : ''}Laplace(${res.input})`,
        value: res.plain,
        insertText: `$$${res.resultLatex}$$`,
        detail: `ROC: ${res.roc}`,
      };
    }
  }
  const serMatch = q.match(/^series\s+(.+)$/i);
  if (serMatch) {
    const res = adviseSeriesConvergence(serMatch[1]);
    if (res) {
      return {
        kind: 'symbolic',
        label: `Series Convergence (${res.testUsed})`,
        value: res.verdict,
        insertText: `**${res.verdict}** (${res.testUsed}): ${res.justification}`,
        detail: res.justification,
      };
    }
  }
  const sayMatch = q.match(/^say\s+(.+)$/i);
  if (sayMatch) {
    const tex = spokenMathToLatex(sayMatch[1]);
    if (tex) {
      return {
        kind: 'symbolic',
        label: 'Voice-to-LaTeX',
        value: tex,
        insertText: `$$${tex}$$`,
      };
    }
  }
  const pyMatch = q.match(/^py\s+(.+)$/i);
  if (pyMatch) {
    const code = latexToPythonNumpy(pyMatch[1]);
    return {
      kind: 'symbolic',
      label: 'LaTeX → NumPy Python',
      value: code.split('\n').pop() || code,
      insertText: `\`\`\`python\n${code}\n\`\`\``,
    };
  }
  const mohrMatch = q.match(/^mohr\s+([-+\d.]+)\s*,\s*([-+\d.]+)\s*,\s*([-+\d.]+)$/i);
  if (mohrMatch) {
    const m = computeMohrsCircle(Number(mohrMatch[1]), Number(mohrMatch[2]), Number(mohrMatch[3]));
    return {
      kind: 'symbolic',
      label: "Mohr's Circle Principal Stresses",
      value: `σ₁=${m.sigma1.toFixed(2)} · σ₂=${m.sigma2.toFixed(2)} · τ_max=${m.maxShear.toFixed(2)}`,
      insertText: `$\\sigma_1 = ${m.sigma1.toFixed(2)},\\; \\sigma_2 = ${m.sigma2.toFixed(2)},\\; \\tau_{\\max} = ${m.maxShear.toFixed(2)},\\; \\sigma_{\\text{vM}} = ${m.vonMises.toFixed(2)}$`,
      detail: `θ_p = ${m.principalAngleDeg.toFixed(1)}° · von Mises = ${m.vonMises.toFixed(2)}`,
    };
  }
  const lorMatch = q.match(/^lorentz\s+([-+\d.]+)$/i);
  if (lorMatch) {
    const l = computeLorentzTransform(Number(lorMatch[1]), 1, 0);
    return {
      kind: 'symbolic',
      label: `Lorentz Factor (β = ${l.beta}c)`,
      value: `γ = ${l.gamma.toFixed(5)} · Doppler = ${l.dopplerFactor.toFixed(4)}`,
      insertText: `$\\gamma = ${l.gamma.toFixed(5)}$ at $\\beta = ${l.beta}$`,
    };
  }

  // 1. Element lookup: "elem Au" or "el 79"
  const elemMatch = q.match(/^(?:elem|element|el)\s+(.+)$/i);
  if (elemMatch) {
    const matches = searchElements(elemMatch[1]);
    if (matches.length > 0) {
      const el = matches[0];
      return {
        kind: 'element',
        label: `${el.name} (${el.symbol}, Z=${el.z})`,
        value: `${el.mass} u · ${el.config}`,
        insertText: `$${formatIsotopeLatex(el)}$`,
        detail: el.electronegativity ? `EN ${el.electronegativity} · ${el.category}` : el.category,
      };
    }
  }

  // 2. Molar mass: "molar H2SO4" or "mw C6H12O6"
  const molarMatch = q.match(/^(?:molar|mw|mass)\s+([A-Za-z0-9()]+)$/i);
  if (molarMatch) {
    const res = computeMolarMass(molarMatch[1]);
    if (res) {
      return {
        kind: 'molar',
        label: `Molar mass of ${res.formula}`,
        value: `${res.totalMass.toFixed(3)} g/mol`,
        insertText: `$M(\\mathrm{${res.formula}}) = ${res.totalMass.toFixed(3)}\\,\\mathrm{g/mol}$`,
        detail: res.parts.map((p) => `${p.symbol}×${p.count}`).join(' + '),
      };
    }
  }

  // 3. Constant lookup: "const c" or "const planck"
  const constMatch = q.match(/^(?:const|constant)\s+(.+)$/i);
  if (constMatch) {
    const matches = searchStemConstants(constMatch[1]);
    if (matches.length > 0) {
      const c = matches[0];
      return {
        kind: 'constant',
        label: `${c.name} (${c.symbol})`,
        value: `${c.value} ${c.unit}`,
        insertText: `$${c.latex}$`,
      };
    }
  }

  // 4. Base conversions: "bin(42)", "hex(255)", "oct(64)", "0xff"
  const baseFn = q.match(/^=?\s*(bin|hex|oct)\s*\(\s*(\d+)\s*\)$/i);
  if (baseFn) {
    const mode = baseFn[1].toLowerCase();
    const num = parseInt(baseFn[2], 10);
    if (Number.isSafeInteger(num)) {
      const formatted =
        mode === 'bin'
          ? `0b${num.toString(2)}`
          : mode === 'hex'
            ? `0x${num.toString(16).toUpperCase()}`
            : `0o${num.toString(8)}`;
      return {
        kind: 'base',
        label: `${mode.toUpperCase()}(${num})`,
        value: formatted,
        insertText: `\`${formatted}\``,
      };
    }
  }
  const hexLiteral = q.match(/^=?\s*0x([0-9a-f]+)$/i);
  if (hexLiteral) {
    const dec = parseInt(hexLiteral[1], 16);
    if (Number.isSafeInteger(dec)) {
      return {
        kind: 'base',
        label: `Hex 0x${hexLiteral[1].toUpperCase()}`,
        value: `${dec} (0b${dec.toString(2)})`,
        insertText: String(dec),
      };
    }
  }

  // 5. Unit conversion: "= 100 km to mi" or "300 K to C"
  const unitMatch = q.match(/^=?\s*([-+]?\d*\.?\d+(?:e[-+]?\d+)?)\s*([a-zA-Z°/]+)\s+(?:to|in)\s+([a-zA-Z°/]+)$/i);
  if (unitMatch) {
    const val = parseFloat(unitMatch[1]);
    const from = unitMatch[2].replace('°', '');
    const to = unitMatch[3].replace('°', '');
    const conv = convertUnitByName(val, from, to);
    if (conv) {
      const out = formatConvertedValue(conv.value);
      return {
        kind: 'unit',
        label: `${val} ${from} → ${to}`,
        value: `${out} ${to}`,
        insertText: `${out} ${to}`,
        detail: conv.category,
      };
    }
  }

  // 6. Direct math expression: starts with "=" or contains math operators/functions
  const looksLikeMath =
    q.startsWith('=') ||
    (/^[0-9\s+\-*/^().,a-zA-Z]+$/.test(q) && /[+\-*/^()]/.test(q) && /\d/.test(q));
  if (looksLikeMath) {
    const expr = q.startsWith('=') ? q.slice(1).trim() : q;
    if (!expr) return null;
    try {
      const compiled = compileMathFn(expr);
      if (!compiled.fn) return null;
      const res = compiled.fn(0);
      if (Number.isFinite(res)) {
        const formatted = formatConvertedValue(res);
        return {
          kind: 'math',
          label: `${expr}`,
          value: `= ${formatted}`,
          insertText: formatted,
        };
      }
    } catch {
      return null;
    }
  }

  return null;
}
