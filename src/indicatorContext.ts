export type IndicatorContextNote = { indicator: string; context: string; caveat: string };

/** Transparent research guidance; not a trained model or trading signal. */
export function getIndicatorContextNotes(regime: string): IndicatorContextNote[] {
  const common = [
    { indicator: 'RSI / Stochastic', context: 'Momentum oscillators' },
    { indicator: 'MACD', context: 'Trend and momentum' },
    { indicator: 'Volume indicators', context: 'Participation context' },
    { indicator: 'ATR / Bollinger Bands', context: 'Volatility context' },
  ];
  const notes: Record<string, string[]> = {
    'Directional trend context': ['Oscillators may remain elevated or depressed during persistent trends; thresholds are not automatic turning points.','Trend-following averages describe alignment but react after price has moved.','Compare volume only across the same venue and comparable candle intervals.','Volatility expansion can accompany movement in either direction.'],
    'Range / mixed context': ['Oscillators can swing repeatedly in ranges; boundary and trend context matter.','Moving-average crossovers may whipsaw when price lacks direction.','Volume spikes can occur near either range boundary and are not directional proof.','Compressed volatility does not predict the direction of a later move.'],
    'Volatility expansion': ['Fast price changes can make oscillator readings unstable or short-lived.','Moving averages can lag sharply during abrupt volatility changes.','A volume spike may be temporary; compare multiple candles and venues.','ATR expansion confirms larger movement, not whether it is bullish or bearish.'],
    'Low-volatility compression': ['Small price changes can make oscillator readings noisy and less informative.','Moving averages may cluster and show weak directional separation.','Low volume may reflect the venue and session rather than broad inactivity.','Band compression describes reduced variability, not an imminent breakout.'],
  };
  const fallback = ['Wait for adequate valid history before interpreting momentum readings.','Insufficient history can make moving-average context unstable.','Volume comparisons require consistent source and interval.','Volatility estimates need a sufficiently long, clean sample.'];
  return common.map((item, index) => ({ ...item, caveat: (notes[regime] ?? fallback)[index] }));
}
