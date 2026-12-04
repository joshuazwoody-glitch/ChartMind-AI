import type { Candle } from './analysis';
import { ema, rsi } from './analysis';

export type IndicatorValue = { name:string; value:string; note:string; group:string };
const avg=(a:number[])=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
const sma=(a:number[],n:number)=>a.map((_,i)=>i+1<n?NaN:avg(a.slice(i+1-n,i+1)));
const wma=(a:number[],n:number)=>a.map((_,i)=>{if(i+1<n)return NaN;const s=a.slice(i+1-n,i+1);return s.reduce((v,x,j)=>v+x*(j+1),0)/(n*(n+1)/2);});
const std=(a:number[])=>{const m=avg(a);return Math.sqrt(avg(a.map(x=>(x-m)**2)));};
const fmt=(v:number,d=3)=>Number.isFinite(v)?v.toFixed(d):'—';
const tr=(c:Candle[],i:number)=>i===0?c[i].high-c[i].low:Math.max(c[i].high-c[i].low,Math.abs(c[i].high-c[i-1].close),Math.abs(c[i].low-c[i-1].close));
export function calculateIndicatorGroups(c:Candle[]):IndicatorValue[] {
 if(c.length<2)return [];
 const last=c.at(-1)!,cl=c.map(x=>x.close),hi=c.map(x=>x.high),lo=c.map(x=>x.low),vol=c.map(x=>x.volume),typ=c.map(x=>(x.high+x.low+x.close)/3),n=c.length;
 const out:IndicatorValue[]=[];
 const add=(group:string,name:string,value:number|string,note:string,d=3)=>out.push({group,name,value:typeof value==='number'?fmt(value,d):value,note});
 const e20=ema(cl,20),e50=ema(cl,50),e200=ema(cl,200),sma50=sma(cl,50),sma200=sma(cl,200),wm=wma(cl,20);
 const hmaBase=wma(cl,Math.max(1,Math.floor(20/2))).map((v,i)=>2*v-wma(cl,20)[i]),hma=wma(hmaBase.filter(Number.isFinite),Math.max(1,Math.floor(Math.sqrt(20))));
 add('Price & Trend','Last / Close',last.close,'Latest candle close',2);add('Price & Trend','Open / High / Low',`${fmt(last.open,2)} / ${fmt(last.high,2)} / ${fmt(last.low,2)}`,'Latest candle OHLC',2);
 add('Price & Trend','SMA 50',sma50.at(-1)??NaN,'50-period simple moving average',2);add('Price & Trend','SMA 200',sma200.at(-1)??NaN,'200-period simple moving average',2);
 add('Price & Trend','EMA 20 / 50 / 200',`${fmt(e20.at(-1)!,2)} / ${fmt(e50.at(-1)!,2)} / ${fmt(e200.at(-1)!,2)}`,'Exponential moving averages',2);
 add('Price & Trend','WMA 20',wm.at(-1)??NaN,'Linearly weighted moving average',2);add('Price & Trend','HMA 20',hma.at(-1)??NaN,'Hull moving average approximation',2);
 const tenkan=(i:number)=> (Math.max(...hi.slice(Math.max(0,i-8),i+1))+Math.min(...lo.slice(Math.max(0,i-8),i+1)))/2;
 const kijun=(i:number)=> (Math.max(...hi.slice(Math.max(0,i-25),i+1))+Math.min(...lo.slice(Math.max(0,i-25),i+1)))/2;
 const spanA=(tenkan(n-1)+kijun(n-1))/2,spanB=(Math.max(...hi.slice(-52))+Math.min(...lo.slice(-52)))/2;
 add('Price & Trend','Ichimoku Tenkan / Kijun',`${fmt(tenkan(n-1),2)} / ${fmt(kijun(n-1),2)}`,'Conversion and base lines',2);add('Price & Trend','Ichimoku Cloud',`${fmt(Math.min(spanA,spanB),2)}–${fmt(Math.max(spanA,spanB),2)}`,'Current cloud estimate; plotted displacement not applied',2);
 let sar=lo[0],ep=hi[0],af=.02,up=true;for(let i=1;i<n;i++){const next=sar+af*(ep-sar);if(up){sar=Math.min(next,lo[i-1],i>1?lo[i-2]:lo[i-1]);if(lo[i]<sar){up=false;sar=ep;ep=lo[i];af=.02;}else if(hi[i]>ep){ep=hi[i];af=Math.min(.2,af+.02);}}else{sar=Math.max(next,hi[i-1],i>1?hi[i-2]:hi[i-1]);if(hi[i]>sar){up=true;sar=ep;ep=hi[i];af=.02;}else if(lo[i]<ep){ep=lo[i];af=Math.min(.2,af+.02);}}}
 add('Price & Trend','Parabolic SAR',sar,'Standard 0.02 step / 0.20 max',2);
 const prev=c.slice(-2,-1)[0]??last,pp=(prev.high+prev.low+prev.close)/3;add('Price & Trend','Prior-period Pivot',pp,'Classic pivot from prior candle',2);add('Price & Trend','Pivot S1 / R1',`${fmt(2*pp-prev.high,2)} / ${fmt(2*pp-prev.low,2)}`,'Classic first support / resistance',2);
 const swingHigh=Math.max(...hi.slice(-100)),swingLow=Math.min(...lo.slice(-100)),range=swingHigh-swingLow;add('Price & Trend','Fibonacci 23.6 / 38.2 / 50 / 61.8', [0.236,.382,.5,.618].map(x=>fmt(swingHigh-range*x,2)).join(' / '),'Retracements from recent 100-candle range',2);
 const r=rsi(cl);add('Momentum','RSI 14',r,'Wilder RSI, 0–100',2);
 const mac=ema(cl,12).map((v,i)=>v-ema(cl,26)[i]),signal=ema(mac,9);add('Momentum','MACD / Signal / Histogram',`${fmt(mac.at(-1)!)} / ${fmt(signal.at(-1)!)} / ${fmt(mac.at(-1)!-signal.at(-1)!)}`,'12, 26, 9 MACD',4);
 const stoch=100*(last.close-Math.min(...lo.slice(-14)))/(Math.max(...hi.slice(-14))-Math.min(...lo.slice(-14))||1);add('Momentum','Stochastic %K / %D',`${fmt(stoch,2)} / ${fmt(avg([stoch,50]),2)}`,'14-period %K; smoothed illustrative %D',2);
 const cci=(typ.at(-1)!-avg(typ.slice(-20)))/(.015*avg(typ.slice(-20).map(x=>Math.abs(x-avg(typ.slice(-20))))));add('Momentum','CCI 20',cci,'Commodity Channel Index',2);
 const wr=-100*(Math.max(...hi.slice(-14))-last.close)/(Math.max(...hi.slice(-14))-Math.min(...lo.slice(-14))||1);add('Momentum','Williams %R',wr,'14-period range position',2);
 add('Momentum','ROC 12',n>12?(last.close/cl[n-13]-1)*100:NaN,'12-period percentage change',2);
 const trArr=c.map((_,i)=>tr(c,i)),atr=avg(trArr.slice(-14));const plusDM=c.map((x,i)=>i===0?0:Math.max(x.high-c[i-1].high,0)),minusDM=c.map((x,i)=>i===0?0:Math.max(c[i-1].low-x.low,0));const pdi=100*avg(plusDM.slice(-14))/(atr||1),mdi=100*avg(minusDM.slice(-14))/(atr||1),adx=100*Math.abs(pdi-mdi)/(pdi+mdi||1);add('Momentum','ADX / +DI / -DI',`${fmt(adx,1)} / ${fmt(pdi,1)} / ${fmt(mdi,1)}`,'Directional movement approximation',1);
 const bp=c.map((x,i)=>x.close-Math.min(x.low,i?c[i-1].close:x.low)),trU=c.map((x,i)=>Math.max(x.high,i?c[i-1].close:x.high)-Math.min(x.low,i?c[i-1].close:x.low));const u=(a:number,b:number)=>100*bp.slice(-b).reduce((s,x,i)=>s+x,0)/(trU.slice(-b).reduce((s,x)=>s+x,0)||1);add('Momentum','Ultimate Oscillator', (4*u(0,7)+2*u(0,14)+u(0,28))/7,'7 / 14 / 28 weighted oscillator',2);
 const ao=avg(typ.slice(-5))-avg(typ.slice(-34));add('Momentum','Awesome Oscillator',ao,'SMA 5 minus SMA 34 of median price',4);
 add('Volume & Liquidity','Trading Volume',last.volume,'Latest candle volume',2);add('Volume & Liquidity','Relative Volume',last.volume/(avg(vol.slice(-21,-1))||1),'Latest volume / prior 20-candle average',2);
 const total=vol.slice(-Math.min(100,n)).reduce((s,x)=>s+x,0),vwap=total?typ.slice(-Math.min(100,n)).reduce((s,x,i)=>s+x*vol.slice(-Math.min(100,n))[i],0)/total:last.close;add('Volume & Liquidity','Rolling VWAP',vwap,'Volume-weighted typical price over up to 100 candles',2);
 add('Volume & Liquidity','Anchored VWAP',vwap,'Currently anchored to loaded-window start; user-selectable anchor is future work',2);
 let obv=0,adl=0;for(let i=1;i<n;i++){obv+=cl[i]>cl[i-1]?vol[i]:cl[i]<cl[i-1]?-vol[i]:0;adl+=((2*cl[i]-hi[i]-lo[i])/(hi[i]-lo[i]||1))*vol[i];}add('Volume & Liquidity','OBV',obv,'Cumulative signed volume',0);add('Volume & Liquidity','Accumulation / Distribution',adl,'Cumulative close-location money flow',0);
 const mfv=c.slice(-20).reduce((s,x)=>s+((2*x.close-x.high-x.low)/(x.high-x.low||1))*x.volume,0),cmf=mfv/(vol.slice(-20).reduce((s,x)=>s+x,0)||1);add('Volume & Liquidity','Chaikin Money Flow 20',cmf,'20-candle money-flow ratio',3);
 let pos=0,neg=0;for(let i=Math.max(1,n-14);i<n;i++){const flow=typ[i]*vol[i];if(typ[i]>typ[i-1])pos+=flow;else neg+=flow;}add('Volume & Liquidity','Money Flow Index 14',100-100/(1+pos/(neg||1)),'Typical-price volume-weighted RSI',2);
 add('Volatility & Range','ATR 14',atr,'Average true range',3);const mid=avg(cl.slice(-20)),sd=std(cl.slice(-20)),upper=mid+2*sd,lower=mid-2*sd;add('Volatility & Range','Bollinger Upper / Mid / Lower',`${fmt(upper,2)} / ${fmt(mid,2)} / ${fmt(lower,2)}`,'20-period SMA ± 2 standard deviations',2);add('Volatility & Range','Bollinger Bandwidth',(upper-lower)/(mid||1)*100,'Band width as percentage of middle band',2);
 const ema20v=ema(cl,20).at(-1)!;add('Volatility & Range','Keltner Upper / Lower',`${fmt(ema20v+2*atr,2)} / ${fmt(ema20v-2*atr,2)}`,'EMA 20 ± 2 × ATR 14',2);add('Volatility & Range','Donchian High / Low',`${fmt(Math.max(...hi.slice(-20)),2)} / ${fmt(Math.min(...lo.slice(-20)),2)}`,'20-candle highest high / lowest low',2);
 const returns=cl.slice(1).map((x,i)=>Math.log(x/cl[i])),hv=std(returns.slice(-30))*Math.sqrt(365)*100;add('Volatility & Range','Historical Volatility',hv,'Annualized 30-return realized volatility; 365-day convention',2);add('Volatility & Range','Standard Deviation',sd,'20-candle close-price standard deviation',3);
 return out;
}
