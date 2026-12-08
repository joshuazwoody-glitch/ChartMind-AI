import { fetchOneWeekMinuteHistory } from '../server/historical';
import { runBacktest } from '../src/quant';
import { buildResearchRows, runResearchLab, type ContextClass } from '../src/research/modelLab';

async function main() {
  const symbol = process.env.REPORT_SYMBOL ?? 'XRPUSD';
  const startingBalance = 10_000;
  const feePct = 0.10;
  const slippagePct = 0.05;
  const history = await fetchOneWeekMinuteHistory(symbol);
  const candles = history.candles;
  const result = runBacktest(candles, startingBalance, feePct, slippagePct);

  // Read-only research overlay: it never changes the baseline tester's trades.
  const researchRows = buildResearchRows(candles);
  const contextByTime = new Map(researchRows.map(row => [row.time, row.label]));
  const contextNames: Record<ContextClass, string> = {
    0: 'quiet volatility', 1: 'typical volatility', 2: 'elevated volatility',
  };
  const pnlByContext = ([0, 1, 2] as ContextClass[]).map(context => {
    const trades = result.history.filter(trade => contextByTime.get(trade.entryTime) === context);
    return {
      context: contextNames[context],
      closedPositions: trades.length,
      netTradePnl: Number(trades.reduce((sum, trade) => sum + trade.pnl, 0).toFixed(2)),
      winRatePct: trades.length
        ? Number((trades.filter(trade => trade.pnl > 0).length / trades.length * 100).toFixed(2))
        : null,
    };
  });
  const unclassifiedTrades = result.history.filter(trade => !contextByTime.has(trade.entryTime)).length;
  const research = runResearchLab(candles);
  const modelFamilySummary = (family: 'simple' | 'composite' | 'neural') => {
    const scores = research.scores.filter(score => score.family === family);
    return {
      modelCount: scores.length,
      meanHoldoutAccuracyPct: scores.length
        ? Number((scores.reduce((sum, score) => sum + score.accuracy, 0) / scores.length * 100).toFixed(2))
        : null,
      meanBalancedAccuracyPct: scores.length
        ? Number((scores.reduce((sum, score) => sum + score.balancedAccuracy, 0) / scores.length * 100).toFixed(2))
        : null,
      meanMacroF1Pct: scores.length
        ? Number((scores.reduce((sum, score) => sum + score.macroF1, 0) / scores.length * 100).toFixed(2))
        : null,
    };
  };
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
    researchDiagnostics: {
      mode: 'read-only; no model output changes entries, exits, sizing, or baseline P&L',
      models: research.modelCounts,
      featuresPerCandle: research.featureCount,
      observations: research.observations,
      chronologicalTrainObservations: research.trainObservations,
      chronologicalHoldoutObservations: research.testObservations,
      majorityBaseline: research.majorityBaseline,
      baselineClassMetrics: research.classMetrics,
      rollingMajorityBaselineFolds: research.rollingBaselineFolds,
      holdoutAccuracyByFamily: {
        simple: modelFamilySummary('simple'),
        composite: modelFamilySummary('composite'),
        neural: modelFamilySummary('neural'),
      },
      observedContextTradeAudit: pnlByContext,
      unclassifiedTrades,
      caveat: research.caveat,
    },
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
