# ChartMind AI

An AI-assisted market chart workstation with explainable technical analysis, quantitative indicators, structure-pattern research and paper-only historical simulation.

## Run locally

```bash
npm install
npm run dev
```

The chart now attempts free, public, read-only OHLCV feeds in this order: Kraken spot, then Binance spot (USDT-quoted pairs). Supported live symbols are BTCUSD, ETHUSD, XRPUSD and SOLUSD. The Binance fallback uses USDT markets while the chart keeps the familiar `USD` display symbol; this is not an exact USD conversion. If both providers fail or the symbol is unsupported (for example EURUSD), the app falls back to clearly labelled synthetic demo candles. No API key is required for these public feeds. Never expose private API keys through `VITE_*` variables.

## Using the chart analyser

1. Run `npm install` and `npm run dev`, then open the local Vite URL shown in the terminal (usually http://localhost:5173).
2. Choose BTCUSD, ETHUSD, XRPUSD or SOLUSD for public spot data, then select a timeframe. EURUSD remains a demo-only symbol.
3. Use the watchlist to switch between supported public pairs. Read the candle chart: candle bodies show open/close and wicks show each candle's high/low. Volume bars are shown below the price chart. Start Replay to move through loaded candles using Play/Pause, the 0.5×–8× speed selector, the slider or Step +1. The selected public feed refreshes automatically every 60 seconds.
4. Switch between Candles, OHLC Bars, Line and Area chart styles. Use Draw line and click two points to add a trendline, H-Line to mark a horizontal price, Fib to add retracement levels, and use the Drawing Objects list to remove individual marks or Clear drawings to remove all manual marks. Toggle EMA, SMA 50, SMA 200, rolling VWAP, Bollinger Bands, Levels and Trendlines to add or remove automatic overlays. Use Clean mode for a less crowded chart and Advanced mode for overlays.
5. In AI Analyst, use Overview for the indicator summary, Levels for detected zones, Structure for BOS/CHoCH candidates, Volume for the approximate POC/value area, and Signals for the descriptive checklist, and MTF for separate 1h, 4h and daily trend context.
6. Scroll down to Chart analyser guide and Quant dashboard for indicator details, structure-pattern candidates and the paper-only backtest. Change the backtest sample and assumptions to compare historical scenarios.
7. Check the feed label in the top bar and quote row. Only a label naming Kraken or Binance indicates public market candles; a label containing “Synthetic demo” is not live data. The chart footer shows the newest candle timestamp and flags a public feed as possibly stale if it is more than two selected timeframe intervals old. Public feed availability can vary by region, network and provider.

## Analysis coverage

### Technical indicators
OHLC/close, SMA, EMA, WMA, HMA, Ichimoku components, Parabolic SAR, classic pivots, Fibonacci retracements, RSI, MACD, Stochastic, CCI, Williams %R, ROC, ADX/+DI/-DI, Ultimate Oscillator, Awesome Oscillator, volume, relative volume, rolling and loaded-window anchored VWAP, OBV, Accumulation/Distribution, CMF, MFI, approximate candle-based POC/value area, ATR, Bollinger Bands/bandwidth, Keltner and Donchian channels, historical volatility and standard deviation.

### Chart-pattern candidates
The pattern watch includes range breaks, double-top/bottom areas, engulfing candles, hammer/shooting-star shapes, inside bars, three-candle sequences, triangle compression and head-and-shoulders candidates. These are rule-based scans over OHLCV, not guaranteed chart patterns; every candidate needs visual review and confirmation.

### Wyckoff and Elliott Wave research
- Wyckoff phase candidate: Accumulation, Markup, Distribution, Markdown or transition, with phase A–E context notes.
- Spring and UTAD sweep/reclaim candidates against a recent range.
- SOS/SOW candidates using range breaks and relative volume.
- Effort-vs-Result / VSA anomaly: high relative volume with narrow or wide candle spread.
- Illustrative Point & Figure horizontal-count projection.
- Elliott Wave Oscillator (5-SMA minus 35-SMA of median price).
- Candidate five-wave impulse structure with Wave 3 / Wave 1 extension, Wave 2 retracement and Wave 4 retracement ratios.
- Basic A–B–C alternating-pivot candidate flag. Harmonic-family ratio candidates (Gartley, Bat, Butterfly and Crab) and an earlier alternate impulse-count candidate are also shown when the recent confirmed pivots fit the simple ratio rules.

These structure labels are heuristics, not authoritative wave counts or proof of institutional activity. The Wyckoff classifier provides broad phase and tentative A–E sub-phase candidates, but these are heuristic labels and do not establish a full Wyckoff campaign. Spring/UTAD and SOS/SOW require follow-through confirmation. VSA cannot identify trader identity or prove absorption. The P&F count is a simplified range-width estimate, not a full column-based Point & Figure chart. Elliott counts are inherently subjective; alternative counts should be expected. Swing pivots are only confirmed after subsequent candles, so displayed structures have confirmation delay.

## Liquidity pools, FVGs and order blocks are heuristic OHLCV candidates, not actual order-book observations. BOS and CHoCH are candle-close candidates based on confirmed swing pivots. The volume profile assigns each candle's full volume to a single typical-price bin; it is an approximation, not tick-level VPVR.

## Data limitations
Some metrics require feeds beyond generic OHLCV: implied volatility/options chain, VIX, benchmark-relative beta, bid/ask spread, Level 2 depth, open interest, put/call ratio, short interest/days-to-cover, advance/decline breadth, NYSE TICK and exact tick-level VPVR. Candle-derived indicators also have approximations: loaded-window anchored VWAP, approximate volume-at-price, simplified Stochastic %D and directional/Ichimoku calculations.

## Backtesting and safety
The historical backtester is a simple long-only paper simulation with configurable starting balance, fees and slippage. It is not an exchange execution system. It does not model funding, changing liquidity, partial fills or taxes. Results are historical simulations and can be misleading when data quality, sample size or market regime changes. No real-money order placement, leverage or exchange credentials are implemented.

Optional Gemini explanations use a server-side `GEMINI_API_KEY`; never commit secrets.

## Tests and build checks

Run `npm test` for market-data parsing, candle validation, quant snapshot, volume-profile and paper-backtest invariant tests; run `npm run build` for the TypeScript and production bundle checks. GitHub Actions runs both checks on pushes and pull requests to `main`.
