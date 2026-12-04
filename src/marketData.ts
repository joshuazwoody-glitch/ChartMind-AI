import type { Candle } from './analysis';

export type MarketLoad = { candles: Candle[]; source: string; live: boolean };

const intervalMap: Record<string, string> = {
  '1m': '1m', '5m': '5m', '15m': '15m', '1h': '1h',
  '4h': '4h', '1D': '1d', '1W': '1w',
};
const krakenIntervals: Record<string, number> = {
  '1m': 1, '5m': 5, '15m': 15, '1h': 60, '4h': 240, '1D': 1440, '1W': 10080,
};
const krakenPairs: Record<string, string> = {
  BTCUSD: 'XBTUSD', ETHUSD: 'ETHUSD', XRPUSD: 'XRPUSD', SOLUSD: 'SOLUSD',
};
const binancePairs: Record<string, string> = {
  BTCUSD: 'BTCUSDT', ETHUSD: 'ETHUSDT', XRPUSD: 'XRPUSDT', SOLUSD: 'SOLUSDT',
};

export function validateCandles(rows: Candle[]): Candle[] {
  return rows.filter(c =>
    Number.isFinite(c.time) && Number.isFinite(c.open) && Number.isFinite(c.high) &&
    Number.isFinite(c.low) && Number.isFinite(c.close) && Number.isFinite(c.volume) &&
    c.time > 0 && c.volume >= 0 &&
    c.high >= Math.max(c.open, c.close, c.low) && c.low <= Math.min(c.open, c.close, c.high) &&
    c.close > 0
  ).sort((a, b) => a.time - b.time).filter((c, i, all) => i === 0 || c.time > all[i - 1].time);
}

export function parseKrakenOhlc(body: any): Candle[] {
  if (body?.error?.length) throw new Error(body.error.join(', '));
  const key = Object.keys(body?.result ?? {}).find(k => k !== 'last');
  if (!key || !Array.isArray(body.result[key])) throw new Error('Kraken returned no OHLC rows');
  return validateCandles((body.result[key] as unknown[][]).filter(r=>Array.isArray(r)&&r.length>=7).map(r=>({
    time:Number(r[0]),open:Number(r[1]),high:Number(r[2]),low:Number(r[3]),close:Number(r[4]),volume:Number(r[6]),
  })));
}

export function parseBinanceKlines(rows: unknown): Candle[] {
  if (!Array.isArray(rows)) throw new Error('Binance returned an invalid response');
  return validateCandles(rows.filter((r):r is unknown[]=>Array.isArray(r)&&r.length>=6).map(r=>({
    time:Math.floor(Number(r[0])/1000),open:Number(r[1]),high:Number(r[2]),low:Number(r[3]),
    close:Number(r[4]),volume:Number(r[5]),
  })));
}

async function fetchKraken(symbol: string, timeframe: string): Promise<Candle[]> {
  const pair = krakenPairs[symbol];
  if (!pair) throw new Error('Unsupported Kraken pair');
  const url = new URL('https://api.kraken.com/0/public/OHLC');
  url.searchParams.set('pair', pair);
  url.searchParams.set('interval', String(krakenIntervals[timeframe] ?? 60));
  const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error(`Kraken HTTP ${response.status}`);
  return parseKrakenOhlc(await response.json()).slice(-500);
}

async function fetchBinance(symbol: string, timeframe: string): Promise<Candle[]> {
  const pair = binancePairs[symbol];
  if (!pair) throw new Error('Unsupported Binance pair');
  const url = new URL('https://api.binance.com/api/v3/klines');
  url.searchParams.set('symbol', pair);
  url.searchParams.set('interval', intervalMap[timeframe] ?? '1h');
  url.searchParams.set('limit', '500');
  const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error(`Binance HTTP ${response.status}`);
  return parseBinanceKlines(await response.json()).slice(-500);
}

export async function loadPublicMarketData(
  symbol: string,
  timeframe: string,
  demoFallback: () => Candle[],
): Promise<MarketLoad> {
  const failures: string[] = [];
  for (const [name, provider] of [
    ['Kraken public spot', fetchKraken],
    ['Binance public spot (USDT quote)', fetchBinance],
  ] as const) {
    try {
      const candles = await provider(symbol, timeframe);
      if (candles.length < 30) throw new Error('Insufficient historical candles');
      return { candles, source: name, live: true };
    } catch (error) {
      failures.push(error instanceof Error ? error.message : 'Unknown feed error');
    }
  }
  console.warn('Public market feeds unavailable:', failures);
  return {
    candles: demoFallback(),
    source: 'Synthetic demo · public feeds unavailable',
    live: false,
  };
}

export type TickerQuote = { price: number; source: string; updatedAt: number };

export async function loadPublicTicker(symbol: string): Promise<TickerQuote | null> {
  const krakenPair = krakenPairs[symbol];
  if (krakenPair) {
    try {
      const url = new URL('https://api.kraken.com/0/public/Ticker');
      url.searchParams.set('pair', krakenPair);
      const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error(`Kraken HTTP ${response.status}`);
      const body = await response.json();
      if (body.error?.length) throw new Error(body.error.join(', '));
      const key = Object.keys(body.result ?? {})[0];
      const price = Number(body.result?.[key]?.c?.[0]);
      if (Number.isFinite(price) && price > 0) return { price, source: 'Kraken ticker', updatedAt: Date.now() };
    } catch (error) {
      console.warn('Kraken ticker unavailable:', error);
    }
  }
  const binancePair = binancePairs[symbol];
  if (binancePair) {
    try {
      const url = new URL('https://api.binance.com/api/v3/ticker/price');
      url.searchParams.set('symbol', binancePair);
      const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error(`Binance HTTP ${response.status}`);
      const body = await response.json();
      const price = Number(body.price);
      if (Number.isFinite(price) && price > 0) return { price, source: 'Binance ticker (USDT quote)', updatedAt: Date.now() };
    } catch (error) {
      console.warn('Binance ticker unavailable:', error);
    }
  }
  return null;
}
