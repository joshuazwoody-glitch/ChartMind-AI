import test from 'node:test';
import assert from 'node:assert/strict';
import { getIndicatorContextNotes } from '../src/indicatorContext';

test('context guide returns four transparent indicator caveats', () => {
  const notes = getIndicatorContextNotes('Directional trend context');
  assert.equal(notes.length, 4);
  assert.ok(notes.some(x => x.indicator === 'RSI / Stochastic'));
  assert.ok(notes.every(x => x.caveat.length > 20));
});

test('unknown regime uses conservative insufficient-history caveats', () => {
  const notes = getIndicatorContextNotes('Insufficient history');
  assert.equal(notes.length, 4);
  assert.ok(notes[0].caveat.includes('adequate valid history'));
});

test('range and volatility regimes provide distinct caveats', () => {
  const range = getIndicatorContextNotes('Range / mixed context');
  const expansion = getIndicatorContextNotes('Volatility expansion');
  assert.notEqual(range[0].caveat, expansion[0].caveat);
});
