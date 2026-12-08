import { fetchOneWeekMinuteHistory } from '../server/historical';
import { runResearchLab } from '../src/research/modelLab';

async function main() {
  const symbol = process.env.REPORT_SYMBOL ?? 'XRPUSD';
  const history = await fetchOneWeekMinuteHistory(symbol);
  const report = runResearchLab(history.candles);

  // Rank only by class-balanced metrics. Raw accuracy is deliberately excluded
  // because the "typical" class dominates this dataset.
  const topFive = [...report.scores]
    .sort((a, b) =>
      ((b.balancedAccuracy + b.macroF1) / 2) -
      ((a.balancedAccuracy + a.macroF1) / 2) ||
      b.macroF1 - a.macroF1 ||
      a.id.localeCompare(b.id)
    )
    .slice(0, 5)
    .map((score, index) => ({
      rank: index + 1,
      id: score.id,
      family: score.family,
      balancedAccuracyPct: Number((score.balancedAccuracy * 100).toFixed(2)),
      macroF1Pct: Number((score.macroF1 * 100).toFixed(2)),
      accuracyPct: Number((score.accuracy * 100).toFixed(2)),
      evaluated: score.evaluated,
      selectionScorePct: Number((((score.balancedAccuracy + score.macroF1) / 2) * 100).toFixed(2)),
    }));

  process.stdout.write(JSON.stringify({
    kind: 'descriptive market-context classification research; not a trading system',
    symbol,
    timeframe: '1m',
    source: history.source,
    actualFrom: history.candles.length ? new Date(history.candles[0].time * 1000).toISOString() : null,
    actualTo: history.candles.length ? new Date(history.candles.at(-1)!.time * 1000).toISOString() : null,
    candles: history.candles.length,
    missingMinuteGaps: history.gapCount,
    modelCounts: report.modelCounts,
    featureCount: report.featureCount,
    observations: report.observations,
    trainObservations: report.trainObservations,
    testObservations: report.testObservations,
    labelCounts: report.labelCounts,
    majorityBaseline: report.majorityBaseline,
    rollingBaselineFolds: report.rollingBaselineFolds,
    topFive,
    caveat: report.caveat,
  }, null, 2) + '\\n');
}

main().catch(error => {
  process.stderr.write((error instanceof Error ? error.stack : String(error)) + '\\n');
  process.exitCode = 1;
});
