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
 const recent=window.slice(-30),base=recent.slice(0,-1),baseHigh=Math.max(...base.map(x=>x.high)),baseLow=Math.min(...base.map(x=>x.low));
 const baseAvgVol=mean(base.map(x=>x.volume)),baseAvgSpread=mean(base.map(x=>x.high-x.low));
 const stopAction=last.volume>baseAvgVol*1.5&&(last.high-last.low)>baseAvgSpread*1.35;
 const rangeTight=(baseHigh-baseLow)/mean(base.map(x=>x.close))<0.045;
 const springCandidate=last.low<baseLow&&last.close>baseLow,utadCandidate=last.high>baseHigh&&last.close<baseHigh;
 const breakout=(last.close>baseHigh||last.close<baseLow)&&last.volume>baseAvgVol*1.25;
 let substage='B · Trading-range development',substageDetail='Recent candles are contained in a broad range; accumulation/distribution is not confirmed.';
 if(breakout){substage='E · Possible range exit';substageDetail='Latest close is outside the prior range with elevated volume. Follow-through is needed to distinguish a genuine transition from a failed break.';}
 else if(springCandidate||utadCandidate){substage='C · Possible test / spring / UTAD';substageDetail='A recent range-boundary sweep reclaimed into the range. This is a candidate event, not proof of a Wyckoff campaign.';}
 else if(stopAction){substage='A · Possible stopping action';substageDetail='A high-volume, wide-spread candle may indicate stopping activity. One candle cannot establish a stopping climax.';}
 else if(rangeTight&&nearLow<0.55){substage='B · Possible cause-building range';substageDetail='A relatively tight trading range is present; repeated tests and directional evidence are still required.';}
 else if((change>0&&nearHigh>0.65)||(change<0&&nearLow<0.35)){substage='D · Possible sign of strength / weakness';substageDetail='Price has moved toward a range edge after a directional sample move. A clear SOS/SOW and successful backup/test are not established.';}
 out.push({name:'Wyckoff sub-phase A–E candidate',value:substage,detail:substageDetail+' The phase is heuristic and may change as new candles arrive.',confidence:'Low'});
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
   const extensions=[1.618,2.618,4.236],nearest=extensions.reduce((best,x)=>Math.abs(x-ratio)<Math.abs(best-ratio)?x:best,extensions[0]);waveDetail=`Wave 3 / Wave 1 = ${fmt(ratio,2)}× (nearest common extension: ${nearest.toFixed(3)}×); reference extensions are 1.618×, 2.618× and 4.236×. Wave 2 retracement = ${fmt(ret2,1)}%; Wave 4 retracement = ${fmt(ret4,1)}%. Structural checks: Wave 3 longest ${rule1?'passes':'not met'}, Wave 2 origin ${rule2?'holds':'not met'}, Wave 4 overlap check ${rule3?'passes':'not met'}. This is a candidate count, not a definitive Elliott label.`;
   waveConf=rule1&&rule2&&rule3?'Medium':'Low';
  }
 }
 out.push({name:'Impulse wave count (1–5)',value:waveText,detail:waveDetail,confidence:waveConf});
 const harmonicPivots=pp.slice(-5);
 let harmonicName='No harmonic ratio match',harmonicDetail='Need five alternating confirmed pivots X–A–B–C–D. Ratios are approximate and should be checked against the chart.';
 if(harmonicPivots.length===5){
  const [x,a,b,cc,d]=harmonicPivots;
  const xa=Math.abs(a.price-x.price),ab=Math.abs(b.price-a.price),bc=Math.abs(cc.price-b.price),cd=Math.abs(d.price-cc.price),ad=Math.abs(d.price-a.price);
  const rAB=ab/(xa||1),rBC=bc/(ab||1),rCD=cd/(bc||1),rAD=ad/(xa||1);
  const near=(v:number,target:number,tol=.12)=>Math.abs(v-target)<=tol;
  const inRange=(v:number,min:number,max:number)=>v>=min&&v<=max;
  if(near(rAB,.618,.10)&&inRange(rBC,.382,.886)&&inRange(rCD,1.272,1.618)&&near(rAD,.786,.12))harmonicName='Possible Gartley';
  else if(inRange(rAB,.382,.5)&&inRange(rBC,.382,.886)&&inRange(rCD,1.618,2.618)&&near(rAD,.886,.12))harmonicName='Possible Bat';
  else if(near(rAB,.786,.10)&&inRange(rBC,.382,.886)&&inRange(rCD,1.618,2.618)&&inRange(rAD,1.20,1.40))harmonicName='Possible Butterfly';
  else if(inRange(rAB,.382,.618)&&inRange(rBC,.382,.886)&&inRange(rCD,2.24,3.618)&&near(rAD,1.618,.18))harmonicName='Possible Crab';
  harmonicDetail=`XABCD ratios: AB/XA ${fmt(rAB,3)}, BC/AB ${fmt(rBC,3)}, CD/BC ${fmt(rCD,3)}, AD/XA ${fmt(rAD,3)}. Pattern family is only a candidate; pivot selection and ratio tolerance can change the label.`;
 }
 out.push({name:'Harmonic pattern candidate',value:harmonicName,detail:harmonicDetail,confidence:harmonicName.startsWith('Possible')?'Low':'Low'});
 const alternate=pp.slice(-7,-1);
 let alternateValue='No separate alternate count',alternateDetail='An earlier six-pivot window did not meet the basic alternating impulse structure.';
 if(alternate.length===6){
  const bull=alternate[0].kind==='L'&&alternate[1].kind==='H'&&alternate[2].kind==='L'&&alternate[3].kind==='H'&&alternate[4].kind==='L'&&alternate[5].kind==='H';
  const bear=alternate[0].kind==='H'&&alternate[1].kind==='L'&&alternate[2].kind==='H'&&alternate[3].kind==='L'&&alternate[4].kind==='H'&&alternate[5].kind==='L';
  if(bull||bear){alternateValue=(bull?'Bullish':'Bearish')+' earlier impulse candidate';alternateDetail='Alternative count uses the previous six confirmed alternating pivots, one swing earlier than the primary count. It is retained as a competing interpretation, not a confirmation.';}
 }
 out.push({name:'Alternative Elliott count',value:alternateValue,detail:alternateDetail,confidence:'Low'});
 const abc=tail.length>=4&&tail.slice(-4).every((x,i,a)=>i===0||x.kind!==a[i-1].kind);
 out.push({name:'Corrective A–B–C candidate',value:abc?'Three-leg swing sequence':'Not detected',detail:'A–B–C is only flagged when four alternating pivots are present; the sequence may also be ordinary noise or part of a larger-degree pattern. Zigzags, flats and triangles require additional structural rules.',confidence:'Low'});
 return out;
}
