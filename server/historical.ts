import type { Candle } from '../src/analysis';

const PAIRS: Record<string, string> = {
  BTCUSD: 'BTCUSDT', ETHUSD: 'ETHUSDT', XRPUSD: 'XRPUSDT', SOLUSD: 'SOLUSDT',
};

/** Binance.US public spot candles, paginated so a five-year daily window is not truncated to 500 rows. */
export async function fetchFiveYearDailyHistory(
  symbol: string,
  years = 5,
  fetcher: typeof fetch = fetch,
  nowMs = Date.now(),
): Promise<{ candles: Candle[]; source: string; requestedFrom: number; requestedTo: number }> {
  const pair = PAIRS[symbol];
  if (!pair) throw new Error('Unsupported symbol for historical import');
  if (!Number.isInteger(years) || years < 1 || years > 5) throw new Error('Years must be an integer from 1 to 5');

  const end = nowMs;
  const startDate = new Date(end);
  startDate.setUTCFullYear(startDate.getUTCFullYear() - years);
  const start = startDate.getTime();
  const rows: Candle[] = [];
  let cursor = start;
  let pages = 0;

  while (cursor < end && pages < 10) {
    const url = new URL('https://api.binance.com/api/v3/klines');
    url.searchParams.set('symbol', pair);
    url.searchParams.set('interval', '1d');
    url.searchParams.set('startTime', String(cursor));
    url.searchParams.set('endTime', String(end));
    url.searchParams.set('limit', '1000');
    const response = await fetcher(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(`Binance public history HTTP ${response.status}`);
    const payload: unknown = await response.json();
    if (!Array.isArray(payload)) throw new Error('Binance.US returned an invalid candle page');
    if (!payload.length) break;
    for (const item of payload) {
      if (!Array.isArray(item) || item.length < 6) continue;
      const candle: Candle = {
        time: Math.floor(Number(item[0]) / 1000),
        open: Number(item[1]), high: Number(item[2]), low: Number(item[3]),
        close: Number(item[4]), volume: Number(item[5]),
      };
      if ([candle.time,candle.open,candle.high,candle.low,candle.close,candle.volume].every(Number.isFinite) &&
          candle.time > 0 && candle.open > 0 && candle.close > 0 && candle.volume >= 0 &&
          candle.high >= Math.max(candle.open,candle.close,candle.low) &&
          candle.low <= Math.min(candle.open,candle.close,candle.high)) rows.push(candle);
    }
    const lastTime = Number(payload[payload.length - 1]?.[0]);
    if (!Number.isFinite(lastTime) || lastTime < cursor) throw new Error('Historical pagination did not advance');
    cursor = lastTime + 86400000;
    pages++;
    if (payload.length < 1000) break;
  }

  const unique = [...new Map(rows.sort((a,b)=>a.time-b.time).map(c=>[c.time,c])).values()];
  if (unique.length < 1500) throw new Error(`Historical feed returned only ${unique.length} daily candles; five-year coverage was not established`);
  return { candles: unique, source: 'Binance public spot klines (USDT quote, daily)', requestedFrom: Math.floor(start/1000), requestedTo: Math.floor(end/1000) };
}
