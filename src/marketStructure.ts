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

export type LiquidityLevel = { side: 'Buy-side' | 'Sell-side'; price: number; touches: number };
export type PriceZone = { kind: 'Bullish FVG' | 'Bearish FVG' | 'Bullish order block' | 'Bearish order block'; low: number; high: number; time: number };

export function detectLiquidityLevels(candles: Candle[]): LiquidityLevel[] {
  if (candles.length < 12) return [];
  const highs = swingPoints(candles, 'high').slice(-20);
  const lows = swingPoints(candles, 'low').slice(-20);
  const cluster = (points: Pivot[], side: LiquidityLevel['side']) => {
    const groups: Array<{ price: number; touches: number }> = [];
    for (const point of points) {
      const found = groups.find(x => Math.abs(x.price - point.price) / point.price < 0.0025);
      if (found) { found.price = (found.price * found.touches + point.price) / (found.touches + 1); found.touches++; }
      else groups.push({ price: point.price, touches: 1 });
    }
    return groups.filter(x => x.touches >= 2).map(x => ({ ...x, side }));
  };
  return [...cluster(highs, 'Buy-side'), ...cluster(lows, 'Sell-side')].slice(0, 8);
}

export function detectFairValueGaps(candles: Candle[]): PriceZone[] {
  const zones: PriceZone[] = [];
  for (let i = Math.max(2, candles.length - 100); i < candles.length; i++) {
    const left = candles[i - 2], current = candles[i];
    if (current.low > left.high) zones.push({ kind: 'Bullish FVG', low: left.high, high: current.low, time: current.time });
    if (current.high < left.low) zones.push({ kind: 'Bearish FVG', low: current.high, high: left.low, time: current.time });
  }
  return zones.slice(-8).reverse();
}

export function detectOrderBlocks(candles: Candle[]): PriceZone[] {
  if (candles.length < 15) return [];
  const zones: PriceZone[] = [];
  const start = Math.max(10, candles.length - 60);
  for (let i = start + 8; i < candles.length; i++) {
    const current = candles[i], prior = candles.slice(i - 10, i);
    const brokeUp = current.close > Math.max(...prior.map(x => x.high));
    const brokeDown = current.close < Math.min(...prior.map(x => x.low));
    if (!brokeUp && !brokeDown) continue;
    for (let j = i - 1; j >= Math.max(i - 8, 0); j--) {
      const candidate = candles[j];
      const opposite = brokeUp ? candidate.close < candidate.open : candidate.close > candidate.open;
      if (opposite) {
        zones.push({ kind: brokeUp ? 'Bullish order block' : 'Bearish order block', low: candidate.low, high: candidate.high, time: candidate.time });
        break;
      }
    }
  }
  return zones.slice(-6).reverse();
}
