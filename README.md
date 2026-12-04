# ChartMind AI

An AI-assisted market chart workstation with explainable technical analysis, quantitative indicators, structure-pattern research and paper-only historical simulation.

## Run locally

```bash
npm install
npm run dev
```

The app uses deterministic synthetic demo candles unless a compatible market-data endpoint is configured with `VITE_MARKET_DATA_URL`. Demo values are not live prices. Never expose private API keys through `VITE_*` variables.

## Analysis coverage

### Technical indicators
OHLC/close, SMA, EMA, WMA, HMA, Ichimoku components, Parabolic SAR, classic pivots, Fibonacci retracements, RSI, MACD, Stochastic, CCI, Williams %R, ROC, ADX/+DI/-DI, Ultimate Oscillator, Awesome Oscillator, volume, relative volume, rolling and loaded-window anchored VWAP, OBV, Accumulation/Distribution, CMF, MFI, approximate candle-based POC/value area, ATR, Bollinger Bands/bandwidth, Keltner and Donchian channels, historical volatility and standard deviation.

### Wyckoff and Elliott Wave research
- Wyckoff phase candidate: Accumulation, Markup, Distribution, Markdown or transition, with phase A–E context notes.
- Spring and UTAD sweep/reclaim candidates against a recent range.
- SOS/SOW candidates using range breaks and relative volume.
- Effort-vs-Result / VSA anomaly: high relative volume with narrow or wide candle spread.
- Illustrative Point & Figure horizontal-count projection.
- Elliott Wave Oscillator (5-SMA minus 35-SMA of median price).
- Candidate five-wave impulse structure with Wave 3 / Wave 1 extension, Wave 2 retracement and Wave 4 retracement ratios.
- Basic A–B–C alternating-pivot candidate flag.

These structure labels are heuristics, not authoritative wave counts or proof of institutional activity. The Wyckoff phase classifier does not claim to reliably assign every sub-stage A–E; it provides a broad phase candidate and explains what evidence is still needed. Spring/UTAD and SOS/SOW require follow-through confirmation. VSA cannot identify trader identity or prove absorption. The P&F count is a simplified range-width estimate, not a full column-based Point & Figure chart. Elliott counts are inherently subjective; alternative counts should be expected. Swing pivots are only confirmed after subsequent candles, so displayed structures have confirmation delay.

## Data limitations
Some metrics require feeds beyond generic OHLCV: implied volatility/options chain, VIX, benchmark-relative beta, bid/ask spread, Level 2 depth, open interest, put/call ratio, short interest/days-to-cover, advance/decline breadth, NYSE TICK and exact tick-level VPVR. Candle-derived indicators also have approximations: loaded-window anchored VWAP, approximate volume-at-price, simplified Stochastic %D and directional/Ichimoku calculations.

## Backtesting and safety
The historical backtester is a simple long-only paper simulation with configurable starting balance, fees and slippage. It is not an exchange execution system. It does not model funding, changing liquidity, partial fills or taxes. Results are historical simulations and can be misleading when data quality, sample size or market regime changes. No real-money order placement, leverage or exchange credentials are implemented.

Optional Gemini explanations use a server-side `GEMINI_API_KEY`; never commit secrets.
