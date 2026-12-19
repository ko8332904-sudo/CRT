import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  LineStyle,
  createChart,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type UTCTimestamp,
} from 'lightweight-charts';
import { Eye, EyeOff, Maximize2, RefreshCw, Search, X } from 'lucide-react';
import { ALL_PAIRS, LTF_MAP } from '../data/crtData';
import type {
  CandlePoint,
  ChartDataResponse,
  CrtSetup,
  Timeframe,
} from '../types/crt';

interface LiveChartViewProps {
  pair: string;
  onSelectPair: (pair: string) => void;
  timeframe: Timeframe;
  onTimeframeChange: (tf: Timeframe) => void;
  setups: CrtSetup[];
  isDark: boolean;
}

const QUICK_PAIRS = ['EURUSD', 'GBPUSD', 'USDJPY', 'XAUUSD', 'NAS100', 'BTCUSD'];
const CHART_TFS: Timeframe[] = ['D1', 'H4', 'H1', 'M30', 'M15'];

function fmt(val: number, decimals: number): string {
  return val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function formatClock(iso: string | null): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '';
  }
}

export function LiveChartView({
  pair,
  onSelectPair,
  timeframe,
  onTimeframeChange,
  setups,
  isDark,
}: LiveChartViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const priceLinesRef = useRef<IPriceLine[]>([]);
  const lastLoadedKeyRef = useRef<string>('');

  const [chartData, setChartData] = useState<ChartDataResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCrtOverlay, setShowCrtOverlay] = useState(true);
  const [showHtfLevels, setShowHtfLevels] = useState(true);
  const [watchlistQuery, setWatchlistQuery] = useState('');
  const [hoverCandle, setHoverCandle] = useState<CandlePoint | null>(null);

  const fetchCandles = useCallback(
    async (targetPair: string, targetTf: Timeframe, force = false) => {
      setLoading(true);
      try {
        const qs = `?pair=${encodeURIComponent(targetPair)}&tf=${encodeURIComponent(targetTf)}${force ? '&force=1' : ''}`;
        const res = await fetch(`/api/candles${qs}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as ChartDataResponse;
        setChartData(json);
        setError(null);
      } catch {
        setError('Unable to load live candles right now. Please try refreshing.');
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Initial load + reload on pair/timeframe change
  useEffect(() => {
    void fetchCandles(pair, timeframe, false);
  }, [pair, timeframe, fetchCandles]);

  // Live polling every 15 seconds for real-time candle updates
  useEffect(() => {
    const id = window.setInterval(() => {
      void fetchCandles(pair, timeframe, false);
    }, 15_000);
    return () => window.clearInterval(id);
  }, [pair, timeframe, fetchCandles]);

  // Create chart instance once & sync theme
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const bg = isDark ? '#0B1C30' : '#FFFFFF';
    const textColor = isDark ? '#C7C4D7' : '#464554';
    const gridColor = isDark ? '#1B2B3F' : '#EFF4FF';
    const borderColor = isDark ? '#2A3A4F' : '#C7C4D7';
    const upColor = isDark ? '#68DBA9' : '#006C4A';
    const downColor = isDark ? '#FFB4AB' : '#BF0715';

    const chart = createChart(el, {
      layout: {
        background: { type: ColorType.Solid, color: bg },
        textColor,
        fontFamily: '"Spline Sans Mono", monospace',
        fontSize: 11,
      },
      grid: {
        vertLines: { color: gridColor },
        horzLines: { color: gridColor },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: isDark ? '#918FA0' : '#777586',
          style: LineStyle.Dashed,
          labelBackgroundColor: isDark ? '#26364A' : '#2A14B4',
        },
        horzLine: {
          color: isDark ? '#918FA0' : '#777586',
          style: LineStyle.Dashed,
          labelBackgroundColor: isDark ? '#26364A' : '#2A14B4',
        },
      },
      rightPriceScale: {
        borderColor,
      },
      timeScale: {
        borderColor,
        timeVisible: timeframe !== 'D1',
        secondsVisible: false,
      },
      width: el.clientWidth,
      height: el.clientHeight || 480,
    });

    const series = chart.addSeries(CandlestickSeries, {
      upColor,
      downColor,
      borderVisible: false,
      wickUpColor: upColor,
      wickDownColor: downColor,
    });

    chartRef.current = chart;
    seriesRef.current = series;

    chart.subscribeCrosshairMove((param) => {
      if (!param.time) {
        setHoverCandle(null);
        return;
      }
      const d = param.seriesData.get(series) as
        | { open?: number; high?: number; low?: number; close?: number }
        | undefined;
      if (
        d &&
        typeof d.open === 'number' &&
        typeof d.high === 'number' &&
        typeof d.low === 'number' &&
        typeof d.close === 'number'
      ) {
        setHoverCandle({
          time: Number(param.time),
          open: d.open,
          high: d.high,
          low: d.low,
          close: d.close,
        });
      }
    });

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry && chartRef.current) {
        const w = Math.floor(entry.contentRect.width);
        const h = Math.floor(entry.contentRect.height);
        if (w > 0 && h > 0) {
          chartRef.current.applyOptions({ width: w, height: h });
        }
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      priceLinesRef.current = [];
      seriesRef.current = null;
      chartRef.current = null;
      chart.remove();
    };
  }, [isDark, timeframe]);

  // Apply live candle data and CRT horizontal price lines whenever data or toggle updates
  useEffect(() => {
    const series = seriesRef.current;
    const chart = chartRef.current;
    if (!series || !chart || !chartData) return;

    const minMove = Number((1 / Math.pow(10, chartData.decimals)).toFixed(chartData.decimals));
    series.applyOptions({
      priceFormat: {
        type: 'price',
        precision: chartData.decimals,
        minMove,
      },
    });

    const formatted = chartData.candles.map((c) => ({
      time: c.time as UTCTimestamp,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }));

    series.setData(formatted);

    // Clear previous price lines
    for (const pl of priceLinesRef.current) {
      series.removePriceLine(pl);
    }
    priceLinesRef.current = [];

    const pushLine = (
      price: number,
      color: string,
      title: string,
      lineStyle: LineStyle,
      lineWidth: 1 | 2 = 1
    ) => {
      const line = series.createPriceLine({
        price,
        color,
        lineWidth,
        lineStyle,
        axisLabelVisible: true,
        title,
      });
      priceLinesRef.current.push(line);
    };

    if (showCrtOverlay && chartData.crt) {
      const { high, eq, low, entry, sl } = chartData.crt;
      pushLine(high, isDark ? '#68DBA9' : '#006C4A', 'CRT HIGH', LineStyle.Dashed, 2);
      pushLine(eq, isDark ? '#918FA0' : '#777586', '50% EQ', LineStyle.Dotted, 1);
      if (entry !== null) {
        pushLine(entry, isDark ? '#80D5CB' : '#006A63', `ENTRY (${chartData.ltf})`, LineStyle.Solid, 1);
      }
      pushLine(low, isDark ? '#C3C0FF' : '#2A14B4', 'CRT LOW', LineStyle.Dashed, 2);
      if (sl !== null) {
        pushLine(sl, isDark ? '#FFB4AB' : '#BF0715', 'SL', LineStyle.SparseDotted, 1);
      }
    }

    if (showHtfLevels && chartData.crt?.htfGate) {
      const { pdhNum, pdlNum, ph4hNum, ph4lNum } = chartData.crt.htfGate;
      pushLine(pdhNum, isDark ? '#F5B971' : '#B45309', 'PDH', LineStyle.LargeDashed, 1);
      pushLine(pdlNum, isDark ? '#F5B971' : '#B45309', 'PDL', LineStyle.LargeDashed, 1);
      pushLine(ph4hNum, isDark ? '#93C5FD' : '#1D4ED8', 'PH4H', LineStyle.Dotted, 1);
      pushLine(ph4lNum, isDark ? '#93C5FD' : '#1D4ED8', 'PH4L', LineStyle.Dotted, 1);
    }

    const loadKey = `${chartData.pair}:${chartData.timeframe}:${isDark ? 'd' : 'l'}`;
    if (lastLoadedKeyRef.current !== loadKey) {
      chart.timeScale().fitContent();
      lastLoadedKeyRef.current = loadKey;
    }
  }, [chartData, showCrtOverlay, showHtfLevels, isDark]);

  const handleFit = () => {
    chartRef.current?.timeScale().fitContent();
  };

  const watchlistItems = useMemo(() => {
    const q = watchlistQuery.trim().toUpperCase();
    return setups.filter((s) => !q || s.pair.includes(q));
  }, [setups, watchlistQuery]);

  const displayCandle =
    hoverCandle ?? (chartData?.candles.length ? chartData.candles[chartData.candles.length - 1] : null);
  const decimals = chartData?.decimals ?? 5;
  const activeBias = chartData?.crt?.bias ?? 'Neutral';
  const activePhaseLabel = chartData?.crt?.phaseLabel ?? 'Range Set';

  return (
    <div className="flex flex-col gap-4 animate-crt-enter">
      {/* Top Toolbar */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 max-w-full">
          {/* Pair Dropdown */}
          <select
            aria-label="Select chart pair"
            value={pair}
            onChange={(e) => onSelectPair(e.target.value)}
            className="px-3 py-1.5 rounded-[10px] border border-outline-variant bg-surface-container-lowest text-on-surface font-mono text-[13px] font-semibold focus:outline-none focus:border-primary shrink-0"
          >
            {ALL_PAIRS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          {/* Quick Favorite Chips */}
          <div className="hidden md:flex items-center gap-1">
            {QUICK_PAIRS.map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => onSelectPair(qp)}
                className={`px-2.5 py-1 rounded-full text-[12px] font-mono font-medium transition-colors whitespace-nowrap ${
                  pair === qp
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
                }`}
              >
                {qp}
              </button>
            ))}
          </div>
        </div>

        {/* Right Controls: Timeframe, Overlay, Fit, Refresh */}
        <div className="flex items-center gap-2 flex-wrap">
          <div
            className="inline-flex items-center p-1 rounded-full bg-surface-container-low border border-outline-variant gap-0.5"
            role="group"
            aria-label="Chart Timeframe"
          >
            {CHART_TFS.map((tf) => (
              <button
                key={tf}
                type="button"
                aria-pressed={timeframe === tf}
                onClick={() => onTimeframeChange(tf)}
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  timeframe === tf
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowCrtOverlay((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border text-[12px] font-semibold transition-colors whitespace-nowrap ${
              showCrtOverlay
                ? 'bg-secondary-container text-on-secondary-container border-transparent'
                : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant hover:bg-surface-container-low'
            }`}
          >
            {showCrtOverlay ? (
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>CRT Lines</span>
          </button>

          <button
            type="button"
            onClick={() => setShowHtfLevels((v) => !v)}
            aria-pressed={showHtfLevels}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border text-[12px] font-semibold transition-colors whitespace-nowrap ${
              showHtfLevels
                ? 'bg-warning-container text-on-warning-container border-transparent'
                : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant hover:bg-surface-container-low'
            }`}
          >
            {showHtfLevels ? (
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>H4/D1 KL</span>
          </button>

          <button
            type="button"
            onClick={handleFit}
            title="Fit chart to screen"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[10px] border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low text-[12px] font-semibold transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Fit</span>
          </button>

          <button
            type="button"
            onClick={() => void fetchCandles(pair, timeframe, true)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[10px] border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low text-[11px] font-mono font-medium transition-colors disabled:opacity-60 tabular-nums"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-secondary ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>
              {loading
                ? 'Sync...'
                : chartData?.updatedAt
                  ? `Live · ${formatClock(chartData.updatedAt)}`
                  : 'Refresh'}
            </span>
          </button>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="px-4 py-2.5 rounded-[12px] bg-warning-container text-on-warning-container text-[12px] font-medium flex items-center justify-between gap-3"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void fetchCandles(pair, timeframe, true)}
            className="underline font-semibold"
          >
            Retry
          </button>
        </div>
      )}

      {/* Main Chart Grid: 9 cols live chart + 3 cols compact 35-pair watchlist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Candlestick Chart Card */}
        <section
          aria-label="Live Interactive Candlestick Chart"
          className="lg:col-span-9 bg-surface-container-lowest border border-outline-variant rounded-[16px] overflow-hidden shadow-sm flex flex-col"
        >
          {/* Chart Header Readout */}
          <div className="px-4 py-3 border-b border-outline-variant flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-headline text-[22px] font-semibold text-on-surface leading-none">
                    {pair}
                  </h2>
                  <span className="font-mono text-[12px] font-medium text-on-surface-variant">
                    · {timeframe} / {LTF_MAP[timeframe]}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      activeBias === 'Bullish'
                        ? 'bg-bullish-container text-on-bullish-container'
                        : activeBias === 'Bearish'
                          ? 'bg-bearish-container text-on-bearish-container'
                          : 'bg-surface-container text-on-surface-variant'
                    }`}
                  >
                    {activePhaseLabel} · {activeBias}
                  </span>
                  {chartData?.crt?.htfGate && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold whitespace-nowrap ${
                        chartData.crt.htfGate.bothConfirmed
                          ? 'bg-bullish-container text-on-bullish-container'
                          : chartData.crt.htfGate.d1Hit || chartData.crt.htfGate.h4Hit
                            ? 'bg-warning-container text-on-warning-container'
                            : 'bg-surface-container text-on-surface-variant'
                      }`}
                    >
                      {chartData.crt.htfGate.statusLabel}
                    </span>
                  )}
                </div>
                <span className="font-body text-[11px] text-on-surface-variant">
                  {chartData?.sourceLabel ?? 'Live Feed'} · Scroll to zoom, drag to pan
                </span>
              </div>
            </div>

            <div className="flex items-baseline gap-2.5">
              <span className="font-mono text-[22px] font-semibold text-on-surface tabular-nums">
                {chartData?.priceFormatted ?? '—'}
              </span>
              {chartData && (
                <span
                  className={`font-mono text-[12px] font-semibold tabular-nums ${
                    chartData.changePct > 0
                      ? 'text-bullish'
                      : chartData.changePct < 0
                        ? 'text-bearish'
                        : 'text-on-surface-variant'
                  }`}
                >
                  {chartData.changePct > 0 ? '+' : ''}
                  {chartData.changePct.toFixed(2)}%
                </span>
              )}
            </div>
          </div>

          {/* Live Chart Canvas with Floating OHLC Legend */}
          <div className="relative w-full h-[400px] sm:h-[480px] lg:h-[540px]">
            {displayCandle && (
              <div className="pointer-events-none absolute top-2.5 left-3 z-10 flex flex-wrap items-center gap-x-3 gap-y-0.5 bg-surface-container-lowest/85 backdrop-blur-xs px-2.5 py-1 rounded-[8px] border border-outline-variant/60 font-mono text-[11px] tabular-nums">
                <span className="text-on-surface-variant">
                  O <strong className="text-on-surface">{fmt(displayCandle.open, decimals)}</strong>
                </span>
                <span className="text-on-surface-variant">
                  H <strong className="text-bullish">{fmt(displayCandle.high, decimals)}</strong>
                </span>
                <span className="text-on-surface-variant">
                  L <strong className="text-bearish">{fmt(displayCandle.low, decimals)}</strong>
                </span>
                <span className="text-on-surface-variant">
                  C{' '}
                  <strong
                    className={
                      displayCandle.close >= displayCandle.open ? 'text-bullish' : 'text-bearish'
                    }
                  >
                    {fmt(displayCandle.close, decimals)}
                  </strong>
                </span>
              </div>
            )}

            <div ref={containerRef} className="w-full h-full" />
          </div>

          {/* CRT Key Levels Footer Strip */}
          {chartData?.crt && (
            <div className="px-4 py-2.5 border-t border-outline-variant bg-surface-container-low flex flex-wrap items-center gap-x-5 gap-y-1.5 font-mono text-[12px] tabular-nums">
              <span className="text-bullish font-semibold">
                High {fmt(chartData.crt.high, decimals)}
              </span>
              <span className="text-on-surface-variant">
                50% EQ {fmt(chartData.crt.eq, decimals)}
              </span>
              {chartData.crt.entry !== null && (
                <span className="text-secondary font-semibold">
                  Entry {fmt(chartData.crt.entry, decimals)}
                </span>
              )}
              <span className="text-primary font-semibold">
                Low {fmt(chartData.crt.low, decimals)}
              </span>
              {chartData.crt.sl !== null && (
                <span className="text-bearish font-semibold">
                  SL {fmt(chartData.crt.sl, decimals)}
                </span>
              )}
              {chartData.crt.htfGate && (
                <>
                  <span className="text-outline-variant hidden sm:inline">|</span>
                  <span className="text-on-warning-container font-medium">
                    PDH {chartData.crt.htfGate.pdh} / PDL {chartData.crt.htfGate.pdl}
                  </span>
                  <span className="text-primary font-medium">
                    PH4H {chartData.crt.htfGate.ph4h} / PH4L {chartData.crt.htfGate.ph4l}
                  </span>
                </>
              )}
            </div>
          )}
        </section>

        {/* Right Sidebar: Live 35-Pair Watchlist */}
        <aside
          aria-label="Live Pairs Watchlist"
          className="lg:col-span-3 bg-surface-container-lowest border border-outline-variant rounded-[16px] overflow-hidden shadow-sm flex flex-col max-h-[640px]"
        >
          <div className="p-3 border-b border-outline-variant flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-[16px] font-semibold text-on-surface">
                Live Watchlist
              </h3>
              <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                {watchlistItems.length} pairs
              </span>
            </div>
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-on-surface-variant absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={watchlistQuery}
                onChange={(e) => setWatchlistQuery(e.target.value)}
                placeholder="Filter pairs..."
                aria-label="Filter watchlist pairs"
                className="w-full pl-8 pr-7 py-1.5 rounded-[8px] border border-outline-variant bg-surface-container-low text-on-surface text-[12px] focus:outline-none focus:border-primary"
              />
              {watchlistQuery && (
                <button
                  type="button"
                  onClick={() => setWatchlistQuery('')}
                  aria-label="Clear watchlist filter"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="overflow-y-auto flex-1 divide-y divide-outline-variant/60">
            {watchlistItems.map((item) => {
              const isSelected = item.pair === pair;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectPair(item.pair)}
                  className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-colors ${
                    isSelected
                      ? 'bg-surface-container-low border-l-0'
                      : 'hover:bg-surface-container-low/60'
                  }`}
                >
                  <div className="min-w-0">
                    <span
                      className={`font-body text-[13px] font-semibold block truncate ${
                        isSelected ? 'text-primary' : 'text-on-surface'
                      }`}
                    >
                      {item.pair}
                    </span>
                    <span className="font-body text-[11px] text-on-surface-variant">
                      {item.byTimeframe[timeframe]?.phaseLabel ?? item.category}
                    </span>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono text-[12px] font-medium text-on-surface tabular-nums block">
                      {item.price}
                    </span>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        item.changePct > 0
                          ? 'text-bullish'
                          : item.changePct < 0
                            ? 'text-bearish'
                            : 'text-on-surface-variant'
                      }`}
                    >
                      {item.changePct > 0 ? '+' : ''}
                      {item.changePct.toFixed(2)}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}
