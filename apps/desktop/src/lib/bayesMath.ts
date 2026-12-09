/**
 * SPEC-057 · Pure, zero-eval Bayesian Updating & Confusion Matrix Engine.
 * Computes posterior P(D|+), NPV P(~D|-), LR+/LR-, F1, and population confusion matrix.
 */

export interface BayesAnalysis {
  prior: number;
  sensitivity: number;
  specificity: number;
  posteriorPositive: number; // P(D | +)
  posteriorNegative: number; // P(D | -)
  npv: number; // P(~D | -)
  lrPositive: number;
  lrNegative: number;
  f1Score: number;
  per10k: { tp: number; fp: number; fn: number; tn: number };
}

export function computeBayesAnalysis(params: {
  prior: number; // 0..1
  sensitivity: number; // TPR 0..1
  specificity: number; // TNR 0..1
}): BayesAnalysis {
  const p = Math.max(0.0001, Math.min(0.9999, params.prior));
  const sens = Math.max(0.0001, Math.min(0.9999, params.sensitivity));
  const spec = Math.max(0.0001, Math.min(0.9999, params.specificity));
  const fpr = 1 - spec;
  const fnr = 1 - sens;

  const pPos = sens * p + fpr * (1 - p);
  const pNeg = fnr * p + spec * (1 - p);

  const posteriorPositive = (sens * p) / pPos;
  const posteriorNegative = (fnr * p) / pNeg;
  const npv = 1 - posteriorNegative;

  const lrPositive = sens / fpr;
  const lrNegative = fnr / spec;

  const precision = posteriorPositive;
  const recall = sens;
  const f1Score = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

  const N = 10000;
  const tp = Math.round(N * p * sens);
  const fn = Math.round(N * p * fnr);
  const tn = Math.round(N * (1 - p) * spec);
  const fp = Math.max(0, N - tp - fn - tn);

  return {
    prior: p,
    sensitivity: sens,
    specificity: spec,
    posteriorPositive,
    posteriorNegative,
    npv,
    lrPositive,
    lrNegative,
    f1Score,
    per10k: { tp, fp, fn, tn },
  };
}
