import { BookOpen, Info, MousePointer2 } from 'lucide-react';

export default function GuidePanel({symbol,timeframe,candleCount}:{symbol:string;timeframe:string;candleCount:number}) {
  return <section className="guide-panel">
    <div className="guide-heading"><div><h3><BookOpen size={17}/> Chart analyser guide</h3><p>How to read the chart and understand the analysis without treating it as a prediction.</p></div><span className="guide-status">EDUCATIONAL MODE</span></div>
    <div className="guide-current"><Info size={15}/><span>Current view: <b>{symbol}</b> · <b>{timeframe}</b> · <b>{candleCount}</b> candles. The built-in dataset is synthetic demonstration data, not a live quote.</span></div>
    <div className="guide-steps">
      <article><span className="guide-number">01</span><h4>Choose what to inspect</h4><p>Use the symbol menu to switch between the demo instruments. Select 1m through 1W to change the candle interval. Each candle represents one interval.</p></article>
      <article><span className="guide-number">02</span><h4>Read the candles</h4><p>The candle body shows open-to-close movement; the wicks show the high and low. The volume bars below show the volume values in the demonstration dataset.</p></article>
      <article><span className="guide-number">03</span><h4>Turn on chart overlays</h4><p>EMA compares recent and longer-term average prices. Levels mark historical swing areas. Trendlines connect selected swing highs and lows. Toggle them above the chart.</p></article>
      <article><span className="guide-number">04</span><h4>Review the analyst panel</h4><p>Overview summarizes EMA, RSI and MACD readings. Levels lists detected support/resistance areas. Signals repeats the descriptive evidence. Mixed readings are normal.</p></article>
      <article><span className="guide-number">05</span><h4>Explore quantitative research</h4><p>Scroll to Quant dashboard for volatility, volume, indicator groups, Wyckoff/Elliott candidate patterns and the historical paper backtest. Adjust its sample and assumptions to see how results change.</p></article>
      <article><span className="guide-number">06</span><h4>Check limitations first</h4><p>Indicators describe past data. Pattern labels are heuristic candidates, not confirmed events. Backtests are simplified simulations and do not predict future results.</p></article>
    </div>
    <div className="guide-tip"><MousePointer2 size={15}/><span><b>Quick workflow:</b> choose a timeframe → inspect the candles → compare EMA alignment with RSI and MACD → check nearby levels → read warnings → compare multiple historical windows in the paper backtest.</span></div>
  </section>;
}
