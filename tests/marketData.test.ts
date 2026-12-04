import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCandles } from '../src/marketData';

const candle = (time:number, overrides:Partial<{open:number;high:number;low:number;close:number;volume:number}> = {}) => ({
  time, open:100, high:105, low:95, close:101, volume:10, ...overrides,
});

test('validateCandles sorts rows and removes duplicate timestamps', () => {
  const rows = validateCandles([candle(30), candle(10), candle(10, { close:102 }), candle(20)]);
  assert.deepEqual(rows.map(row => row.time), [10,20,30]);
});

test('validateCandles rejects invalid OHLC, nonpositive timestamps and negative volume', () => {
  const rows = validateCandles([
    candle(10, { high:90 }),
    candle(20, { low:110 }),
    candle(30, { time:0 } as never),
    candle(40, { volume:-1 }),
    candle(50),
  ]);
  assert.deepEqual(rows.map(row => row.time), [50]);
});

test('validateCandles rejects non-finite values', () => {
  const rows = validateCandles([candle(10, { close:Number.NaN }), candle(20)]);
  assert.deepEqual(rows.map(row => row.time), [20]);
});
