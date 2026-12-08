import test from 'node:test';
import assert from 'node:assert/strict';
import { createDatasetManifest, fingerprintCandles, splitChronologically } from '../src/datasetAudit';
import type { Candle } from '../src/analysis';

const candle = (time: number): Candle => ({ time, open: 10, high: 12, low: 9, close: 11, volume: 100 });

test('fingerprint is deterministic and order-independent', () => {
  const a = [candle(3), candle(1), candle(2)];
  assert.equal(fingerprintCandles(a), fingerprintCandles([...a].reverse()));
  assert.notEqual(fingerprintCandles(a), fingerprintCandles([candle(1), candle(2), candle(4)]));
});

test('manifest records provenance, coverage and warnings', () => {
  const rows = [candle(1700000000), candle(1700003600)];
  const manifest = createDatasetManifest({
    rows, provider: 'Fixture provider', symbol: 'TESTUSD',
    timeframe: '1h', retrievedAt: '2026-01-01T00:00:00.000Z', intervalSeconds: 3600,
  });
  assert.equal(manifest.provider, 'Fixture provider');
  assert.equal(manifest.candleCount, 2);
  assert.equal(manifest.fingerprint.length, 8);
  assert.ok(manifest.warnings.some(x => x.includes('Less than five')));
});

test('chronological split preserves order and isolates newest holdout', () => {
  const rows = Array.from({ length: 10 }, (_, i) => candle(100 + i));
  const split = splitChronologically(rows, 0.6, 0.2);
  assert.deepEqual(split.train.map(x => x.time), [100,101,102,103,104,105]);
  assert.deepEqual(split.validation.map(x => x.time), [106,107]);
  assert.deepEqual(split.holdout.map(x => x.time), [108,109]);
  assert.ok(split.validationEnd! < split.holdoutStart!);
});

test('chronological split rejects invalid proportions', () => {
  assert.throws(() => splitChronologically([candle(1)], 0.8, 0.3), /sum to less than 1/);
});
