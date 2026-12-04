import { BookOpen, Info, MousePointer2 } from 'lucide-react';

export default function GuidePanel({symbol,timeframe,candleCount,dataSource}:{symbol:string;timeframe:string;candleCount:number;dataSource:string}) {
  return <section className="guide-panel">
    <div className="guide-heading"><div><h3><BookOpen size={17}/> Chart analyser guide</h3><p>How to read the chart and understand the analysis without treating it as a prediction.</p></div><span className="guide-status">EDUCATIONAL MODE</span></div>
    <div className="guide-current"><Info size={15}/><span>Current view: <b>{symbol}</b> · <b>{timeframe}</b> · <b>{candleCount}</b> candles. Feed status: <b>{dataSource}</b>. Check this label before interpreting any chart; synthetic demo data is not a live quote.</span></div>
    <div className="guide-steps">
      <article><span className="guide-number">01</span><h4>Choose what to inspect</h4><p>Use BTC, ETH, XRP or SOL to request public spot candles from Kraken, with Binance as a fallback. EURUSD is demo-only. Select 1m through 1W to change the candle interval. Each candle represents one interval.</p></article>
      <article><span className="guide-number">02</span><h4>Read the candles</h4><p>The candle body shows open-to-close movement; the wicks show the high and low. The volume bars below show the volume values returned by the active feed, or generated demo volume when the app has fallen back.</p></article>
      <article><span className="guide-number">03</span><h4>Change chart style and overlays</h4><p>Switch between Candles, OHLC Bars, Line and Area in the chart header. Choose Draw line and click two chart points to create a trendline, or H-Line and click once for a horizontal level. Choose Fib and click two chart points to add 0%, 23.6%, 38.2%, 50%, 61.8%, 78.6% and 100% retracement levels. Use Clear drawings to remove your manual marks. EMA compares recent and longer-term average prices. Levels mark historical swing areas. Trendlines connect selected swing highs and lows. Toggle them above the chart.</p></article>
      <article><span className="guide-number">04</span><h4>Review the analyst panel</h4><p>Overview summarizes EMA, RSI and MACD readings. Levels lists detected support/resistance areas. Structure reports candle-based BOS/CHoCH candidates. Volume shows an approximate POC and 70% value area. Signals repeats the descriptive evidence. Mixed readings are normal.</p></article>
      <article><span className="guide-number">05</span><h4>Explore quantitative research</h4><p>Scroll to Quant dashboard for volatility, volume, indicator groups, Wyckoff/Elliott candidate patterns and the historical paper backtest. Adjust its sample and assumptions to see how results change.</p></article>
      <article><span className="guide-number">06</span><h4>Check limitations first</h4><p>Indicators describe past data. Pattern labels are heuristic candidates, not confirmed events. Backtests are simplified simulations and do not predict future results.</p></article>
    </div>
    <div className="guide-tip"><MousePointer2 size={15}/><span><b>Quick workflow:</b> choose a timeframe → inspect the candles → compare EMA alignment with RSI and MACD → check nearby levels → read warnings → compare multiple historical windows in the paper backtest.</span></div>
  </section>;
}
