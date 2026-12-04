import type { Candle } from './analysis';

export type StructureEvent = {
  kind: 'BOS' | 'CHoCH';
  direction: 'Bullish' | 'Bearish';
  level: number;
  time: number;
  detail: string;
};
export type ProfileLevel = { price: number; volume: number };
export type VolumeProfile = {
  levels: ProfileLevel[];
  poc: number;
  valueAreaHigh: number;
  valueAreaLow: number;
  totalVolume: number;
};

type Pivot = { index: number; price: number };
function swingPoints(candles: Candle[], side: 'high' | 'low', radius = 3): Pivot[] {
  const points: Pivot[] = [];
  for (let i = radius; i < candles.length - radius; i++) {
    const value = candles[i][side];
    let isPivot = true;
    for (let j = i - radius; j <= i + radius; j++) {
      if (j === i) continue;
      if (side === 'high' ? candles[j].high >= value : candles[j].low <= value) {
        isPivot = false;
        break;
      }
    }
    if (isPivot) points.push({ index: i, price: value });
  }
  return points;
}

export function detectStructure(candles: Candle[]): StructureEvent[] {
  if (candles.length < 20) return [];
  const highs = swingPoints(candles, 'high');
  const lows = swingPoints(candles, 'low');
  const events: StructureEvent[] = [];
  let trend: 'Bullish' | 'Bearish' | 'Neutral' = 'Neutral';
  const lastHigh = highs.at(-1);
  const lastLow = lows.at(-1);
  const previousHigh = highs.at(-2);
  const previousLow = lows.at(-2);
  if (lastHigh && previousHigh && lastLow && previousLow) {
    if (lastHigh.price > previousHigh.price && lastLow.price > previousLow.price) trend = 'Bullish';
    if (lastHigh.price < previousHigh.price && lastLow.price < previousLow.price) trend = 'Bearish';
  }
  const close = candles.at(-1)!;
  if (lastHigh && close.close > lastHigh.price) {
    const kind = trend === 'Bearish' ? 'CHoCH' : 'BOS';
    events.push({ kind, direction: 'Bullish', level: lastHigh.price, time: close.time,
      detail: `Latest close is above the confirmed swing high (${lastHigh.price.toFixed(4)}); a candle-based bullish ${kind} candidate.` });
  }
  if (lastLow && close.close < lastLow.price) {
    const kind = trend === 'Bullish' ? 'CHoCH' : 'BOS';
    events.push({ kind, direction: 'Bearish', level: lastLow.price, time: close.time,
      detail: `Latest close is below the confirmed swing low (${lastLow.price.toFixed(4)}); a candle-based bearish ${kind} candidate.` });
  }
  return events;
}

export function calculateVolumeProfile(candles: Candle[], binCount = 32): VolumeProfile | null {
  if (candles.length < 2) return null;
  const low = Math.min(...candles.map(c => c.low));
  const high = Math.max(...candles.map(c => c.high));
  if (!(high > low)) return null;
  const step = (high - low) / binCount;
  const levels = Array.from({ length: binCount }, (_, i) => ({
    price: low + (i + 0.5) * step, volume: 0,
  }));
  for (const candle of candles) {
    const typical = (candle.high + candle.low + candle.close) / 3;
    const index = Math.max(0, Math.min(binCount - 1, Math.floor((typical - low) / step)));
    levels[index].volume += candle.volume;
  }
  const totalVolume = levels.reduce((sum, x) => sum + x.volume, 0);
  const pocIndex = levels.reduce((best, x, i) => x.volume > levels[best].volume ? i : best, 0);
  let left = pocIndex, right = pocIndex;
  let included = levels[pocIndex].volume;
  while (included < totalVolume * 0.7 && (left > 0 || right < levels.length - 1)) {
    const nextLeft = left > 0 ? levels[left - 1].volume : -1;
    const nextRight = right < levels.length - 1 ? levels[right + 1].volume : -1;
    if (nextLeft >= nextRight && left > 0) { left--; included += levels[left].volume; }
    else if (right < levels.length - 1) { right++; included += levels[right].volume; }
    else { left--; included += levels[left].volume; }
  }
  return {
    levels, poc: levels[pocIndex].price,
    valueAreaHigh: low + (right + 1) * step,
    valueAreaLow: low + left * step,
    totalVolume,
  };
}
