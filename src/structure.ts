import type { Candle } from './analysis';

export type StructureMetric = { name:string; value:string; detail:string; confidence:'Low'|'Medium'|'High' };
const mean=(a:number[])=>a.length?a.reduce((s,x)=>s+x,0)/a.length:0;
const sma=(a:number[],n:number)=>a.length>=n?mean(a.slice(-n)):NaN;
const fmt=(x:number,d=2)=>Number.isFinite(x)?x.toFixed(d):'—';
type Pivot={i:number;price:number;kind:'H'|'L'};
function pivots(c:Candle[],radius=3):Pivot[]{
 const p:Pivot[]=[];
 for(let i=radius;i<c.length-radius;i++){
  const h=c.slice(i-radius,i+radius+1).every((x,j)=>j===radius||c[i].high>=x.high);
  const l=c.slice(i-radius,i+radius+1).every((x,j)=>j===radius||c[i].low<=x.low);
  if(h&&l)continue;
  if(h)p.push({i,price:c[i].high,kind:'H'});
  if(l)p.push({i,price:c[i].low,kind:'L'});
 }
  const alternating: Pivot[] = [];
  for (const point of p) {
    const prev = alternating[alternating.length - 1];
    if (!prev || prev.kind !== point.kind) alternating.push(point);
    else if (point.kind === 'H' ? point.price > prev.price : point.price < prev.price) {
      alternating[alternating.length - 1] = point;
    }
  }
  return alternating;
}
export function analyzeWyckoffElliott(c:Candle[]):StructureMetric[]{
 if(c.length<35)return [{name:'Structure analysis',value:'Need more history',detail:'Load at least 35 candles; longer samples improve swing and phase context.',confidence:'Low'}];
 const out:StructureMetric[]=[],last=c[c.length-1],window=c.slice(-80),hi=Math.max(...window.map(x=>x.high)),lo=Math.min(...window.map(x=>x.low)),range=Math.max(hi-lo,last.close*.000001);
 const start=window[0].close,change=(last.close/start-1)*100,rangePct=range/mean(window.map(x=>x.close))*100;
 const avgVol=mean(window.slice(0,-1).map(x=>x.volume)),rvol=avgVol?last.volume/avgVol:0;
 const avgSpread=mean(window.slice(0,-1).map(x=>x.high-x.low)),spread=last.high-last.low;
 const nearLow=(last.close-lo)/range,nearHigh=(hi-last.close)/range;
 let phase='Unclassified / transition',phaseDetail='The loaded sample does not cleanly match a basic Wyckoff phase.';
 if(Math.abs(change)<Math.max(2,rangePct*.55)&&nearLow<.45){phase='Possible Accumulation';phaseDetail='Sideways range with price in its lower half. Confirm with repeated tests, demand response and a later sign of strength.';}
 else if(change>Math.max(2,rangePct*.45)){phase='Possible Markup';phaseDetail='Net advance across the sample. Check higher highs/lows and whether pullbacks hold prior demand.';}
 else if(Math.abs(change)<Math.max(2,rangePct*.55)&&nearHigh<.45){phase='Possible Distribution';phaseDetail='Sideways range with price in its upper half. Confirm with failed advances, supply and a later sign of weakness.';}
 else if(change< -Math.max(2,rangePct*.45)){phase='Possible Markdown';phaseDetail='Net decline across the sample. Check lower highs/lows and failed recoveries.';}
 out.push({name:'Wyckoff phase (A–E context)',value:phase,detail:phaseDetail+' Phase A–E sub-stages are not assigned without a clearer sequence of stopping action, tests, SOS/SOW and last points of support/supply.',confidence:'Low'});
 const prior=c.slice(-41,-1),res=Math.max(...prior.map(x=>x.high)),sup=Math.min(...prior.map(x=>x.low));
 const spring=last.low<sup&&last.close>sup,utad=last.high>res&&last.close<res;
 out.push({name:'Spring / UTAD',value:spring?'Possible Spring':utad?'Possible UTAD':'Not detected',detail:spring?'Low pierced prior 30-candle support but candle closed back above it. Needs follow-through and volume context.':utad?'High pierced prior 30-candle resistance but candle closed back below it. Needs follow-through and volume context.':'No clear single-candle sweep-and-reclaim at the recent range boundary.',confidence:spring||utad?'Medium':'Low'});
 const sos=last.close>res&&rvol>1.3&&last.close>last.open,sow=last.close<sup&&rvol>1.3&&last.close<last.open;
 out.push({name:'SOS / SOW',value:sos?'Potential SOS':sow?'Potential SOW':'No confirmed event',detail:`Breakout/breakdown check uses prior 30-candle boundary and relative volume ${fmt(rvol,2)}×. A single candle is not institutional-flow proof.`,confidence:sos||sow?'Medium':'Low'});
 const spreadRatio=avgSpread?spread/avgSpread:0,effort= rvol>1.5&&spreadRatio<.65;
 out.push({name:'Effort vs Result (VSA)',value:effort?'High effort / narrow result':rvol>1.5&&spreadRatio>1.5?'High effort / wide result':'No standout anomaly',detail:`Latest volume is ${fmt(rvol,2)}× its baseline while candle spread is ${fmt(spreadRatio,2)}× average. Narrow spread on high volume can suggest absorption, but OHLCV cannot identify who traded or prove intent.`,confidence:effort?'Medium':'Low'});
 const boxSize=Math.max((mean(window.map(x=>x.high-x.low))*.5),last.close*.001),boxCount=Math.max(1,Math.floor(range/boxSize)),pnfTarget=last.close+boxCount*boxSize*(change>=0?1:-1);
 out.push({name:'Point & Figure cause/effect',value:`Range ${boxCount} boxes · ${fmt(boxSize)} per box`,detail:`Illustrative horizontal-count projection: ${fmt(pnfTarget)}. Uses a fixed half-average-range box size and entire 80-candle range; not a true column-by-column P&F chart. Direction is inferred from net sample change.`,confidence:'Low'});
 const pp=pivots(c),tail=pp.slice(-6),ewo=sma(c.map(x=>(x.high+x.low)/2),5)-sma(c.map(x=>(x.high+x.low)/2),35);
 out.push({name:'Elliott Wave Oscillator',value:fmt(ewo,4),detail:'5-period SMA minus 35-period SMA of median price. Momentum context only; it does not independently confirm a wave count.',confidence:c.length>=35?'Medium':'Low'});
 let waveText='Insufficient alternating swing pivots',waveDetail='Need six clean alternating confirmed pivots for a candidate five-leg structure.';
 let waveConf:'Low'|'Medium'|'High'='Low';
 if(tail.length>=6){
  const [a,b,d,e,f,g]=tail;
  const bullish=a.kind==='L'&&b.kind==='H'&&d.kind==='L'&&e.kind==='H'&&f.kind==='L'&&g.kind==='H';
  const bearish=a.kind==='H'&&b.kind==='L'&&d.kind==='H'&&e.kind==='L'&&f.kind==='H'&&g.kind==='L';
  if(bullish||bearish){
   const w1=Math.abs(b.price-a.price),w2=Math.abs(d.price-b.price),w3=Math.abs(e.price-d.price),w4=Math.abs(f.price-e.price),w5=Math.abs(g.price-f.price);
   const ratio=w1?w3/w1:NaN,ret2=w1?w2/w1*100:NaN,ret4=w3?w4/w3*100:NaN;
   const rule1=w3>w1&&w3>w5,rule2=bullish?d.price>a.price:g.price>e.price,rule3=bullish?f.price>b.price:f.price<b.price;
   waveText=(bullish?'Bullish':'Bearish')+' 5-wave candidate';
   waveDetail=`Wave 3 / Wave 1 = ${fmt(ratio,2)}×; Wave 2 retracement = ${fmt(ret2,1)}%; Wave 4 retracement = ${fmt(ret4,1)}%. Structural checks: Wave 3 longest ${rule1?'passes':'not met'}, Wave 2 origin ${rule2?'holds':'not met'}, Wave 4 overlap check ${rule3?'passes':'not met'}. This is a candidate count, not a definitive Elliott label.`;
   waveConf=rule1&&rule2&&rule3?'Medium':'Low';
  }
 }
 out.push({name:'Impulse wave count (1–5)',value:waveText,detail:waveDetail,confidence:waveConf});
 const abc=tail.length>=4&&tail.slice(-4).every((x,i,a)=>i===0||x.kind!==a[i-1].kind);
 out.push({name:'Corrective A–B–C candidate',value:abc?'Three-leg swing sequence':'Not detected',detail:'A–B–C is only flagged when four alternating pivots are present; the sequence may also be ordinary noise or part of a larger-degree pattern. Zigzags, flats and triangles require additional structural rules.',confidence:'Low'});
 return out;
}
