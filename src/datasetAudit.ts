import type { Candle } from './analysis';
import { auditHistoryCoverage, type HistoryCoverage } from './backtestValidation';
import { validateCandles } from './marketData';

export type DatasetManifest = {
  provider: string; symbol: string; timeframe: string; retrievedAt: string;
  firstTime: number; lastTime: number; candleCount: number; rawRowCount: number;
  intervalSeconds: number | null; fingerprint: string; coverage: HistoryCoverage; warnings: string[];
};
export type ChronologicalSplit = { train:Candle[]; validation:Candle[]; holdout:Candle[]; trainEnd:number|null; validationEnd:number|null; holdoutStart:number|null };

/** Small deterministic checksum for change detection, not a cryptographic signature. */
export function fingerprintCandles(rows:Candle[]):string {
  let hash=2166136261;
  for(const c of [...rows].sort((a,b)=>a.time-b.time)){
    const row=[c.time,c.open,c.high,c.low,c.close,c.volume].join('|')+'\n';
    for(let i=0;i<row.length;i++){hash^=row.charCodeAt(i);hash=Math.imul(hash,16777619);}
  }
  return (hash>>>0).toString(16).padStart(8,'0');
}

export function createDatasetManifest(input:{rows:Candle[];provider:string;symbol:string;timeframe:string;retrievedAt?:string;intervalSeconds?:number}):DatasetManifest {
  const coverage=auditHistoryCoverage(input.rows,5,input.intervalSeconds);
  const rows=validateCandles(input.rows);
  const warnings:string[]=[];
  if(coverage.invalidCount)warnings.push(`${coverage.invalidCount} invalid rows rejected by coverage audit`);
  if(coverage.duplicateOrOutOfOrderCount)warnings.push(`${coverage.duplicateOrOutOfOrderCount} duplicate/out-of-order rows detected`);
  if(coverage.gapCount)warnings.push(`${coverage.gapCount} interval gaps detected`);
  if(!coverage.sufficient)warnings.push('Less than five calendar years of observations');
  if(!input.provider.trim())warnings.push('Provider is not specified');
  if(!input.symbol.trim())warnings.push('Symbol is not specified');
  if(!input.timeframe.trim())warnings.push('Timeframe is not specified');
  return {
    provider:input.provider,symbol:input.symbol,timeframe:input.timeframe,
    retrievedAt:input.retrievedAt??new Date().toISOString(),
    firstTime:rows[0]?.time??0,lastTime:rows.at(-1)?.time??0,candleCount:rows.length,
    rawRowCount:input.rows.length,intervalSeconds:input.intervalSeconds??null,
    fingerprint:fingerprintCandles(rows),coverage,warnings,
  };
}

/** Splits only normalized valid unique candles; never shuffles time-series data. */
export function splitChronologically(rows:Candle[],trainFraction=.60,validationFraction=.20):ChronologicalSplit {
  if(!(trainFraction>0&&validationFraction>0&&trainFraction+validationFraction<1))throw new Error('Train and validation fractions must be positive and sum to less than 1');
  const ordered=validateCandles(rows);
  const trainEndIndex=Math.floor(ordered.length*trainFraction);
  const validationEndIndex=Math.floor(ordered.length*(trainFraction+validationFraction));
  return {
    train:ordered.slice(0,trainEndIndex),validation:ordered.slice(trainEndIndex,validationEndIndex),holdout:ordered.slice(validationEndIndex),
    trainEnd:ordered[trainEndIndex-1]?.time??null,validationEnd:ordered[validationEndIndex-1]?.time??null,holdoutStart:ordered[validationEndIndex]?.time??null,
  };
}
