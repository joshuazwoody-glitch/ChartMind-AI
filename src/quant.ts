import type { Candle } from './analysis';
import { ema, rsi } from './analysis';

export type QuantSnapshot = {
  atr: number; atrPct: number; vwap: number; poc: number; vah: number; val: number;
  volumeRatio: number; bollingerUpper: number; bollingerMiddle: number; bollingerLower: number;
  trendStrength: number; score: number; factors: string[]; warnings: string[];
  patterns: string[];
};
export type BacktestTrade = { entryTime:number; exitTime:number; entry:number; exit:number; pnlPct:number; pnl:number };
export type BacktestResult = { startEquity:number; endEquity:number; totalReturn:number; buyHoldReturn:number; maxDrawdown:number; winRate:number; trades:number; profitFactor:number; avgTrade:number; feesPaid:number; sharpeRatio:number; riskReward:number; equityCurve:number[]; history:BacktestTrade[] };

const mean=(x:number[])=>x.length?x.reduce((a,b)=>a+b,0)/x.length:0;
const std=(x:number[])=>{const m=mean(x);return Math.sqrt(mean(x.map(v=>(v-m)**2)));};
const round=(n:number,d=2)=>Number(n.toFixed(d));
export function quantSnapshot(c:Candle[]):QuantSnapshot {
  const last=c.at(-1)!; const closes=c.map(x=>x.close); const recent=c.slice(-20);
  const tr=c.map((x,i)=>i===0?x.high-x.low:Math.max(x.high-x.low,Math.abs(x.high-c[i-1].close),Math.abs(x.low-c[i-1].close)));
  const atr=mean(tr.slice(-14)); const mid=mean(closes.slice(-20)); const sd=std(closes.slice(-20));
  const totalVol=recent.reduce((s,x)=>s+x.volume,0); const vwap=totalVol?recent.reduce((s,x)=>s+((x.high+x.low+x.close)/3)*x.volume,0)/totalVol:last.close;
  const bins=24, lo=Math.min(...recent.map(x=>x.low)), hi=Math.max(...recent.map(x=>x.high)), step=(hi-lo||last.close*.001)/bins;
  const profile=Array(bins).fill(0) as number[];
  recent.forEach(x=>{const typical=(x.high+x.low+x.close)/3;const k=Math.max(0,Math.min(bins-1,Math.floor((typical-lo)/step)));profile[k]+=x.volume;});
  const pocIndex=profile.indexOf(Math.max(...profile)); const poc=lo+(pocIndex+.5)*step;
  const target=totalVol*.70; let accumulated=profile[pocIndex], left=pocIndex-1,right=pocIndex+1;
  while(accumulated<target&&(left>=0||right<bins)){if(left<0){accumulated+=profile[right++];}else if(right>=bins){accumulated+=profile[left--];}else if(profile[left]>=profile[right])accumulated+=profile[left--];else accumulated+=profile[right++];}
  const val=lo+(Math.max(0,left+1))*step, vah=lo+(Math.min(bins,right))*step;
  const avgVol=mean(c.slice(-51,-1).map(x=>x.volume)); const volumeRatio=avgVol?last.volume/avgVol:1;
  const e20=ema(closes,20).at(-1)??last.close,e50=ema(closes,50).at(-1)??last.close;
  const r=rsi(closes); const mac=ema(closes,12).at(-1)!-ema(closes,26).at(-1)!;
  const macPrev=ema(closes.slice(0,-1),12).at(-1)!-ema(closes.slice(0,-1),26).at(-1)!;
  const factors:string[]=[]; const warnings:string[]=[];
  if(last.close>e20&&e20>e50)factors.push('Bullish EMA alignment'); else if(last.close<e20&&e20<e50)factors.push('Bearish EMA alignment'); else warnings.push('Moving averages are mixed');
  if(last.close>vwap)factors.push('Price above rolling VWAP'); else warnings.push('Price below rolling VWAP');
  if(mac>macPrev)factors.push('MACD momentum improving'); else warnings.push('MACD momentum fading');
  if(r>=50&&r<=68)factors.push('RSI supports positive momentum'); else if(r>75||r<25)warnings.push('RSI is at an extreme');
  if(volumeRatio>1.5)factors.push('Unusually high volume'); else warnings.push('No strong volume expansion');
  if(last.close>=val&&last.close<=vah)factors.push('Price inside 70% value area'); else warnings.push('Price outside recent value area');
  const highs=c.slice(-30,-1).map(x=>x.high),lows=c.slice(-30,-1).map(x=>x.low);
  const patterns:string[]=[];
  if(last.close>Math.max(...highs))patterns.push('Potential range breakout');
  if(last.close<Math.min(...lows))patterns.push('Potential range breakdown');
  const priorHigh=Math.max(...c.slice(-12,-6).map(x=>x.high)),recentHigh=Math.max(...c.slice(-6,-1).map(x=>x.high));
  const priorLow=Math.min(...c.slice(-12,-6).map(x=>x.low)),recentLow=Math.min(...c.slice(-6,-1).map(x=>x.low));
  if(Math.abs(priorHigh-recentHigh)/last.close<.003)patterns.push('Possible double-top area (needs confirmation)');
  if(Math.abs(priorLow-recentLow)/last.close<.003)patterns.push('Possible double-bottom area (needs confirmation)');
  const prev=c.at(-2)??last;
  const body=Math.abs(last.close-last.open),upperWick=last.high-Math.max(last.open,last.close),lowerWick=Math.min(last.open,last.close)-last.low;
  if(last.close>last.open&&prev.close<prev.open&&last.open<=prev.close&&last.close>=prev.open)patterns.push('Bullish engulfing candle candidate');
  if(last.close<last.open&&prev.close>prev.open&&last.open>=prev.close&&last.close<=prev.open)patterns.push('Bearish engulfing candle candidate');
  if(body>0&&lowerWick>=body*2&&upperWick<=body)patterns.push('Hammer-shaped candle candidate');
  if(body>0&&upperWick>=body*2&&lowerWick<=body)patterns.push('Shooting-star-shaped candle candidate');
  if(last.high<prev.high&&last.low>prev.low)patterns.push('Inside bar / range compression');
  const lastThree=c.slice(-3);
  if(lastThree.length===3&&lastThree.every(x=>x.close>x.open))patterns.push('Three rising candles');
  if(lastThree.length===3&&lastThree.every(x=>x.close<x.open))patterns.push('Three falling candles');
  const regressionSlope=(values:number[])=>{const n=values.length,xMean=(n-1)/2,yMean=mean(values);let numerator=0,denominator=0;values.forEach((v,i)=>{numerator+=(i-xMean)*(v-yMean);denominator+=(i-xMean)**2;});return denominator?numerator/denominator:0;};
  const highs30=c.slice(-20).map(x=>x.high),lows30=c.slice(-20).map(x=>x.low);
  const highSlope=regressionSlope(highs30)/last.close,lowSlope=regressionSlope(lows30)/last.close;
  if(highSlope<-.0002&&lowSlope>.0002)patterns.push('Possible symmetrical triangle compression');
  else if(Math.abs(highSlope)<.00015&&lowSlope>.0002)patterns.push('Possible ascending triangle');
  else if(highSlope<-.0002&&Math.abs(lowSlope)<.00015)patterns.push('Possible descending triangle');
  const pivotHighs:{price:number;index:number}[]=[],pivotLows:{price:number;index:number}[]=[];
  for(let i=Math.max(2,c.length-35);i<c.length-2;i++){
    const slice=c.slice(i-2,i+3);
    if(slice.every((x,j)=>j===2||c[i].high>=x.high))pivotHighs.push({price:c[i].high,index:i});
    if(slice.every((x,j)=>j===2||c[i].low<=x.low))pivotLows.push({price:c[i].low,index:i});
  }
  const hs=pivotHighs.slice(-3),ils=pivotLows.slice(-3);
  if(hs.length===3&&hs[1].price>hs[0].price*1.015&&hs[1].price>hs[2].price*1.015&&Math.abs(hs[0].price-hs[2].price)/hs[1].price<.025)patterns.push('Possible head-and-shoulders top');
  if(ils.length===3&&ils[1].price<ils[0].price*.985&&ils[1].price<ils[2].price*.985&&Math.abs(ils[0].price-ils[2].price)/ils[1].price<.025)patterns.push('Possible inverse head-and-shoulders');
  return {atr,atrPct:atr/last.close*100,vwap,poc,vah,val,volumeRatio,bollingerUpper:mid+2*sd,bollingerMiddle:mid,bollingerLower:mid-2*sd,trendStrength:round(Math.abs(e20-e50)/last.close*100,3),score:Math.round(factors.length/6*100),factors,warnings,patterns};
}

// Educational long-only simulation. No live orders, margin, or leverage.
// Research-informed channel breakout / trend-filter rule. Signals use completed candles;
// entries and signal exits are filled on the following candle. Stops are gap-aware.
export function runBacktest(c:Candle[],startingEquity=10000,feePct=0.10,slippagePct=0.05):BacktestResult {
  let equity=startingEquity,peak=equity,maxDd=0,feesPaid=0;
  let position:{time:number;price:number;qty:number;entryFee:number;stop:number;highWater:number}|null=null;
  const history:BacktestTrade[]=[],equityCurve:number[]=[equity];
  const cost=slippagePct/100,feeRate=feePct/100;
  const atrFor=(bars:Candle[])=>{
    const trs=bars.map((bar,j)=>j===0?bar.high-bar.low:Math.max(bar.high-bar.low,Math.abs(bar.high-bars[j-1].close),Math.abs(bar.low-bars[j-1].close)));
    return mean(trs.slice(-14));
  };
  const closePosition=(rawFill:number,time:number)=>{
    if(!position)return;
    const fill=rawFill*(1-cost);
    const gross=(fill-position.price)*position.qty;
    const exitFee=fill*position.qty*feeRate;
    const pnl=gross-exitFee-position.entryFee;
    feesPaid+=exitFee;equity+=pnl;
    history.push({entryTime:position.time,exitTime:time,entry:position.price,exit:fill,pnlPct:pnl/(position.price*position.qty)*100,pnl});
    position=null;
  };
  for(let i=60;i<c.length-1;i++){
    const prefix=c.slice(0,i+1),last=prefix[prefix.length-1],closes=prefix.map(x=>x.close);
    const trend=mean(closes.slice(-50));
    const priorBreakout=prefix.slice(-41,-1);
    const priorExit=prefix.slice(-11,-1);
    const breakoutHigh=priorBreakout.length?Math.max(...priorBreakout.map(x=>x.high)):Infinity;
    const exitLow=priorExit.length?Math.min(...priorExit.map(x=>x.low)):-Infinity;
    const atr=atrFor(prefix),next=c[i+1];
    const entrySignal=last.close>breakoutHigh&&last.close>trend&&atr>0;
    const exitSignal=last.close<exitLow||last.close<trend;

    if(position){
      // A gap through the stop receives the worse next-open fill.
      if(next.open<=position.stop)closePosition(next.open,next.time);
      else if(exitSignal)closePosition(next.open,next.time);
      else if(next.low<=position.stop)closePosition(position.stop,next.time);
      else {
        position.highWater=Math.max(position.highWater,next.high);
        // Update the trailing stop after this candle; it applies from the next candle.
        position.stop=Math.max(position.stop,position.highWater-2.5*atr);
      }
    } else if(entrySignal){
      const fill=next.open*(1+cost);
      const stopDistance=Math.max(2.5*atr,fill*0.005);
      const riskBudget=equity*0.01;
      const riskSizedQty=riskBudget/stopDistance;
      const exposureLimitedQty=equity*0.95/fill;
      const qty=Math.min(riskSizedQty,exposureLimitedQty);
      if(Number.isFinite(qty)&&qty>0){
        const entryFee=fill*qty*feeRate;
        feesPaid+=entryFee;
        position={time:next.time,price:fill,qty,entryFee,stop:fill-stopDistance,highWater:next.high};
        // Include stop-outs on the entry candle instead of silently skipping them.
        if(next.low<=position.stop)closePosition(position.stop,next.time);
      }
    }

    const marked=position?equity-position.entryFee+(next.close-position.price)*position.qty:equity;
    peak=Math.max(peak,marked);
    maxDd=Math.max(maxDd,peak>0?(peak-marked)/peak*100:0);
    equityCurve.push(marked);
  }
  if(position){
    const last=c[c.length-1];
    closePosition(last.close,last.time);
    equityCurve[equityCurve.length-1]=equity;
    peak=Math.max(peak,equity);
    maxDd=Math.max(maxDd,peak>0?(peak-equity)/peak*100:0);
  }
  const wins=history.filter(t=>t.pnl>0),grossWin=wins.reduce((s,t)=>s+t.pnl,0);
  const grossLoss=Math.abs(history.filter(t=>t.pnl<0).reduce((s,t)=>s+t.pnl,0));
  const avgWin=mean(wins.map(t=>t.pnlPct));
  const losses=history.filter(t=>t.pnl<0),avgLoss=Math.abs(mean(losses.map(t=>t.pnlPct)));
  const curveReturns=equityCurve.slice(1).map((v,i)=>v/(equityCurve[i]||1)-1);
  const curveMean=mean(curveReturns),curveStd=std(curveReturns);
  const sharpeRatio=curveStd?curveMean/curveStd:0,riskReward=avgLoss?avgWin/avgLoss:0;
  return {startEquity:startingEquity,endEquity:equity,totalReturn:(equity/startingEquity-1)*100,buyHoldReturn:c.length?(c.at(-1)!.close/c[0].close-1)*100:0,maxDrawdown:maxDd,winRate:history.length?wins.length/history.length*100:0,trades:history.length,profitFactor:grossLoss?grossWin/grossLoss:grossWin?Infinity:0,avgTrade:history.length?history.reduce((s,t)=>s+t.pnlPct,0)/history.length:0,feesPaid,sharpeRatio,riskReward,equityCurve,history};
}


// Experimental high-activity paper simulator for intraday candles.
// Linear-time implementation: suitable for large minute-candle histories.
// Signals use completed bars; fills occur on the following bar.
// Long-only, no leverage, and never submits orders.
export function runIntradayPaperBacktest(c:Candle[],startingEquity=100,feePct=0.10,slippagePct=0.05):BacktestResult {
  let equity=startingEquity,peak=equity,maxDd=0,feesPaid=0;
  let position:{time:number;price:number;qty:number;entryFee:number;stop:number;target:number}|null=null;
  const history:BacktestTrade[]=[],equityCurve:number[]=[equity];
  const fee=feePct/100,slip=slippagePct/100;
  const avg=(v:number[])=>v.length?v.reduce((a,b)=>a+b,0)/v.length:0;
  const fastAlpha=2/6,slowAlpha=2/14;
  let fast=0,slow=0,atrSum=0,atrCount=0;
  const trWindow=new Array<number>(14).fill(0);
  const close=(raw:number,time:number)=>{
    if(!position)return;
    const fill=raw*(1-slip),exitFee=fill*position.qty*fee;
    const pnl=(fill-position.price)*position.qty-exitFee-position.entryFee;
    feesPaid+=exitFee;equity+=pnl;
    history.push({entryTime:position.time,exitTime:time,entry:position.price,exit:fill,pnlPct:pnl/(position.price*position.qty)*100,pnl});
    position=null;
  };
  for(let i=0;i<c.length-1;i++){
    const bar=c[i],priorClose=i?c[i-1].close:bar.close;
    const tr=Math.max(bar.high-bar.low,Math.abs(bar.high-priorClose),Math.abs(bar.low-priorClose));
    const slot=i%14;
    if(atrCount===14)atrSum-=trWindow[slot];else atrCount++;
    trWindow[slot]=tr;atrSum+=tr;
    const volatility=atrCount===14?atrSum/14:0;
    const prevFast=fast,prevSlow=slow;
    if(i===0){fast=bar.close;slow=bar.close;}
    else {fast=bar.close*fastAlpha+fast*(1-fastAlpha);slow=bar.close*slowAlpha+slow*(1-slowAlpha);}
    const crossUp=i>=30&&prevFast<=prevSlow&&fast>slow;
    const crossDown=i>=30&&prevFast>=prevSlow&&fast<slow;
    if(i>=30){
      const next=c[i+1];
      if(position){
        // Conservative ordering: if stop and target are both touched, assume stop first.
        if(next.open<=position.stop)close(next.open,next.time);
        else if(next.low<=position.stop)close(position.stop,next.time);
        else if(next.high>=position.target)close(position.target,next.time);
        else if(crossDown)close(next.open,next.time);
      } else if(crossUp&&volatility>0){
        const fill=next.open*(1+slip),distance=Math.max(volatility*1.5,fill*0.001);
        const qty=Math.min((equity*0.005)/distance,(equity*0.5)/fill);
        if(Number.isFinite(qty)&&qty>0){
          const entryFee=fill*qty*fee;feesPaid+=entryFee;
          position={time:next.time,price:fill,qty,entryFee,stop:fill-distance,target:fill+distance*1.5};
          if(next.low<=position.stop)close(position.stop,next.time);
        }
      }
      const marked=position?equity-position.entryFee+(next.close-position.price)*position.qty:equity;
      peak=Math.max(peak,marked);maxDd=Math.max(maxDd,peak>0?(peak-marked)/peak*100:0);
      equityCurve.push(marked);
    }
  }
  if(position){const last=c[c.length-1];close(last.close,last.time);equityCurve[equityCurve.length-1]=equity;}
  const wins=history.filter(t=>t.pnl>0),grossWin=wins.reduce((s,t)=>s+t.pnl,0),grossLoss=Math.abs(history.filter(t=>t.pnl<0).reduce((s,t)=>s+t.pnl,0));
  const avgWin=avg(wins.map(t=>t.pnlPct)),losses=history.filter(t=>t.pnl<0),avgLoss=Math.abs(avg(losses.map(t=>t.pnlPct)));
  const changes=equityCurve.slice(1).map((v,i)=>v/(equityCurve[i]||1)-1),m=avg(changes),sd=Math.sqrt(avg(changes.map(x=>(x-m)**2)));
  return {startEquity:startingEquity,endEquity:equity,totalReturn:(equity/startingEquity-1)*100,buyHoldReturn:c.length?(c.at(-1)!.close/c[0].close-1)*100:0,maxDrawdown:maxDd,winRate:history.length?wins.length/history.length*100:0,trades:history.length,profitFactor:grossLoss?grossWin/grossLoss:grossWin?Infinity:0,avgTrade:history.length?avg(history.map(t=>t.pnlPct)):0,feesPaid,sharpeRatio:sd?m/sd:0,riskReward:avgLoss?avgWin/avgLoss:0,equityCurve,history};
}
