import type { Candle } from './analysis';

export type EquityPoint = { time: number; equity: number };
export type DailyReturn = { day: string; returnPct: number; endingEquity: number };
export type EquityAudit = {
  observations: number;
  dailyObservations: number;
  startEquity: number;
  endEquity: number;
  totalReturnPct: number;
  maxDrawdownPct: number;
  worstDayPct: number | null;
  positiveDayPct: number | null;
  dailyReturns: DailyReturn[];
};
export type HistoryCoverage = {
  sufficient: boolean;
  requiredYears: number;
  firstTime: number | null;
  lastTime: number | null;
  elapsedDays: number;
  candleCount: number;
  invalidCount: number;
  duplicateOrOutOfOrderCount: number;
  gapCount: number;
  message: string;
};

/** Audits historical coverage only; it does not create or optimize trading rules. */
export function auditHistoryCoverage(
  rows: Candle[],
  requiredYears = 5,
  expectedIntervalSeconds?: number,
): HistoryCoverage {
  const valid = rows.filter(c =>
    Number.isFinite(c.time) && Number.isFinite(c.open) &&
    Number.isFinite(c.high) && Number.isFinite(c.low) &&
    Number.isFinite(c.close) && Number.isFinite(c.volume) &&
    c.time > 0 && c.open > 0 && c.close > 0 && c.volume >= 0 &&
    c.high >= Math.max(c.open, c.close, c.low) &&
    c.low <= Math.min(c.open, c.close, c.high)
  );
  const ordered = [...valid].sort((a, b) => a.time - b.time);
  let duplicateOrOutOfOrderCount = 0;
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].time <= rows[i - 1].time) duplicateOrOutOfOrderCount++;
  }
  const unique = ordered.filter((c, i) => i === 0 || c.time > ordered[i - 1].time);
  let gapCount = 0;
  if (expectedIntervalSeconds && expectedIntervalSeconds > 0) {
    for (let i = 1; i < unique.length; i++) {
      if (unique[i].time - unique[i - 1].time > expectedIntervalSeconds * 1.5) gapCount++;
    }
  }
  const firstTime = unique[0]?.time ?? null;
  const lastTime = unique.at(-1)?.time ?? null;
  const elapsedDays = firstTime !== null && lastTime !== null ? (lastTime - firstTime) / 86400 : 0;
  const requiredEndSeconds = firstTime === null
    ? Infinity
    : (() => {
        const date = new Date(firstTime * 1000);
        date.setUTCFullYear(date.getUTCFullYear() + requiredYears);
        return date.getTime() / 1000;
      })();
  const sufficient = firstTime !== null && lastTime !== null && lastTime >= requiredEndSeconds;
  return {
    sufficient,
    requiredYears,
    firstTime,
    lastTime,
    elapsedDays,
    candleCount: unique.length,
    invalidCount: rows.length - valid.length,
    duplicateOrOutOfOrderCount,
    gapCount,
    message: sufficient
      ? `History spans at least ${requiredYears} calendar years; inspect gaps and provenance before analysis.`
      : `Insufficient history: need at least ${requiredYears} calendar years of valid observations.`,
  };
}

/** Summarizes supplied marked-to-market equity points; values must already include modeled costs. */
export function auditEquityCurve(points: EquityPoint[]): EquityAudit {
  const clean = points
    .filter(p => Number.isFinite(p.time) && p.time > 0 && Number.isFinite(p.equity) && p.equity > 0)
    .sort((a, b) => a.time - b.time)
    .filter((p, i, all) => i === 0 || p.time > all[i - 1].time);
  const daily = new Map<string, EquityPoint>();
  for (const point of clean) {
    const day = new Date(point.time * 1000).toISOString().slice(0, 10);
    daily.set(day, point);
  }
  const dailyRows = [...daily.entries()].sort(([a], [b]) => a.localeCompare(b));
  const dailyReturns: DailyReturn[] = [];
  let previous = 0;
  for (const [index, [day, point]] of dailyRows.entries()) {
    if (index === 0) {
      previous = point.equity;
      continue;
    }
    dailyReturns.push({
      day,
      returnPct: (point.equity / previous - 1) * 100,
      endingEquity: point.equity,
    });
    previous = point.equity;
  }
  let peak = 0;
  let maxDrawdownPct = 0;
  for (const point of clean) {
    peak = Math.max(peak, point.equity);
    if (peak > 0) maxDrawdownPct = Math.max(maxDrawdownPct, (peak - point.equity) / peak * 100);
  }
  const returns = dailyReturns.map(x => x.returnPct);
  const startEquity = clean[0]?.equity ?? 0;
  const endEquity = clean.at(-1)?.equity ?? 0;
  return {
    observations: clean.length,
    dailyObservations: dailyRows.length,
    startEquity,
    endEquity,
    totalReturnPct: startEquity ? (endEquity / startEquity - 1) * 100 : 0,
    maxDrawdownPct,
    worstDayPct: returns.length ? Math.min(...returns) : null,
    positiveDayPct: returns.length ? returns.filter(x => x > 0).length / returns.length * 100 : null,
    dailyReturns,
  };
}
