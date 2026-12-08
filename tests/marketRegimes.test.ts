import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyMarketRegimes } from '../src/marketRegimes';
import type { Candle } from '../src/analysis';

const fixture = (count: number, closeAt: (i: number) => number): Candle[] =>
  Array.from({ length: count }, (_, i) => {
    const close = closeAt(i);
    return {
      time: 1700000000 + i * 3600,
      open: close * 0.999,
      high: close * 1.002,
      low: close * 0.998,
      close,
      volume: 100 + (i % 5) * 3,
    };
  });

test('regime classifier reports insufficient history without throwing', () => {
  const report = classifyMarketRegimes(fixture(20, i => 100 + i));
  assert.equal(report.primaryRegime, 'Insufficient history');
  assert.equal(report.sampleSize, 20);
});

test('regime classifier returns descriptive observations for valid history', () => {
  const report = classifyMarketRegimes(fixture(120, i => 100 + i * 0.15));
  assert.equal(report.sampleSize, 120);
  assert.ok(report.observations.some(x => x.name === 'Trend context'));
  assert.ok(report.observations.some(x => x.name === 'Volatility context'));
  assert.ok(report.observations.some(x => x.name === 'Range context'));
  assert.ok(report.observations.some(x => x.name === 'Volume context'));
  assert.ok(report.observations.every(x => x.description.length > 0));
});

test('regime classifier ignores invalid candles', () => {
  const rows = fixture(60, i => 100 + i * 0.1);
  rows[5] = { ...rows[5], high: 1 };
  const report = classifyMarketRegimes(rows);
  assert.equal(report.sampleSize, 59);
});
