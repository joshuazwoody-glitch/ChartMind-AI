import test from 'node:test';
import assert from 'node:assert/strict';
import { auditEquityCurve, auditHistoryCoverage } from '../src/backtestValidation';
import type { Candle } from '../src/analysis';

const candle = (time: number): Candle => ({
  time, open: 100, high: 102, low: 98, close: 101, volume: 10,
});

test('history audit refuses a short sample even when candle count is large', () => {
  const rows = Array.from({ length: 1000 }, (_, i) => candle(1700000000 + i * 3600));
  const result = auditHistoryCoverage(rows, 5, 3600);
  assert.equal(result.sufficient, false);
  assert.ok(result.candleCount === 1000);
});

test('history audit accepts a full five-calendar-year span and reports gaps', () => {
  const start = Date.UTC(2019, 0, 1) / 1000;
  const end = Date.UTC(2024, 0, 2) / 1000;
  const result = auditHistoryCoverage([candle(start), candle(start + 3600), candle(end)], 5, 3600);
  assert.equal(result.sufficient, true);
  assert.equal(result.gapCount, 1);
});

test('history audit counts invalid and duplicate rows', () => {
  const a = candle(1700000000);
  const invalid = { ...candle(1700000100), high: 1 };
  const result = auditHistoryCoverage([a, a, invalid], 5);
  assert.equal(result.invalidCount, 1);
  assert.equal(result.duplicateOrOutOfOrderCount, 1);
  assert.equal(result.candleCount, 1);
});

test('equity audit computes daily returns and marked-to-market drawdown', () => {
  const day = 86400;
  const result = auditEquityCurve([
    { time: 1700000000, equity: 100 },
    { time: 1700000000 + day, equity: 110 },
    { time: 1700000000 + day * 2, equity: 99 },
  ]);
  assert.equal(result.dailyObservations, 3);
  assert.equal(result.dailyReturns.length, 2);
  assert.ok(Math.abs(result.totalReturnPct + 1) < 1e-9);
  assert.ok(Math.abs(result.maxDrawdownPct - 10) < 1e-9);
  assert.ok(Math.abs(result.worstDayPct + 10) < 1e-9);
});

test('equity audit handles empty and invalid input safely', () => {
  const result = auditEquityCurve([{ time: 0, equity: -1 }]);
  assert.equal(result.observations, 0);
  assert.equal(result.totalReturnPct, 0);
  assert.equal(result.worstDayPct, null);
});
