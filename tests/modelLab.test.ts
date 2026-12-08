import test from 'node:test';
import assert from 'node:assert/strict';
import { buildResearchRows, runResearchLab } from '../src/research/modelLab';
import type { Candle } from '../src/analysis';

function candles(count = 420): Candle[] {
  return Array.from({ length: count }, (_, i) => {
    const close = 100 + i * 0.025 + Math.sin(i / 5) * 0.8 + Math.sin(i / 17) * 0.3;
    const open = close * (1 + Math.sin(i / 3) * 0.001);
    return {
      time: 1700000000 + i * 60,
      open,
      high: Math.max(open, close) * 1.002,
      low: Math.min(open, close) * 0.998,
      close,
      volume: 100 + (i % 19) * 7,
    };
  });
}

test('research feature builder emits 100 finite backward-looking inputs per row', () => {
  const rows = buildResearchRows(candles());
  assert.ok(rows.length > 0);
  assert.equal(rows[0].values.length, 100);
  assert.ok(rows.every(row => row.values.every(Number.isFinite)));
  assert.ok(rows.every(row => row.label >= 0 && row.label <= 2));
});

test('research lab creates 1,110 descriptive models and holds out the latest observations', () => {
  const report = runResearchLab(candles());
  assert.deepEqual(report.modelCounts, { simple: 1000, composite: 100, neural: 10, total: 1110 });
  assert.equal(report.featureCount, 100);
  assert.equal(report.scores.length, 1110);
  assert.ok(report.trainObservations > 0);
  assert.ok(report.testObservations > 0);
  assert.ok(report.scores.every(score =>
    score.evaluated === report.testObservations &&
    Number.isFinite(score.accuracy) &&
    Number.isFinite(score.balancedAccuracy) &&
    Number.isFinite(score.macroF1) &&
    score.accuracy >= 0 && score.accuracy <= 1 &&
    score.balancedAccuracy >= 0 && score.balancedAccuracy <= 1 &&
    score.macroF1 >= 0 && score.macroF1 <= 1
  ));
  assert.ok(report.scores.some(score => score.family === 'neural'));
  assert.ok(report.majorityBaseline);
  assert.ok(report.classMetrics.length === 3);
  assert.ok(report.rollingBaselineFolds.length > 0);
  assert.ok(report.rollingBaselineFolds.every(fold => fold.testObservations > 0 && fold.trainObservations > 0));
  assert.match(report.caveat, /not predictive trading value/);
});

test('research lab declines to score when chronological holdout is unavailable', () => {
  const report = runResearchLab(candles(120));
  assert.equal(report.scores.length, 0);
  assert.equal(report.majorityBaseline, null);
  assert.match(report.caveat, /Insufficient observations/);
});
