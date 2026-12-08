import { fetchOneWeekMinuteHistory } from '../server/historical';
import { runResearchLab } from '../src/research/modelLab';

async function main() {
  const symbol = process.env.REPORT_SYMBOL ?? 'XRPUSD';
  const history = await fetchOneWeekMinuteHistory(symbol);
  const report = runResearchLab(history.candles);
  const byFamily = (family: 'simple' | 'composite' | 'neural') => {
    const rows = report.scores.filter(x => x.family === family);
    return {
      count: rows.length,
      meanAccuracyPct: rows.length
        ? Number((rows.reduce((s, x) => s + x.accuracy, 0) / rows.length * 100).toFixed(2))
        : null,
      bestAccuracyPct: rows.length
        ? Number((Math.max(...rows.map(x => x.accuracy)) * 100).toFixed(2))
        : null,
    };
  };
  process.stdout.write(JSON.stringify({
    kind: 'descriptive market-context classification research; not a trading system',
    symbol,
    timeframe: '1m',
    source: history.source,
    actualFrom: new Date(history.candles[0].time * 1000).toISOString(),
    actualTo: new Date(history.candles.at(-1)!.time * 1000).toISOString(),
    candles: history.candles.length,
    missingMinuteGaps: history.gapCount,
    ...report,
    familySummary: {
      simple: byFamily('simple'),
      composite: byFamily('composite'),
      neural: byFamily('neural'),
    },
  }, null, 2) + '\\n');
}
main().catch(error => {
  process.stderr.write((error instanceof Error ? error.stack : String(error)) + '\\n');
  process.exitCode = 1;
});
