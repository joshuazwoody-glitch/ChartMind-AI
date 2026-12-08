import test from 'node:test';
import assert from 'node:assert/strict';
import { quantSnapshot, runBacktest } from '../src/quant';
import { calculateVolumeProfile, detectStructure, detectFairValueGaps, detectLiquidityLevels } from '../src/marketStructure';
import type { Candle } from '../src/analysis';

function sampleCandles(count=120): Candle[] {
  return Array.from({length:count},(_,i)=>{
    const base=100+i*0.2+Math.sin(i/4)*2;
    const open=base-Math.sin(i/3)*0.5;
    const close=base+Math.sin(i/3)*0.5;
    return {time:1700000000+i*60,open,high:Math.max(open,close)+1,low:Math.min(open,close)-1,close,volume:100+(i%7)*10};
  });
}

test('quant snapshot returns bounded score and finite core metrics',()=>{
  const result=quantSnapshot(sampleCandles());
  assert.ok(result.score>=0&&result.score<=100);
  for(const value of [result.atr,result.atrPct,result.vwap,result.poc,result.vah,result.val,result.volumeRatio,result.trendStrength]){
    assert.ok(Number.isFinite(value));
  }
  assert.ok(Array.isArray(result.patterns));
});

test('volume profile conserves candle volume and stays inside the observed range',()=>{
  const candles=sampleCandles();
  const profile=calculateVolumeProfile(candles);
  assert.ok(profile);
  assert.equal(profile!.levels.length,32);
  assert.ok(Math.abs(profile!.totalVolume-candles.reduce((sum,c)=>sum+c.volume,0))<1e-8);
  assert.ok(profile!.poc>=Math.min(...candles.map(c=>c.low)));
  assert.ok(profile!.poc<=Math.max(...candles.map(c=>c.high)));
});

test('structure scanners safely handle short history',()=>{
  const short=sampleCandles(10);
  assert.deepEqual(detectStructure(short),[]);
  assert.deepEqual(detectLiquidityLevels(short),[]);
  assert.ok(Array.isArray(detectFairValueGaps(short)));
});

test('paper backtest returns a finite equity result for a bounded sample',()=>{
  const result=runBacktest(sampleCandles(),5000,0.1,0.05);
  assert.equal(result.startEquity,5000);
  assert.ok(Number.isFinite(result.endEquity));
  assert.ok(Number.isFinite(result.totalReturn));
  assert.ok(Number.isFinite(result.maxDrawdown));
  assert.equal(result.equityCurve.length,65);
  assert.ok(Math.abs(result.equityCurve.at(-1)! - result.endEquity) < 1e-8, 'final equity-curve point must include any forced liquidation costs');
});


test('paper backtest deducts fees once and reports net trade returns',()=>{
  const candles=sampleCandles(180);
  const withCosts=runBacktest(candles,100,0.1,0.05);
  const noCosts=runBacktest(candles,100,0,0);
  assert.ok(withCosts.feesPaid>=0);
  assert.ok(withCosts.endEquity<=noCosts.endEquity);
  for(const trade of withCosts.history) assert.ok(Number.isFinite(trade.pnlPct));
});
