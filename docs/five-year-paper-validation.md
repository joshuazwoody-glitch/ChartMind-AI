# Five-Year Paper Backtest Validation

## Scope and safety boundary

This is an educational, non-executing simulator. It must not connect to an exchange account, submit orders, use margin or leverage, borrow assets, or place live trades. Historical results are descriptive and do not predict future performance.

The validation system evaluates the existing simulator; it must not search parameter combinations until a chosen return target is reached. Strategy rules and cost assumptions must be frozen before the final holdout is opened.

## Staged validation gates

Run stages in order. A failed stage stops the pipeline and produces a failure report; it must not silently change strategy parameters and retry.

1. **Data and accounting smoke test:** validate timestamps, OHLC consistency, duplicate candles, missing intervals, finite values, and fee/slippage accounting on a small known fixture.
2. **One-month engineering check:** verify that the engine completes, records every mark-to-market point, and produces reproducible output. This is a software check, not evidence of reliability.
3. **Three-month and one-year diagnostics:** report results without retuning. Record data gaps and market-regime coverage.
4. **Five-year evaluation:** require at least five continuous years of valid historical observations per evaluated market/timeframe. Report each asset separately and portfolio results only when portfolio construction is explicitly defined.
5. **Untouched holdout:** reserve the latest chronological segment before any analysis. Do not use it to select rules or parameters.

## Required reporting

Every run should record:

- Dataset provider, symbol, timeframe, retrieval date, first/last timestamp, candle count, and data-quality warnings.
- Frozen simulator version, configuration, fee and slippage assumptions.
- Starting/ending simulated equity and net return after modeled costs.
- Maximum drawdown calculated from marked-to-market equity, including open positions.
- Daily returns, annualized volatility (with the convention stated), worst day/month, positive-day fraction, and time in drawdown.
- Trade count and a complete, auditable trade ledger.
- Missing-data periods, rejected candles, and any assumptions used to fill or exclude data.
- A clear pass/fail for data integrity and test completion. Performance metrics are observations, not promises or guarantees.

## Anti-bias requirements

- Decisions may use only information available at the decision timestamp.
- Model fills after the signal candle; never fill at a price that was not yet observable.
- Include fees and conservative slippage consistently on entries and exits.
- Mark open positions to market for drawdown; do not calculate drawdown only from closed trades.
- Keep chronological train/validation/holdout segments. Never randomly shuffle time-series candles.
- Freeze rules before opening the holdout. Do not report the best of repeated parameter searches as an unbiased result.
- Make runs deterministic and save the exact configuration and dataset fingerprint.

## Current repository limitations to resolve

The current public market-data helpers cap results at 500 candles, which is not enough for a five-year intraday evaluation. Kraken's public OHLC endpoint also has a limited recent-history window. A five-year test therefore needs a separately imported, provenance-tracked historical dataset or a paginated archival data adapter. The current backtest returns a candle-by-candle equity curve, but it does not yet expose a daily portfolio ledger or a formal chronological holdout report.

## Acceptance policy

A stage is accepted only when its data and accounting checks pass. A five-year run is not called complete unless the required history is present, all assumptions are recorded, and the final holdout remains untouched. Never fabricate missing history, silently substitute demo candles, or label a short sample as a five-year test.

This document defines the validation contract. It does not claim that a five-year run has already been performed.
