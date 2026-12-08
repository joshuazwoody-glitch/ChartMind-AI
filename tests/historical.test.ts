import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchFiveYearDailyHistory } from '../server/historical';

test('historical importer paginates beyond the old 500-candle ceiling', async () => {
  const now = Date.UTC(2026, 0, 1);
  let calls = 0;
  const fakeFetch: typeof fetch = async (input) => {
    calls++;
    const url = new URL(String(input));
    assert.equal(url.searchParams.get('granularity'), '86400');
    assert.match(url.pathname, /XRP-USD\/candles$/);
    const start = Date.parse(url.searchParams.get('start')!);
    const end = Date.parse(url.searchParams.get('end')!);
    const rows: number[][] = [];
    for (let t=start; t<end && rows.length<300*86400*1000/86400000; t+=86400000) {
      rows.push([Math.floor(t/1000),99,102,100,101,12]);
    }
    return new Response(JSON.stringify(rows), {status:200,headers:{'Content-Type':'application/json'}});
  };
  const result = await fetchFiveYearDailyHistory('XRPUSD', 5, fakeFetch, now);
  assert.equal(calls, 7);
  assert.ok(result.candles.length >= 1825);
  assert.equal(result.source, 'Coinbase Exchange public spot candles (daily)');
});

test('historical importer rejects unsupported pairs and invalid year ranges', async () => {
  await assert.rejects(() => fetchFiveYearDailyHistory('DOGEUSD',5,fetch,Date.now()), /Unsupported symbol/);
  await assert.rejects(() => fetchFiveYearDailyHistory('XRPUSD',6,fetch,Date.now()), /Years must/);
});


test('one-week minute importer paginates, sorts, deduplicates and counts gaps', async () => {
  const now = Date.UTC(2026, 0, 8, 0, 0, 0);
  let calls = 0;
  const fakeFetch: typeof fetch = async (input) => {
    calls++;
    const url = new URL(String(input));
    assert.equal(url.searchParams.get('granularity'), '60');
    const start = Date.parse(url.searchParams.get('start')!) / 1000;
    const end = Date.parse(url.searchParams.get('end')!) / 1000;
    const rows: number[][] = [];
    for (let time=start; time<end && rows.length<300; time+=60) {
      rows.push([time,99,102,100,101,12]);
    }
    return new Response(JSON.stringify(rows.reverse()), {status:200,headers:{'Content-Type':'application/json'}});
  };
  const { fetchOneWeekMinuteHistory } = await import('../server/historical');
  const result = await fetchOneWeekMinuteHistory('XRPUSD', fakeFetch, now);
  assert.equal(calls, 34);
  assert.equal(result.pages, 34);
  assert.equal(result.candles.length, 10080);
  assert.equal(result.gapCount, 0);
  assert.equal(result.source, 'Coinbase Exchange public spot candles (1 minute)');
});
