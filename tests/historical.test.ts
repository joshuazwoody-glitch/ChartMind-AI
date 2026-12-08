import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchFiveYearDailyHistory } from '../server/historical';

test('historical importer paginates beyond the old 500-candle ceiling', async () => {
  const start = Date.UTC(2021, 0, 1);
  const now = Date.UTC(2026, 0, 1);
  let calls = 0;
  const fakeFetch: typeof fetch = async (input) => {
    calls++;
    const url = new URL(String(input));
    assert.equal(url.searchParams.get('interval'), '1d');
    assert.equal(url.searchParams.get('limit'), '1000');
    const cursor = Number(url.searchParams.get('startTime'));
    const rows = Array.from({length: calls === 1 ? 1000 : 826}, (_,i) => {
      const t = cursor + i * 86400000;
      return [t,'100','102','99','101','12'];
    });
    return new Response(JSON.stringify(rows), {status:200,headers:{'Content-Type':'application/json'}});
  };
  const result = await fetchFiveYearDailyHistory('XRPUSD', 5, fakeFetch, now);
  assert.equal(calls, 2);
  assert.equal(result.candles.length, 1826);
  assert.equal(result.source, 'Binance.US public spot klines (daily)');
});

test('historical importer rejects unsupported pairs and invalid year ranges', async () => {
  await assert.rejects(() => fetchFiveYearDailyHistory('DOGEUSD',5,fetch,Date.now()), /Unsupported symbol/);
  await assert.rejects(() => fetchFiveYearDailyHistory('XRPUSD',6,fetch,Date.now()), /Years must/);
});
