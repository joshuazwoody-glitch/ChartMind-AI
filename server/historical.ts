import type { Candle } from '../src/analysis';

const PRODUCTS: Record<string, string> = {
  BTCUSD: 'BTC-USD', ETHUSD: 'ETH-USD', XRPUSD: 'XRP-USD', SOLUSD: 'SOL-USD',
};

/** Coinbase Exchange public daily candles, paginated in <=300-day windows. */
export async function fetchFiveYearDailyHistory(
  symbol: string,
  years = 5,
  fetcher: typeof fetch = fetch,
  nowMs = Date.now(),
): Promise<{ candles: Candle[]; source: string; requestedFrom: number; requestedTo: number }> {
  const product = PRODUCTS[symbol];
  if (!product) throw new Error('Unsupported symbol for historical import');
  if (!Number.isInteger(years) || years < 1 || years > 5) throw new Error('Years must be an integer from 1 to 5');

  const end = nowMs;
  const startDate = new Date(end);
  startDate.setUTCFullYear(startDate.getUTCFullYear() - years);
  const start = startDate.getTime();
  const rows: Candle[] = [];
  let cursor = start;
  let pages = 0;

  while (cursor < end && pages < 10) {
    const windowEnd = Math.min(end, cursor + 300 * 86400000);
    const url = new URL(`https://api.exchange.coinbase.com/products/${product}/candles`);
    url.searchParams.set('granularity', '86400');
    url.searchParams.set('start', new Date(cursor).toISOString());
    url.searchParams.set('end', new Date(windowEnd).toISOString());
    const response = await fetcher(url, { headers: { Accept: 'application/json', 'User-Agent': 'ChartMind-AI historical research' }, signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error(`Coinbase Exchange history HTTP ${response.status}`);
    const payload: unknown = await response.json();
    if (!Array.isArray(payload)) throw new Error('Coinbase returned an invalid candle page');
    for (const item of payload) {
      if (!Array.isArray(item) || item.length < 6) continue;
      const candle: Candle = {
        time: Number(item[0]), low: Number(item[1]), high: Number(item[2]),
        open: Number(item[3]), close: Number(item[4]), volume: Number(item[5]),
      };
      if ([candle.time,candle.open,candle.high,candle.low,candle.close,candle.volume].every(Number.isFinite) &&
          candle.time > 0 && candle.open > 0 && candle.close > 0 && candle.volume >= 0 &&
          candle.high >= Math.max(candle.open,candle.close,candle.low) &&
          candle.low <= Math.min(candle.open,candle.close,candle.high)) rows.push(candle);
    }
    const pageTimes = payload.filter((x): x is unknown[] => Array.isArray(x) && x.length >= 6).map(x=>Number(x[0])).filter(Number.isFinite);
    if (!pageTimes.length) {
      cursor = windowEnd + 1000;
    } else {
      const lastTime = Math.max(...pageTimes);
      if (lastTime < cursor / 1000 - 86400) throw new Error('Historical pagination did not advance');
      cursor = Math.max(windowEnd, (lastTime + 86400) * 1000);
    }
    pages++;
  }

  const unique = [...new Map(rows.sort((a,b)=>a.time-b.time).map(c=>[c.time,c])).values()];
  if (unique.length < 1500) throw new Error(`Historical feed returned only ${unique.length} daily candles; five-year coverage was not established`);
  return { candles: unique, source: 'Coinbase Exchange public spot candles (daily)', requestedFrom: Math.floor(start/1000), requestedTo: Math.floor(end/1000) };
}


/** One week of Coinbase Exchange public 1-minute spot candles. */
export async function fetchOneWeekMinuteHistory(
  symbol: string,
  fetcher: typeof fetch = fetch,
  nowMs = Date.now(),
): Promise<{ candles: Candle[]; source: string; requestedFrom: number; requestedTo: number; pages: number; gapCount: number }> {
  const product = PRODUCTS[symbol];
  if (!product) throw new Error('Unsupported symbol for minute history');
  const end = Math.floor(nowMs / 60000) * 60000;
  const start = end - 7 * 86400000;
  const rows: Candle[] = [];
  let cursor = start;
  let pages = 0;
  const pageMs = 300 * 60000;

  while (cursor < end && pages < 36) {
    const windowEnd = Math.min(end, cursor + pageMs);
    const url = new URL(`https://api.exchange.coinbase.com/products/${product}/candles`);
    url.searchParams.set('granularity', '60');
    url.searchParams.set('start', new Date(cursor).toISOString());
    url.searchParams.set('end', new Date(windowEnd).toISOString());
    const response = await fetcher(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'ChartMind-AI one-week minute paper research' },
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error(`Coinbase minute history HTTP ${response.status}`);
    const payload: unknown = await response.json();
    if (!Array.isArray(payload)) throw new Error('Coinbase returned an invalid minute candle page');
    for (const item of payload) {
      if (!Array.isArray(item) || item.length < 6) continue;
      const candle: Candle = {
        time: Number(item[0]), low: Number(item[1]), high: Number(item[2]),
        open: Number(item[3]), close: Number(item[4]), volume: Number(item[5]),
      };
      if ([candle.time,candle.open,candle.high,candle.low,candle.close,candle.volume].every(Number.isFinite) &&
          candle.time >= start / 1000 && candle.time < end / 1000 &&
          candle.time > 0 && candle.open > 0 && candle.close > 0 && candle.volume >= 0 &&
          candle.high >= Math.max(candle.open,candle.close,candle.low) &&
          candle.low <= Math.min(candle.open,candle.close,candle.high)) rows.push(candle);
    }
    cursor = windowEnd;
    pages++;
  }
  if (cursor < end) throw new Error('Minute history pagination limit reached before the requested week was covered');
  const unique = [...new Map(rows.sort((a,b)=>a.time-b.time).map(c=>[c.time,c])).values()];
  if (unique.length < 500) throw new Error(`Coinbase returned only ${unique.length} minute candles; one-week coverage was not established`);
  let gapCount = 0;
  for (let i=1;i<unique.length;i++) if (unique[i].time-unique[i-1].time > 90) gapCount++;
  return {
    candles: unique,
    source: 'Coinbase Exchange public spot candles (1 minute)',
    requestedFrom: Math.floor(start/1000),
    requestedTo: Math.floor(end/1000),
    pages,
    gapCount,
  };
}
