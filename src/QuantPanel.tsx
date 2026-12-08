import { useMemo, useState } from 'react';
import type { Candle } from './analysis';
import { quantSnapshot, runBacktest } from './quant';
import { calculateIndicatorGroups } from './indicators';
import { analyzeWyckoffElliott } from './structure';
import { classifyMarketRegimes } from './marketRegimes';
import { getIndicatorContextNotes } from './indicatorContext';
import { Activity, BarChart3, BrainCircuit, Gauge, Target } from 'lucide-react';

const fmt=(n:number)=>n.toLocaleString('en-US',{maximumFractionDigits:2});
export default function QuantPanel({candles,symbol,timeframe}:{candles:Candle[];symbol:string;timeframe:string}) {
  const [sample,setSample]=useState('all'),[capital,setCapital]=useState(100),[fee,setFee]=useState(0.1),[slippage,setSlippage]=useState(0.05);
  const data=useMemo(()=>sample==='all'?candles:candles.slice(-Number(sample)),[candles,sample]);
  const q=useMemo(()=>data.length?quantSnapshot(data):null,[data]);
  const indicatorGroups=useMemo(()=>calculateIndicatorGroups(data),[data]);
  const structure=useMemo(()=>analyzeWyckoffElliott(data),[data]);
  const regime=useMemo(()=>classifyMarketRegimes(data),[data]);
  const contextNotes=useMemo(()=>getIndicatorContextNotes(regime.primaryRegime),[regime.primaryRegime]);
  const bt=useMemo(()=>data.length>60?runBacktest(data,capital,fee,slippage):null,[data,capital,fee,slippage]);
  const stat=(label:string,value:string,sub:string)=><div className="q-stat"><small>{label}</small><b>{value}</b><span>{sub}</span></div>;
  return <div className="quant-panel">
    <div className="quant-heading"><div><h3><Gauge size={17}/> Quant dashboard</h3><p>Evidence-based measurements · {symbol} · {timeframe}</p></div><span className="q-score">{q?.score??0}<small>/100</small></span></div>
    <div className="q-grid">
      {stat('Rolling VWAP',q?fmt(q.vwap):'—','20-candle volume weighted')}{stat('POC',q?fmt(q.poc):'—','Highest-volume price bin')}
      {stat('Value area high',q?fmt(q.vah):'—','Approx. 70% volume range')}{stat('Value area low',q?fmt(q.val):'—','Approx. 70% volume range')}
      {stat('ATR (14)',q?fmt(q.atr):'—',q?fmt(q.atrPct)+'% of price':'Volatility')}{stat('Volume ratio',q?fmt(q.volumeRatio)+'×':'—','Latest vs prior 50-candle average')}
      {stat('Bollinger upper',q?fmt(q.bollingerUpper):'—','20-period, 2σ')}{stat('Bollinger lower',q?fmt(q.bollingerLower):'—','20-period, 2σ')}
    </div>
    <section className="q-card indicator-library"><h3>Technical indicator library</h3><p className="q-muted">Computed from loaded OHLCV candles. Values are descriptive measurements, not trade recommendations.</p>{['Price & Trend','Momentum','Volume & Liquidity','Volatility & Range'].map(group=><div className="indicator-group" key={group}><h4>{group}</h4><div className="indicator-grid">{indicatorGroups.filter(x=>x.group===group).map(item=><div className="indicator-cell" key={item.name}><small>{item.name}</small><b>{item.value}</b><span>{item.note}</span></div>)}</div></div>)}</section>
    <section className="q-card regime-card"><h3>Market regime lenses</h3><p className="q-muted">Descriptive context only — these labels do not generate entries, exits, or trading recommendations.</p><div className="q-factor"><b>Current context:</b> {regime.primaryRegime} · {regime.sampleSize} valid candles</div><div className="indicator-grid">{regime.observations.map(item=><div className="indicator-cell" key={item.name}><small>{item.name}</small><b>{item.status}</b><span>{item.description}</span></div>)}</div></section>
    <section className="q-card context-guide"><h3>Indicator context &amp; limitations</h3><p className="q-muted">Transparent research notes change with the detected market regime. No hidden weights, predictions, or trade instructions.</p><div className="indicator-grid">{contextNotes.map(item=><div className="indicator-cell" key={item.indicator}><small>{item.context}</small><b>{item.indicator}</b><span>{item.caveat}</span></div>)}</div></section>
    <section className="q-card structure-card"><h3>Wyckoff & Elliott Wave analysis</h3><p className="q-muted">Heuristic candidates from loaded OHLCV candles. Confirmed swing pivots are delayed by the pivot radius; phase and wave labels are interpretive, not objective facts.</p><div className="indicator-grid">{structure.map(x=><div className="indicator-cell" key={x.name}><small>{x.name} · {x.confidence} confidence</small><b>{x.value}</b><span>{x.detail}</span></div>)}</div></section>
    <div className="q-columns">
      <section className="q-card"><h4><BrainCircuit size={15}/> Evidence ranking</h4><div className="q-meter"><i style={{width:(q?.score??0)+'%'}}/></div><p className="q-muted">Confluence score counts supporting conditions; it is not a probability of profit.</p>{q?.factors.map((x,i)=><div className="q-factor good" key={i}><span>＋</span>{x}</div>)}{q?.warnings.map((x,i)=><div className="q-factor warn" key={i}><span>−</span>{x}</div>)}</section>
      <section className="q-card"><h4><BarChart3 size={15}/> Pattern watch</h4>{q?.patterns.length?q.patterns.map((x,i)=><div className="q-factor" key={i}><Target size={14}/>{x}</div>):<p className="q-muted">No simple breakout / double-turn pattern detected in this sample. Pattern labels are preliminary and need visual confirmation.</p>}<h4 className="q-subhead"><Activity size={15}/> Volatility context</h4><p>ATR measures typical movement; Bollinger Bands show the recent price envelope. POC and value area are approximations from candle typical prices, not exchange tick-level volume-at-price data.</p></section>
    </div>
    <section className="q-card unavailable-card"><h4>Requires additional data feeds</h4><p>These cannot be calculated reliably from ordinary OHLCV candles alone:</p><div className="unavailable-grid">{['Implied volatility (IV) · options chain','VIX · CBOE options data','Beta · benchmark time series','Bid–ask spread · live quotes','Order book depth / Level 2','Open interest · derivatives feed','Put / call ratio · options feed','Short interest / days to cover','Advance–decline breadth','NYSE TICK index','Tick-level VPVR / exact volume profile'].map(x=><span key={x}>{x}</span>)}</div></section>
    <section className="q-card backtest-card"><div className="bt-head"><div><h3>Historical paper backtest</h3><p>Rule-based long-only simulation · no real orders</p></div><span className="bt-pill">SIMULATION</span></div>
      <div className="bt-controls"><label>History <select value={sample} onChange={e=>setSample(e.target.value)}><option value="all">All loaded candles ({candles.length})</option><option value="120">Last 120 candles</option><option value="200">Last 200 candles</option><option value="240">Last 240 candles</option></select></label><label>Starting paper balance <input type="number" min="100" max="1000000" step="100" value={capital} onChange={e=>setCapital(Math.max(100,Math.min(1000000,Number(e.target.value)||100)))}/></label><label>Fee % per side <input type="number" min="0" max="2" step="0.01" value={fee} onChange={e=>setFee(Math.max(0,Math.min(2,Number(e.target.value)||0)))}/></label><label>Slippage % per side <input type="number" min="0" max="2" step="0.01" value={slippage} onChange={e=>setSlippage(Math.max(0,Math.min(2,Number(e.target.value)||0)))}/></label></div>
      {bt?<><div className="bt-results">{stat('Ending paper balance','$'+fmt(bt.endEquity),'Starting $'+fmt(bt.startEquity))}{stat('Strategy return',(bt.totalReturn>=0?'+':'')+fmt(bt.totalReturn)+'%','After simulated costs')}{stat('Buy & hold',(bt.buyHoldReturn>=0?'+':'')+fmt(bt.buyHoldReturn)+'%','Same candle window')}{stat('Max drawdown',fmt(bt.maxDrawdown)+'%','Peak-to-trough')}{stat('Win rate',fmt(bt.winRate)+'%','Closed paper positions')}{stat('Trades',String(bt.trades),'Completed simulations')}{stat('Profit factor',Number.isFinite(bt.profitFactor)?fmt(bt.profitFactor):'∞','Gross wins / gross losses')}{stat('Fees paid','$'+fmt(bt.feesPaid),'Estimated simulated fees')}{stat('Sharpe ratio',fmt(bt.sharpeRatio),'Per-candle Sharpe; not annualized')}{stat('Average trade',fmt(bt.avgTrade)+'%','Mean closed-trade return')}{stat('Risk / reward',fmt(bt.riskReward),'Realized average win / loss')}</div><p className="q-muted">Rule: enter on bullish EMA alignment + RSI 50–70 + MACD above signal; exit on loss of EMA20, MACD weakness, or RSI above 78. Fills occur at the next candle open with configurable costs. This simple baseline does not model funding, spread changes, liquidity, partial fills, or taxes.</p></>:<p className="q-muted">Load at least 61 candles to run this simulation.</p>}
    </section>
  </div>;
}
