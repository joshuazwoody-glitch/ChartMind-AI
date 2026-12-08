import { fetchFiveYearDailyHistory } from '../server/historical';
import { runBacktest } from '../src/quant';

async function main() {
  const symbol = process.env.REPORT_SYMBOL ?? 'XRPUSD';
  const years = 5;
  const startingBalance = 10_000;
  const feePct = 0.10;
  const slippagePct = 0.05;

  const history = await fetchFiveYearDailyHistory(symbol, years);
  const candles = history.candles;
  const result = runBacktest(candles, startingBalance, feePct, slippagePct);
  const report = {
    kind: 'historical educational paper simulation; not a live trading result',
    symbol,
    timeframe: '1d',
    source: history.source,
    from: new Date(candles[0].time * 1000).toISOString(),
    to: new Date(candles.at(-1)!.time * 1000).toISOString(),
    candles: candles.length,
    assumptions: { startingBalance, feePctPerSide: feePct, slippagePctPerSide: slippagePct, leverage: 1, optimization: 'none; existing fixed baseline only' },
    pnl: {
      netDollars: Number((result.endEquity - startingBalance).toFixed(2)),
      endingBalance: Number(result.endEquity.toFixed(2)),
      returnPct: Number(result.totalReturn.toFixed(2)),
      buyAndHoldReturnPct: Number(result.buyHoldReturn.toFixed(2)),
      maxDrawdownPct: Number(result.maxDrawdown.toFixed(2)),
      closedPositions: result.trades,
      winRatePct: Number(result.winRate.toFixed(2)),
      feesPaid: Number(result.feesPaid.toFixed(2)),
      profitFactor: Number.isFinite(result.profitFactor) ? Number(result.profitFactor.toFixed(3)) : 'Infinity',
    },
    caveats: [
      'Fixed existing baseline; no parameter search or strategy optimization.',
      'Daily candles only; no intraday execution model.',
      'No funding, taxes, spread dynamics, liquidity, partial fills, or exchange outages.',
      'Historical simulation is not a forecast or a recommendation.',
    ],
  };
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
}
main().catch(error => {
  process.stderr.write((error instanceof Error ? error.stack : String(error)) + '\n');
  process.exitCode = 1;
});
