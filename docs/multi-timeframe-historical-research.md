# Multi-Timeframe Historical Research

## Scope

This feature adds selectable candle intervals to ChartMind's charting and historical paper-analysis surfaces. It is an educational, non-executing simulator: it must never submit exchange orders, enable leverage, or present a backtest as a forecast.

## Supported display intervals

- 1m, 5m, 15m, 30m
- 1h, 4h
- 1d, 1w

The chart interval is independent of the interval used by any historical report. Reports must state their interval explicitly.

## Data-source rules

1. Use exchange-provided OHLCV candles with source and retrieval timestamp recorded.
2. Never fill missing candles with synthetic prices. Missing intervals remain gaps and are counted.
3. Validate OHLCV rows, sort chronologically, deduplicate timestamps, and reject invalid rows.
4. Respect provider limits and rate limits. Bound page count and request duration.
5. Return actual first/last timestamps, requested range, candle count, expected interval, missing-interval count, and whether requested coverage was achieved.
6. If a provider cannot supply the requested interval/history, return an explicit insufficient-coverage status. Do not silently fall back to demo data or a coarser interval.
7. Derived intervals (for example 30m or 4h) may be aggregated only from complete source buckets; label them as derived and preserve gaps.

## Reporting requirements

Each timeframe gets a separate report. Show:
- symbol and timeframe
- source and retrieval timestamp
- requested and actual date ranges
- candle count and coverage status
- invalid rows, duplicates, and gaps
- fixed baseline identifier and unchanged assumptions
- fees and slippage assumptions
- descriptive historical outcomes, clearly labelled as simulated

Do not optimize parameters, search for profitable variants, rank strategies, or select a timeframe based on returns. Keep the existing daily report unchanged so results remain comparable.

## Acceptance checks

- Unit tests cover interval-to-provider mapping, pagination bounds, deduplication, ordering, invalid rows, missing candles, partial coverage, and derived-bucket completeness.
- A request for five years of 1m data must not claim five-year coverage if the source only returned a shorter range.
- Provider errors and rate limits are surfaced as errors with no synthetic fallback.
- npm test and npm run build must pass before marking the feature complete.