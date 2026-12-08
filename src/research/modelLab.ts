import type { Candle } from '../analysis';

/**
 * Research-only market-context lab.
 * Outputs descriptive volatility-context classes (quiet / typical / elevated).
 * It does not produce future-price forecasts, entries, exits, buy/sell labels,
 * position sizes, or trading recommendations.
 */
export type ContextClass = 0 | 1 | 2;
export type FeatureRow = { time: number; values: number[]; label: ContextClass };
export type ModelScore = { id: string; family: 'simple' | 'composite' | 'neural'; accuracy: number; balancedAccuracy: number; macroF1: number; evaluated: number };
export type ClassMetric = { className: 'quiet' | 'typical' | 'elevated'; precision: number; recall: number; f1: number; support: number };
export type RollingFold = { fold: number; trainObservations: number; testObservations: number; majorityBaselineAccuracy: number; majorityBaselineBalancedAccuracy: number };
export type ResearchLabReport = {
  modelCounts: { simple: number; composite: number; neural: number; total: number };
  featureCount: number;
  observations: number;
  trainObservations: number;
  testObservations: number;
  labelCounts: { quiet: number; typical: number; elevated: number };
  scores: ModelScore[];
  majorityBaseline: { accuracy: number; balancedAccuracy: number } | null;
  classMetrics: ClassMetric[];
  rollingBaselineFolds: RollingFold[];
  caveat: string;
};

const WINDOWS = [3, 5, 8, 13, 21, 34, 55, 70, 85, 100];
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const mean = (xs: number[]) => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
const std = (xs: number[]) => {
  const m = mean(xs);
  return Math.sqrt(mean(xs.map(x => (x - m) ** 2)));
};

/** Ten transparent measures across ten trailing windows = 100 inputs per candle. */
export function buildResearchRows(candles: Candle[]): FeatureRow[] {
  const clean = candles.filter(c =>
    Number.isFinite(c.time) && Number.isFinite(c.open) && Number.isFinite(c.high) &&
    Number.isFinite(c.low) && Number.isFinite(c.close) && Number.isFinite(c.volume) &&
    c.time > 0 && c.open > 0 && c.close > 0 && c.volume >= 0 &&
    c.high >= Math.max(c.open, c.close, c.low) &&
    c.low <= Math.min(c.open, c.close, c.high)
  ).sort((a, b) => a.time - b.time)
    .filter((c, i, all) => i === 0 || c.time > all[i - 1].time);
  const rows: FeatureRow[] = [];
  for (let i = 120; i < clean.length; i++) {
    const values: number[] = [];
    for (const w of WINDOWS) {
      const slice = clean.slice(i - w + 1, i + 1);
      const returns = slice.slice(1).map((c, j) => (c.close / slice[j].close) - 1);
      const ranges = slice.map(c => (c.high - c.low) / c.close);
      const bodies = slice.map(c => Math.abs(c.close - c.open) / c.close);
      const upper = slice.map(c => (c.high - Math.max(c.open, c.close)) / c.close);
      const lower = slice.map(c => (Math.min(c.open, c.close) - c.low) / c.close);
      const vols = slice.map(c => c.volume);
      const first = slice[0].close;
      const last = slice[slice.length - 1].close;
      const xMean = (slice.length - 1) / 2;
      const yMean = mean(slice.map(c => c.close));
      let num = 0, den = 0;
      slice.forEach((c, j) => { num += (j - xMean) * (c.close - yMean); den += (j - xMean) ** 2; });
      const priorVol = mean(clean.slice(Math.max(0, i - w * 2), i - w).map(c => c.volume));
      values.push(
        mean(returns), std(returns), mean(returns.map(Math.abs)), mean(ranges),
        mean(bodies), mean(upper), mean(lower),
        priorVol > 0 ? mean(vols) / priorVol - 1 : 0,
        first > 0 ? last / first - 1 : 0,
        den > 0 && last > 0 ? (num / den) / last : 0,
      );
    }
    // Label is a backward-looking description of current realized volatility.
    const recentVol = std(clean.slice(i - 19, i + 1).slice(1).map((c, j, a) =>
      c.close / clean[i - 19 + j].close - 1));
    const baselineVol = std(clean.slice(i - 99, i - 19).slice(1).map((c, j, a) =>
      c.close / clean[i - 99 + j].close - 1));
    const ratio = baselineVol > 0 ? recentVol / baselineVol : 1;
    const label: ContextClass = ratio < 0.75 ? 0 : ratio > 1.35 ? 2 : 1;
    if (values.length === 100 && values.every(Number.isFinite)) rows.push({ time: clean[i].time, values, label });
  }
  return rows;
}

function accuracy(predictions: number[], labels: ContextClass[]): number {
  if (!labels.length) return 0;
  return predictions.reduce((n, p, i) => n + (p === labels[i] ? 1 : 0), 0) / labels.length;
}
function majority(labels: ContextClass[]): ContextClass {
  const counts = [0, 0, 0];
  labels.forEach(x => counts[x]++);
  return counts.indexOf(Math.max(...counts)) as ContextClass;
}

function classificationMetrics(predictions: number[], labels: ContextClass[]) {
  const matrix = Array.from({ length: 3 }, () => [0, 0, 0]);
  predictions.forEach((prediction, i) => { matrix[labels[i]][prediction]++; });
  const perClass = matrix.map((row, cls) => {
    const tp = row[cls];
    const predicted = matrix.reduce((sum, actualRow) => sum + actualRow[cls], 0);
    const support = row.reduce((sum, n) => sum + n, 0);
    const precision = predicted ? tp / predicted : 0;
    const recall = support ? tp / support : 0;
    const f1 = precision + recall ? 2 * precision * recall / (precision + recall) : 0;
    return { precision, recall, f1, support };
  });
  return {
    accuracy: accuracy(predictions, labels),
    balancedAccuracy: perClass.filter(x => x.support > 0).length
      ? mean(perClass.filter(x => x.support > 0).map(x => x.recall)) : 0,
    macroF1: mean(perClass.map(x => x.f1)),
    perClass,
  };
}
function rollingMajorityFolds(rows: FeatureRow[]): RollingFold[] {
  const folds: RollingFold[] = [];
  const block = Math.floor(rows.length * 0.15);
  if (block < 1) return folds;
  for (let fold = 0; fold < 3; fold++) {
    const trainEnd = Math.floor(rows.length * (0.50 + fold * 0.15));
    const testEnd = Math.min(rows.length, trainEnd + block);
    const train = rows.slice(0, trainEnd);
    const test = rows.slice(trainEnd, testEnd);
    if (!train.length || !test.length) continue;
    const prediction = majority(train.map(row => row.label));
    const predictions = test.map(() => prediction);
    const metrics = classificationMetrics(predictions, test.map(row => row.label));
    folds.push({
      fold: fold + 1,
      trainObservations: train.length,
      testObservations: test.length,
      majorityBaselineAccuracy: metrics.accuracy,
      majorityBaselineBalancedAccuracy: metrics.balancedAccuracy,
    });
  }
  return folds;
}

function standardize(train: FeatureRow[], rows: FeatureRow[]) {
  const mu = Array.from({ length: 100 }, (_, j) => mean(train.map(r => r.values[j])));
  const sigma = Array.from({ length: 100 }, (_, j) => std(train.map(r => r.values[j])) || 1);
  return rows.map(r => r.values.map((v, j) => clamp((v - mu[j]) / sigma[j], -8, 8)));
}
function seeded(seed: number) {
  let state = seed >>> 0;
  return () => { state = (1664525 * state + 1013904223) >>> 0; return state / 4294967296; };
}
type Network = {
  inputWeights: number[][];
  hiddenBias: number[];
  outputWeights: number[][];
  outputBias: number[];
};
function softmax(logits: number[]): number[] {
  const m = Math.max(...logits);
  const exps = logits.map(x => Math.exp(clamp(x - m, -30, 30)));
  const total = exps.reduce((a, b) => a + b, 0) || 1;
  return exps.map(x => x / total);
}
function trainNetwork(
  x: number[][], y: ContextClass[], hidden: number, seed: number,
  epochs = 5, learningRate = 0.01,
): Network {
  const rand = seeded(seed);
  const inputWeights = Array.from({ length: hidden }, () =>
    Array.from({ length: 100 }, () => (rand() - 0.5) * 0.08));
  const hiddenBias = Array(hidden).fill(0);
  const outputWeights = Array.from({ length: 3 }, () =>
    Array.from({ length: hidden }, () => (rand() - 0.5) * 0.08));
  const outputBias = Array(3).fill(0);
  const stride = Math.max(1, Math.ceil(x.length / 1500));
  const sampleIndices = Array.from({ length: Math.ceil(x.length / stride) }, (_, i) => i * stride);
  for (let epoch = 0; epoch < epochs; epoch++) {
    for (const i of sampleIndices) {
      const h = inputWeights.map((weights, k) =>
        Math.tanh(x[i].reduce((s, v, j) => s + v * weights[j], hiddenBias[k])));
      const probs = softmax(outputWeights.map((weights, c) =>
        h.reduce((s, v, k) => s + v * weights[k], outputBias[c])));
      const outputErrors = probs.map((p, c) => p - (y[i] === c ? 1 : 0));
      const hiddenErrors = Array(hidden).fill(0);
      for (let c = 0; c < 3; c++) {
        for (let k = 0; k < hidden; k++) {
          hiddenErrors[k] += outputErrors[c] * outputWeights[c][k];
          outputWeights[c][k] -= learningRate * outputErrors[c] * h[k];
        }
        outputBias[c] -= learningRate * outputErrors[c];
      }
      for (let k = 0; k < hidden; k++) {
        const delta = hiddenErrors[k] * (1 - h[k] * h[k]);
        for (let j = 0; j < 100; j++) inputWeights[k][j] -= learningRate * delta * x[i][j];
        hiddenBias[k] -= learningRate * delta;
      }
    }
  }
  return { inputWeights, hiddenBias, outputWeights, outputBias };
}
function predictNetwork(net: Network, x: number[]): ContextClass {
  const h = net.inputWeights.map((weights, k) =>
    Math.tanh(x.reduce((s, v, j) => s + v * weights[j], net.hiddenBias[k])));
  const probs = softmax(net.outputWeights.map((weights, c) =>
    h.reduce((s, v, k) => s + v * weights[k], net.outputBias[c])));
  return probs.indexOf(Math.max(...probs)) as ContextClass;
}

/**
 * Creates 1,000 single-feature diagnostic variants, 100 multi-feature context
 * diagnostics, and 10 small neural classifiers. All outputs classify only
 * contemporaneous historical volatility context; none are trading strategies.
 */
export function runResearchLab(candles: Candle[]): ResearchLabReport {
  const rows = buildResearchRows(candles);
  const split = Math.floor(rows.length * 0.7);
  const train = rows.slice(0, split), test = rows.slice(split);
  const labels = test.map(r => r.label);
  const trainLabels = train.map(r => r.label);
  const baseline = majority(trainLabels);
  const scores: ModelScore[] = [];
  if (!train.length || !test.length) {
    return {
      modelCounts: { simple: 1000, composite: 100, neural: 10, total: 1110 },
      featureCount: 100, observations: rows.length, trainObservations: train.length,
      testObservations: test.length,
      labelCounts: { quiet: 0, typical: 0, elevated: 0 }, scores,
      majorityBaseline: null, classMetrics: [], rollingBaselineFolds: rollingMajorityFolds(rows),
      caveat: 'Insufficient observations for a chronological train/test evaluation; no model scores were produced.',
    };
  }
  const trainZ = standardize(train, train);
  const testZ = standardize(train, test);
  const counts = { quiet: rows.filter(r => r.label === 0).length, typical: rows.filter(r => r.label === 1).length, elevated: rows.filter(r => r.label === 2).length };
  const baselineMetrics = classificationMetrics(test.map(() => baseline), labels);
  const classNames = ['quiet', 'typical', 'elevated'] as const;

  // 100 features x 10 fixed diagnostic cutoffs = 1,000 simple classifiers.
  for (let feature = 0; feature < 100; feature++) {
    for (let band = 0; band < 10; band++) {
      const threshold = (band - 4.5) * 0.25;
      const trainPred = trainZ.map(x => x[feature] > threshold ? 2 : x[feature] < -threshold ? 0 : 1);
      const fallback = accuracy(trainPred, trainLabels);
      const testPred = testZ.map(x => x[feature] > threshold ? 2 : x[feature] < -threshold ? 0 : 1);
      const metrics = classificationMetrics(testPred, labels);
      scores.push({ id: 'simple-' + String(feature + 1).padStart(3, '0') + '-' + String(band + 1).padStart(2, '0'), family: 'simple', accuracy: metrics.accuracy, balancedAccuracy: metrics.balancedAccuracy, macroF1: metrics.macroF1, evaluated: labels.length });
      void fallback;
    }
  }
  // 10 feature groups x 10 deterministic combinations = 100 composite diagnostics.
  for (let model = 0; model < 100; model++) {
    const group = model % 10;
    const offset = Math.floor(model / 10);
    const indices = Array.from({ length: 10 }, (_, j) => group * 10 + ((j + offset) % 10));
    const trainScores = trainZ.map(x => mean(indices.map((idx, j) => x[idx] * (j % 2 ? -1 : 1))));
    const mu = mean(trainScores), sigma = std(trainScores) || 1;
    const testScores = testZ.map(x => (mean(indices.map((idx, j) => x[idx] * (j % 2 ? -1 : 1))) - mu) / sigma);
    const trainPred = trainScores.map(v => v > mu + sigma * 0.5 ? 2 : v < mu - sigma * 0.5 ? 0 : 1);
    const labelsByTrain = trainPred.length ? trainLabels : [];
    void labelsByTrain;
    const predictions = testScores.map(v => v > 0.5 ? 2 : v < -0.5 ? 0 : 1);
    const metrics = classificationMetrics(predictions, labels);
    scores.push({ id: 'composite-' + String(model + 1).padStart(3, '0'), family: 'composite', accuracy: metrics.accuracy, balancedAccuracy: metrics.balancedAccuracy, macroF1: metrics.macroF1, evaluated: labels.length });
  }
  // Ten compact MLP variants, trained only on the first 70% and scored on the last 30%.
  const widths = [4, 5, 6, 7, 8, 9, 10, 12, 14, 16];
  for (let i = 0; i < widths.length; i++) {
    const net = trainNetwork(trainZ, trainLabels, widths[i], 20261208 + i);
    const predictions = testZ.map(x => predictNetwork(net, x));
    const metrics = classificationMetrics(predictions, labels);
    scores.push({ id: 'neural-' + String(i + 1).padStart(2, '0') + '-h' + widths[i], family: 'neural', accuracy: metrics.accuracy, balancedAccuracy: metrics.balancedAccuracy, macroF1: metrics.macroF1, evaluated: labels.length });
  }
  return {
    modelCounts: { simple: 1000, composite: 100, neural: 10, total: 1110 },
    featureCount: 100, observations: rows.length, trainObservations: train.length,
    testObservations: test.length, labelCounts: counts, scores,
    majorityBaseline: { accuracy: baselineMetrics.accuracy, balancedAccuracy: baselineMetrics.balancedAccuracy },
    classMetrics: baselineMetrics.perClass.map((metric, i) => ({ className: classNames[i], ...metric })),
    rollingBaselineFolds: rollingMajorityFolds(rows),
    caveat: 'Descriptive volatility-regime classification only. Chronological 70/30 holdout plus three expanding-window majority-baseline checks; no future-price target, trade signal, profitability claim, or live execution. Accuracy measures agreement with the defined retrospective context labels, not predictive trading value.',
  };
}
