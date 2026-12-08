import { fetchOneWeekMinuteHistory } from '../server/historical';
import { runBacktest } from '../src/quant';

async function main() {
  const symbol = process.env.REPORT_SYMBOL ?? 'XRPUSD';
  const startingBalance = 10_000;
  const feePct = 0.10;
  const slippagePct = 0.05;
  const history = await fetchOneWeekMinuteHistory(symbol);
  const candles = history.candles;
  const result = runBacktest(candles, startingBalance, feePct, slippagePct);
  const report = {
    kind: 'one-week historical educational paper simulation; not live trading',
    symbol,
    timeframe: '1m',
    source: history.source,
    requestedFrom: new Date(history.requestedFrom * 1000).toISOString(),
    requestedTo: new Date(history.requestedTo * 1000).toISOString(),
    actualFrom: new Date(candles[0].time * 1000).toISOString(),
    actualTo: new Date(candles.at(-1)!.time * 1000).toISOString(),
    candles: candles.length,
    expectedCandles: 10080,
    pages: history.pages,
    missingMinuteGaps: history.gapCount,
    assumptions: { startingBalance, feePctPerSide: feePct, slippagePctPerSide: slippagePct, leverage: 1, baseline: 'existing fixed EMA/RSI/MACD model; unchanged' },
    pnl: {
      netDollars: Number((result.endEquity - startingBalance).toFixed(2)),
      endingBalance: Number(result.endEquity.toFixed(2)),
      returnPct: Number(result.totalReturn.toFixed(2)),
      maxDrawdownPct: Number(result.maxDrawdown.toFixed(2)),
      closedPositions: result.trades,
      winRatePct: Number(result.winRate.toFixed(2)),
      feesPaid: Number(result.feesPaid.toFixed(2)),
      profitFactor: Number.isFinite(result.profitFactor) ? Number(result.profitFactor.toFixed(3)) : 'Infinity',
    },
    caveats: [
      'Existing fixed baseline only; no parameter optimization or strategy changes.',
      'Missing candles are reported, never synthesized.',
      'One week is a small sample and does not establish future performance.',
      'No funding, taxes, dynamic spreads, liquidity, partial fills, or outages are modeled.',
    ],
  };
  process.stdout.write(JSON.stringify(report, null, 2) + '\\n');
}
main().catch(error => {
  process.stderr.write((error instanceof Error ? error.stack : String(error)) + '\\n');
  process.exitCode = 1;
});
