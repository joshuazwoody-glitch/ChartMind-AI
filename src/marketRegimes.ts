import type { Candle } from './analysis';
import { ema } from './analysis';

export type RegimeObservation = {
  name: string;
  status: string;
  description: string;
};
export type MarketRegimeReport = {
  primaryRegime: string;
  observations: RegimeObservation[];
  sampleSize: number;
};

/**
 * Descriptive market-context labels only. This module does not generate entries,
 * exits, position sizes, or trading recommendations.
 */
export function classifyMarketRegimes(candles: Candle[]): MarketRegimeReport {
  const clean = candles.filter(c =>
    Number.isFinite(c.time) && Number.isFinite(c.open) &&
    Number.isFinite(c.high) && Number.isFinite(c.low) &&
    Number.isFinite(c.close) && Number.isFinite(c.volume) &&
    c.time > 0 && c.close > 0 && c.volume >= 0 &&
    c.high >= Math.max(c.open, c.close, c.low) &&
    c.low <= Math.min(c.open, c.close, c.high)
  );
  if (clean.length < 55) {
    return {
      primaryRegime: 'Insufficient history',
      sampleSize: clean.length,
      observations: [{
        name: 'Market context',
        status: 'Not classified',
        description: 'At least 55 valid candles are needed for this descriptive regime summary.',
      }],
    };
  }

  const closes = clean.map(c => c.close);
  const fast = ema(closes, 20);
  const slow = ema(closes, 50);
  const last = clean[clean.length - 1];
  const trendGapPct = Math.abs(fast[fast.length - 1] - slow[slow.length - 1]) / last.close * 100;
  const direction = fast[fast.length - 1] > slow[slow.length - 1]
    ? 'Upward moving-average alignment'
    : fast[fast.length - 1] < slow[slow.length - 1]
      ? 'Downward moving-average alignment'
      : 'Flat moving-average alignment';

  const trueRanges = clean.map((c, i) => {
    if (i === 0) return c.high - c.low;
    return Math.max(
      c.high - c.low,
      Math.abs(c.high - clean[i - 1].close),
      Math.abs(c.low - clean[i - 1].close),
    );
  });
  const atrAt = (end: number) => {
    const values = trueRanges.slice(Math.max(0, end - 13), end + 1);
    return values.reduce((sum, value) => sum + value, 0) / values.length;
  };
  const atrPctSeries = trueRanges.map((_, i) =>
    i < 13 ? NaN : atrAt(i) / clean[i].close * 100
  ).filter(Number.isFinite);
  const currentAtrPct = atrPctSeries[atrPctSeries.length - 1] ?? 0;
  const baseline = atrPctSeries.slice(-51, -1);
  const baselineAtrPct = baseline.length
    ? baseline.reduce((sum, value) => sum + value, 0) / baseline.length
    : currentAtrPct;
  const volatilityRatio = baselineAtrPct > 0 ? currentAtrPct / baselineAtrPct : 1;

  const recent = clean.slice(-20);
  const rangePct = (Math.max(...recent.map(c => c.high)) -
    Math.min(...recent.map(c => c.low))) / last.close * 100;
  const meanVolume = clean.slice(-21, -1).reduce((sum, c) => sum + c.volume, 0) /
    Math.max(1, clean.slice(-21, -1).length);
  const relativeVolume = meanVolume > 0 ? last.volume / meanVolume : 0;

  const trendStatus = trendGapPct >= 0.35 ? direction : 'No strong directional separation';
  const trendDescription = trendGapPct >= 0.35
    ? `EMA 20 and EMA 50 are separated by ${trendGapPct.toFixed(2)}% of price. This describes alignment, not future direction.`
    : `EMA 20 and EMA 50 are only ${trendGapPct.toFixed(2)}% apart. Directional conviction is not established by this measure.`;
  const volatilityStatus = volatilityRatio >= 1.5
    ? 'Elevated relative volatility'
    : volatilityRatio <= 0.7
      ? 'Compressed relative volatility'
      : 'Near its recent volatility baseline';
  const rangeStatus = rangePct <= 3
    ? 'Tight recent range'
    : rangePct >= 10
      ? 'Wide recent range'
      : 'Moderate recent range';
  const volumeStatus = relativeVolume >= 1.5
    ? 'Volume expansion'
    : relativeVolume <= 0.5
      ? 'Quiet volume'
      : 'Typical volume';

  const observations: RegimeObservation[] = [
    { name: 'Trend context', status: trendStatus, description: trendDescription },
    {
      name: 'Volatility context',
      status: volatilityStatus,
      description: `Current ATR is ${currentAtrPct.toFixed(3)}% of price, ${volatilityRatio.toFixed(2)}× the average of up to 50 prior ATR observations.`,
    },
    {
      name: 'Range context',
      status: rangeStatus,
      description: `The high-to-low span of the latest 20 candles is ${rangePct.toFixed(2)}% of the latest close.`,
    },
    {
      name: 'Volume context',
      status: volumeStatus,
      description: `Latest volume is ${relativeVolume.toFixed(2)}× the mean of the preceding 20 candles.`,
    },
  ];

  const primaryRegime = volatilityRatio >= 1.5
    ? 'Volatility expansion'
    : volatilityRatio <= 0.7 && rangePct <= 3
      ? 'Low-volatility compression'
      : trendGapPct >= 0.35
        ? 'Directional trend context'
        : 'Range / mixed context';

  return { primaryRegime, observations, sampleSize: clean.length };
}
