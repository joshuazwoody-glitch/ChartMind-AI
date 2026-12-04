# ChartMind AI

An AI-assisted market chart workstation with a clean-by-default interface, explainable technical analysis, editable chart annotations, and a provider-independent analysis engine.

## Current status

The first implementation is a browser-based MVP. It includes a live candlestick chart (demo feed by default), symbol/timeframe controls, indicator overlays, automatic swing trendlines, support/resistance zones, a technical-analysis panel, and optional Gemini explanations. It is an analysis and paper-learning tool, not an execution terminal.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Market data

The app starts with deterministic demo candles so it works without API keys. Configure a compatible market-data endpoint with `VITE_MARKET_DATA_URL` if you have one. The endpoint should return either an array of candles or `{ candles: [...] }`, with each candle containing `time` (Unix seconds or an ISO date), `open`, `high`, `low`, `close`, and optional `volume`.

Never put private API keys in a `VITE_*` variable: Vite exposes those values to the browser. A production deployment should proxy market data and AI requests through a server-side API.

## Optional Gemini explanations

Set `GEMINI_API_KEY` on a trusted backend only. The frontend analysis engine works without Gemini; AI text is an optional explanation layer, not the source of chart calculations. Do not commit keys.

## Roadmap

- [x] Standalone chart viewer and demo market data
- [x] Multiple timeframes and symbol selection
- [x] EMA, RSI, MACD and volume analysis
- [x] Automatic swing trendlines and support/resistance
- [x] Clean / advanced chart display
- [x] Explainable deterministic analysis without an AI key
- [ ] Server-side market-data adapters and WebSocket streaming
- [ ] User-managed drawing tools and saved layouts
- [ ] Multi-timeframe confluence and pattern detection
- [x] Quant dashboard: rolling VWAP, approximate volume-profile POC/value area, ATR, Bollinger Bands, volume ratio and preliminary pattern watch
- [x] Historical long-only paper backtest with configurable balance, fees and slippage; drawdown and buy-and-hold comparison
- [ ] Replay, paper-trading journal and advanced backtesting
- [ ] Secure server-side Gemini adapter with rate limits
- [ ] Tests, accessibility and deployment hardening

## Safety and limitations

ChartMind is educational software. Technical signals are estimates, not guarantees or personalized financial advice. The demo feed is synthetic and must never be mistaken for live prices. No real-money order placement, leverage, or exchange credentials are implemented.
