import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Copy,
  Hourglass,
  LineChart,
  Plus,
  RefreshCw,
  Search,
  X,
  Zap,
} from 'lucide-react';
import { CATEGORY_LABELS, LTF_MAP } from '../data/crtData';
import type {
  CrtSetup,
  CrtSetupLevels,
  MarketCategory,
  Phase,
  SetupPhase,
  Timeframe,
} from '../types/crt';
import { CrtRangeDiagram } from './CrtRangeDiagram';

interface ScannerViewProps {
  setups: CrtSetup[];
  timeframe: Timeframe;
  selectedId: string;
  onSelectId: (id: string) => void;
  activePhase: Phase;
  onPhaseChange: (phase: Phase) => void;
  activeCategory: MarketCategory;
  onCategoryChange: (cat: MarketCategory) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  isLoading: boolean;
  isLiveConnected: boolean;
  lastUpdated: string | null;
  liveError: string | null;
  onRefresh: () => void;
  onToggleCheck: (setupId: string, tf: Timeframe, checkId: string) => void;
  onCopyText: (text: string, label: string) => void;
  onOpenLogTrade: (pair: string, tf: Timeframe, bias: string, gate3: boolean) => void;
  onOpenChart: (pair: string) => void;
}

const CATEGORIES: MarketCategory[] = ['ALL', 'majors', 'crosses', 'metals', 'indices', 'crypto'];

function getPhaseBadgeClass(phase: SetupPhase): string {
  if (phase === 'REENTRY') return 'bg-bullish-container text-on-bullish-container';
  if (phase === 'SWEEP') return 'bg-warning-container text-on-warning-container';
  return 'bg-surface-container text-on-surface-variant';
}

function getBiasBadgeClass(bias: string): string {
  if (bias === 'Bullish') return 'bg-bullish-container text-on-bullish-container';
  if (bias === 'Bearish') return 'bg-bearish-container text-on-bearish-container';
  return 'bg-surface-container text-on-surface-variant';
}

function getHtfStatusTextClass(gate: CrtSetupLevels['htfGate']): string {
  if (!gate) return 'text-on-surface-variant';
  if (gate.bothConfirmed) return 'text-bullish';
  if (gate.d1Hit || gate.h4Hit) return 'text-warning';
  return 'text-on-surface-variant';
}

function getHtfBoxClass(hit: boolean): string {
  return hit
    ? 'bg-bullish-container/60 border border-bullish/25 text-on-bullish-container'
    : 'bg-surface-container-low border border-outline-variant text-on-surface-variant';
}

function getLevels(setup: CrtSetup, tf: Timeframe): CrtSetupLevels {
  return (
    setup.byTimeframe[tf] ||
    setup.byTimeframe.H4 ||
    setup.byTimeframe.H1 ||
    setup.byTimeframe.D1 || {
      high: setup.price,
      eq: setup.price,
      entry: '—',
      low: setup.price,
      sl: '—',
      ltf: 'Loading...',
      rr: '—',
      phase: 'RANGE',
      phaseLabel: 'Range Set',
      bias: 'Neutral',
      subtitle: `${tf} Candle Range တွက်ချက်နေသည်...`,
      checks: [
        { id: 'c1', done: false, text: `1. Reference Range (${tf})` },
        { id: 'c2', done: false, text: '2. Liquidity Sweep' },
        { id: 'c3', done: false, text: '3. Re-entry & FVG' },
      ],
    }
  );
}

function formatUpdatedTime(iso: string | null): string {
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

export function ScannerView({
  setups,
  timeframe,
  selectedId,
  onSelectId,
  activePhase,
  onPhaseChange,
  activeCategory,
  onCategoryChange,
  searchQuery,
  onSearchChange,
  isLoading,
  isLiveConnected,
  lastUpdated,
  liveError,
  onRefresh,
  onToggleCheck,
  onCopyText,
  onOpenLogTrade,
  onOpenChart,
}: ScannerViewProps) {
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedLevelKey, setCopiedLevelKey] = useState<string | null>(null);
  const [showMobileDiagram, setShowMobileDiagram] = useState(false);

  const categoryCounts = useMemo(() => {
    const counts: Record<MarketCategory, number> = {
      ALL: setups.length,
      majors: 0,
      crosses: 0,
      metals: 0,
      indices: 0,
      crypto: 0,
    };
    for (const s of setups) {
      counts[s.category] += 1;
    }
    return counts;
  }, [setups]);

  const categoryAndSearchSetups = useMemo(() => {
    const q = searchQuery.trim().toUpperCase();
    return setups.filter((s) => {
      const catOk = activeCategory === 'ALL' || s.category === activeCategory;
      const qOk = !q || s.pair.includes(q) || s.sourceLabel.toUpperCase().includes(q);
      return catOk && qOk;
    });
  }, [setups, activeCategory, searchQuery]);

  const phaseCounts = useMemo(() => {
    const counts = {
      ALL: categoryAndSearchSetups.length,
      REENTRY: 0,
      SWEEP: 0,
      RANGE: 0,
    };
    for (const s of categoryAndSearchSetups) {
      counts[getLevels(s, timeframe).phase] += 1;
    }
    return counts;
  }, [categoryAndSearchSetups, timeframe]);

  const filteredSetups = useMemo(() => {
    if (activePhase === 'ALL') return categoryAndSearchSetups;
    return categoryAndSearchSetups.filter((s) => getLevels(s, timeframe).phase === activePhase);
  }, [categoryAndSearchSetups, timeframe, activePhase]);

  const activeSetup = useMemo(() => {
    return (
      filteredSetups.find((s) => s.id === selectedId) ||
      setups.find((s) => s.id === selectedId) ||
      filteredSetups[0] ||
      setups[0]
    );
  }, [filteredSetups, setups, selectedId]);

  const activeLevels = getLevels(activeSetup, timeframe);
  const ltf = LTF_MAP[timeframe];
  const allChecksDone = activeLevels.checks.every((c) => c.done);

  const handleCopyAll = () => {
    const summary = `${activeSetup.pair} (${timeframe} CRT · Live ${activeSetup.price})\nHigh: ${activeLevels.high}\n50% EQ: ${activeLevels.eq}\nEntry (${ltf}): ${activeLevels.entry}\nLow: ${activeLevels.low}\nSL: ${activeLevels.sl}`;
    onCopyText(summary, `${activeSetup.pair} levels copied`);
    setCopiedSummary(true);
    window.setTimeout(() => setCopiedSummary(false), 1500);
  };

  const handleCopySingle = (key: string, label: string, value: string) => {
    if (value === '—') return;
    onCopyText(`${activeSetup.pair} ${label}: ${value}`, `${label} copied`);
    setCopiedLevelKey(key);
    window.setTimeout(() => setCopiedLevelKey(null), 1200);
  };

  return (
    <div className="flex flex-col gap-4 lg:gap-5 animate-crt-enter">
      {/* Live Error Notice if upstream request fails */}
      {liveError && (
        <div
          role="alert"
          className="px-4 py-2.5 rounded-[12px] bg-warning-container text-on-warning-container text-[12px] font-medium flex items-center justify-between gap-3"
        >
          <span>{liveError}</span>
          <button
            type="button"
            onClick={onRefresh}
            className="underline font-semibold whitespace-nowrap"
          >
            Retry
          </button>
        </div>
      )}

      {/* AMD Phase Gate Filter Bar */}
      <section
        aria-label="AMD Phase Filter"
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 max-w-full">
          <span className="hidden sm:inline font-body text-[12px] font-semibold text-on-surface-variant mr-1 whitespace-nowrap">
            AMD Phase Gate:
          </span>

          <button
            type="button"
            aria-pressed={activePhase === 'ALL'}
            onClick={() => onPhaseChange('ALL')}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-body text-[12px] font-semibold whitespace-nowrap transition-colors duration-120 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              activePhase === 'ALL'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:bg-surface-container-low'
            }`}
          >
            <span>အားလုံး ({phaseCounts.ALL})</span>
          </button>

          <button
            type="button"
            aria-pressed={activePhase === 'REENTRY'}
            onClick={() => onPhaseChange('REENTRY')}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-body text-[12px] font-semibold whitespace-nowrap transition-colors duration-120 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              activePhase === 'REENTRY'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:bg-surface-container-low'
            }`}
          >
            <CheckCircle2
              className={`w-3.5 h-3.5 ${activePhase === 'REENTRY' ? 'text-on-primary' : 'text-bullish'}`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">H4+D1 Confirmed ({phaseCounts.REENTRY})</span>
            <span className="sm:hidden">Confirmed ({phaseCounts.REENTRY})</span>
          </button>

          <button
            type="button"
            aria-pressed={activePhase === 'SWEEP'}
            onClick={() => onPhaseChange('SWEEP')}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-body text-[12px] font-semibold whitespace-nowrap transition-colors duration-120 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              activePhase === 'SWEEP'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:bg-surface-container-low'
            }`}
          >
            <Zap
              className={`w-3.5 h-3.5 ${activePhase === 'SWEEP' ? 'text-on-primary' : 'text-warning'}`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Sweep Active ({phaseCounts.SWEEP})</span>
            <span className="sm:hidden">Sweep ({phaseCounts.SWEEP})</span>
          </button>

          <button
            type="button"
            aria-pressed={activePhase === 'RANGE'}
            onClick={() => onPhaseChange('RANGE')}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-body text-[12px] font-semibold whitespace-nowrap transition-colors duration-120 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              activePhase === 'RANGE'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:bg-surface-container-low'
            }`}
          >
            <Hourglass
              className={`w-3.5 h-3.5 ${activePhase === 'RANGE' ? 'text-on-primary' : 'text-on-surface-variant'}`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Range Set ({phaseCounts.RANGE})</span>
            <span className="sm:hidden">Range ({phaseCounts.RANGE})</span>
          </button>
        </div>

        {/* Active TF + Live Refresh Control */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            title="Refresh live market prices"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-[12px] font-medium text-on-surface transition-colors disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-secondary ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span className="font-mono text-[11px] tabular-nums">
              {isLoading
                ? 'Syncing...'
                : isLiveConnected && lastUpdated
                  ? `Live · ${formatUpdatedTime(lastUpdated)}`
                  : 'Refresh'}
            </span>
          </button>

          <span className="font-mono text-[12px] font-medium text-primary bg-surface-container-low px-2.5 py-1 rounded-[8px] tabular-nums whitespace-nowrap">
            {timeframe} -&gt; {ltf}
          </span>
        </div>
      </section>

      {/* Market Category Tabs & Search Bar */}
      <section
        aria-label="Instrument Filter"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
      >
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                onClick={() => onCategoryChange(cat)}
                className={`shrink-0 px-3 py-1 rounded-[8px] text-[12px] font-semibold whitespace-nowrap transition-colors duration-120 ${
                  active
                    ? 'bg-secondary-container text-on-secondary-container'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
                }`}
              >
                {CATEGORY_LABELS[cat]} ({categoryCounts[cat]})
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-56 shrink-0">
          <Search
            className="w-3.5 h-3.5 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search pair (EUR, JPY, XAU)..."
            aria-label="Search market pair"
            className="w-full pl-8 pr-7 py-1.5 rounded-[10px] border border-outline-variant bg-surface-container-lowest text-on-surface placeholder:text-on-surface-variant/70 text-[12px] font-body focus:outline-none focus:border-primary"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-on-surface-variant hover:text-on-surface"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </section>

      {/* MOBILE LAYOUT (< lg) */}
      <div className="lg:hidden flex flex-col gap-4">
        <section aria-label="Selected Setup Key Levels">
          <article className="bg-surface-container-lowest border border-outline-variant rounded-[16px] p-4 shadow-sm flex flex-col gap-3.5">
            <header className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-headline text-[20px] font-semibold text-on-surface leading-tight">
                    {activeSetup.pair} · {timeframe} CRT
                  </h2>
                  <span
                    className={`px-2 py-0.5 rounded-full font-body text-[11px] font-semibold ${getBiasBadgeClass(activeLevels.bias)}`}
                  >
                    {activeLevels.bias}
                  </span>
                </div>
                <p className="font-body text-[12px] text-on-surface-variant mt-1">
                  {activeLevels.subtitle}
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="font-mono text-[18px] font-semibold text-on-surface tabular-nums block">
                  {activeSetup.price}
                </span>
                <span
                  className={`font-mono text-[11px] font-medium tabular-nums ${
                    activeSetup.changePct > 0
                      ? 'text-bullish'
                      : activeSetup.changePct < 0
                        ? 'text-bearish'
                        : 'text-on-surface-variant'
                  }`}
                >
                  {activeSetup.changePct > 0 ? '+' : ''}
                  {activeSetup.changePct.toFixed(2)}%
                </span>
              </div>
            </header>

            {activeLevels.htfGate && (
              <div className="grid grid-cols-2 gap-2">
                <div
                  className={`rounded-[10px] px-2.5 py-2 flex flex-col gap-0.5 ${getHtfBoxClass(activeLevels.htfGate.d1Hit)}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-body text-[11px] font-semibold">D1 Key Level</span>
                    {activeLevels.htfGate.d1Hit ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-bullish shrink-0" aria-hidden="true" />
                    ) : (
                      <Circle className="w-3.5 h-3.5 text-on-surface-variant shrink-0" aria-hidden="true" />
                    )}
                  </div>
                  <span className="font-mono text-[11px] font-medium tabular-nums truncate">
                    {activeLevels.htfGate.d1Hit
                      ? `${activeLevels.htfGate.d1Label} ${activeLevels.htfGate.d1Price}`
                      : 'Pending D1 KL'}
                  </span>
                  <span className="font-mono text-[10px] opacity-80 tabular-nums truncate">
                    H {activeLevels.htfGate.pdh} · L {activeLevels.htfGate.pdl}
                  </span>
                </div>

                <div
                  className={`rounded-[10px] px-2.5 py-2 flex flex-col gap-0.5 ${getHtfBoxClass(activeLevels.htfGate.h4Hit)}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-body text-[11px] font-semibold">H4 Key Level</span>
                    {activeLevels.htfGate.h4Hit ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-bullish shrink-0" aria-hidden="true" />
                    ) : (
                      <Circle className="w-3.5 h-3.5 text-on-surface-variant shrink-0" aria-hidden="true" />
                    )}
                  </div>
                  <span className="font-mono text-[11px] font-medium tabular-nums truncate">
                    {activeLevels.htfGate.h4Hit
                      ? `${activeLevels.htfGate.h4Label} ${activeLevels.htfGate.h4Price}`
                      : 'Pending H4 KL'}
                  </span>
                  <span className="font-mono text-[10px] opacity-80 tabular-nums truncate">
                    H {activeLevels.htfGate.ph4h} · L {activeLevels.htfGate.ph4l}
                  </span>
                </div>
              </div>
            )}

            {/* Compact 2x2 Key Levels Grid */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleCopySingle('m-high', 'CRT High', activeLevels.high)}
                className="text-left p-2.5 rounded-[8px] bg-bullish-container text-on-bullish-container flex flex-col"
              >
                <span className="font-body text-[11px] font-semibold">CRT High (TP)</span>
                <span className="font-mono text-[14px] font-medium tabular-nums">
                  {copiedLevelKey === 'm-high' ? 'Copied' : activeLevels.high}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleCopySingle('m-entry', 'Entry', activeLevels.entry)}
                className="text-left p-2.5 rounded-[8px] bg-secondary-container text-on-secondary-container flex flex-col"
              >
                <span className="font-body text-[11px] font-semibold">Entry ({ltf} FVG)</span>
                <span className="font-mono text-[14px] font-medium tabular-nums">
                  {copiedLevelKey === 'm-entry' ? 'Copied' : activeLevels.entry}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleCopySingle('m-low', 'CRT Low', activeLevels.low)}
                className="text-left p-2.5 rounded-[8px] bg-surface-container-low text-on-surface flex flex-col"
              >
                <span className="font-body text-[11px] font-semibold text-on-surface-variant">
                  CRT Low (EQ {activeLevels.eq})
                </span>
                <span className="font-mono text-[14px] font-medium tabular-nums">
                  {copiedLevelKey === 'm-low' ? 'Copied' : activeLevels.low}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleCopySingle('m-sl', 'Sweep SL', activeLevels.sl)}
                className="text-left p-2.5 rounded-[8px] bg-bearish-container text-on-bearish-container flex flex-col"
              >
                <span className="font-body text-[11px] font-semibold">Sweep SL</span>
                <span className="font-mono text-[14px] font-medium tabular-nums">
                  {copiedLevelKey === 'm-sl' ? 'Copied' : activeLevels.sl}
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowMobileDiagram((v) => !v)}
              className="flex items-center justify-between text-[12px] font-semibold text-primary pt-1"
            >
              <span>{showMobileDiagram ? 'Hide' : 'Show'} CRT Diagram &amp; AMD Checklist</span>
              {showMobileDiagram ? (
                <ChevronUp className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            {showMobileDiagram && (
              <div className="flex flex-col gap-3">
                <CrtRangeDiagram
                  bias={activeLevels.bias}
                  phase={activeLevels.phase}
                  high={activeLevels.high}
                  eq={activeLevels.eq}
                  low={activeLevels.low}
                />
                <ul className="flex flex-col gap-2">
                  {activeLevels.checks.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => onToggleCheck(activeSetup.id, timeframe, c.id)}
                        className="w-full text-left flex items-center gap-2 py-0.5"
                      >
                        {c.done ? (
                          <CheckCircle2 className="w-4 h-4 text-bullish shrink-0" />
                        ) : (
                          <Circle className="w-4 h-4 text-on-surface-variant shrink-0" />
                        )}
                        <span
                          className={`font-body text-[12px] ${
                            c.done ? 'text-on-surface' : 'text-on-surface-variant'
                          }`}
                        >
                          {c.text}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <footer className="flex items-center justify-between gap-2 pt-3 border-t border-outline-variant">
              <span className="font-mono text-[12px] font-medium text-primary tabular-nums">
                {activeLevels.rr === '—'
                  ? activeLevels.ltf
                  : `R:R ${activeLevels.rr.replace('R', '')} : 1 · ${ltf}`}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenChart(activeSetup.pair)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-outline-variant text-on-surface font-body text-[12px] font-semibold hover:bg-surface-container-low transition-colors"
                >
                  <LineChart className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  <span>Chart</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onOpenLogTrade(activeSetup.pair, timeframe, activeLevels.bias, allChecksDone)
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-outline-variant text-on-surface font-body text-[12px] font-semibold hover:bg-surface-container-low transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Log</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyAll}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-primary text-on-primary font-body text-[12px] font-semibold hover:bg-primary-container transition-colors"
                >
                  {copiedSummary ? (
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedSummary ? 'Copied!' : 'Copy'}</span>
                </button>
              </div>
            </footer>
          </article>
        </section>

        {/* Mobile Watchlist Setups Cards */}
        <section aria-label="CRT Pair Watchlist" className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-[18px] font-semibold text-on-surface">
              Watchlist Setups ({filteredSetups.length})
            </h2>
            <span className="font-body text-[12px] text-on-surface-variant">
              နှိပ်ပြီး ရွေးချယ်ပါ
            </span>
          </div>
          {filteredSetups.length === 0 ? (
            <div className="bg-surface-container-lowest border border-outline-variant rounded-[16px] p-6 text-center">
              <p className="font-body text-[13px] text-on-surface-variant mb-3">
                No pairs match the current filter on {timeframe}.
              </p>
              <button
                type="button"
                onClick={() => {
                  onPhaseChange('ALL');
                  onCategoryChange('ALL');
                  onSearchChange('');
                }}
                className="px-4 py-1.5 rounded-full bg-primary text-on-primary text-[12px] font-semibold"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {filteredSetups.map((item) => {
                const lv = getLevels(item, timeframe);
                const isSelected = item.id === activeSetup.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectId(item.id)}
                    aria-pressed={isSelected}
                    className={`w-full text-left border rounded-[16px] p-4 flex flex-col gap-1.5 transition-colors duration-120 ${
                      isSelected
                        ? 'border-primary bg-surface-container-low'
                        : 'border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <div className="flex items-center gap-2">
                        <span className="font-body text-[16px] font-semibold text-on-surface">
                          {item.pair}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full font-body text-[11px] font-semibold ${getPhaseBadgeClass(lv.phase)}`}
                        >
                          {lv.phaseLabel}
                        </span>
                      </div>
                      <span className="font-mono text-[14px] font-medium text-on-surface tabular-nums">
                        {item.price}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="font-mono text-[12px] text-on-surface-variant tabular-nums">
                        H {lv.high} / L {lv.low}
                      </span>
                      <span
                        className={`font-mono text-[12px] font-medium tabular-nums ${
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
                    {lv.htfGate && (
                      <div className="flex items-center justify-between gap-2 w-full pt-0.5">
                        <span
                          className={`font-mono text-[11px] font-medium ${getHtfStatusTextClass(lv.htfGate)}`}
                        >
                          {lv.htfGate.statusLabel}
                        </span>
                        <span className="font-mono text-[10px] text-on-surface-variant tabular-nums">
                          D1 {lv.htfGate.d1Hit ? '✓' : '·'} · H4 {lv.htfGate.h4Hit ? '✓' : '·'}
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* DESKTOP LAYOUT (lg+) */}
      <div className="hidden lg:grid lg:grid-cols-12 gap-6 items-start">
        {/* Left Pane (7 cols): HTF CRT Setup Scanner Table */}
        <section className="lg:col-span-7 flex flex-col gap-3" aria-label="HTF CRT Range Monitor">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-[20px] font-semibold text-on-surface">
              CRT Setup Scanner · {filteredSetups.length} pairs
            </h2>
            <span className="font-body text-[12px] text-on-surface-variant">
              Pair တစ်ခုကို နှိပ်ပြီး Key Levels ကြည့်ပါ
            </span>
          </div>

          <div className="bg-surface-container-lowest border border-outline-variant rounded-[16px] overflow-hidden shadow-sm">
            {filteredSetups.length === 0 ? (
              <div className="p-10 text-center flex flex-col items-center gap-3">
                <p className="font-body text-[14px] text-on-surface-variant">
                  No setups match the current search or filter on {timeframe}.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onPhaseChange('ALL');
                    onCategoryChange('ALL');
                    onSearchChange('');
                  }}
                  className="px-4 py-2 rounded-full bg-primary text-on-primary text-[12px] font-semibold hover:bg-primary-container transition-colors"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[640px] overflow-y-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-surface-container-low border-b border-outline-variant sticky top-0 z-10">
                    <tr>
                      <th
                        scope="col"
                        className="px-4 py-3 font-body text-[12px] font-semibold text-on-surface-variant"
                      >
                        Pair / Live Price
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-3 font-body text-[12px] font-semibold text-on-surface-variant"
                      >
                        CRT High / Low
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-3 font-body text-[12px] font-semibold text-on-surface-variant"
                      >
                        AMD Phase
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-3 font-body text-[12px] font-semibold text-on-surface-variant"
                      >
                        Nested LTF
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-3 font-body text-[12px] font-semibold text-on-surface-variant text-right"
                      >
                        Target R:R
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant">
                    {filteredSetups.map((item) => {
                      const lv = getLevels(item, timeframe);
                      const isSelected = item.id === activeSetup.id;
                      const biasColor =
                        lv.bias === 'Bullish'
                          ? 'text-bullish'
                          : lv.bias === 'Bearish'
                            ? 'text-bearish'
                            : 'text-on-surface-variant';
                      return (
                        <tr
                          key={item.id}
                          onClick={() => onSelectId(item.id)}
                          aria-selected={isSelected}
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onSelectId(item.id);
                            }
                          }}
                          className={`cursor-pointer transition-colors duration-120 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary ${
                            isSelected
                              ? 'bg-surface-container-low'
                              : 'hover:bg-surface-container-low/70'
                          }`}
                        >
                          <td className="px-4 py-3">
                            <div className="flex flex-col">
                              <div className="flex items-center gap-2">
                                <span className="font-body text-[15px] font-semibold text-on-surface">
                                  {item.pair}
                                </span>
                                <span
                                  className={`font-mono text-[11px] font-medium tabular-nums ${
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
                              <span
                                className={`font-mono text-[12px] font-medium tabular-nums ${biasColor}`}
                              >
                                {item.price} · {lv.bias}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-col">
                              <span className="font-mono text-[12px] font-medium text-on-surface tabular-nums">
                                {lv.high} / {lv.low}
                              </span>
                              <span className="font-mono text-[12px] text-on-surface-variant tabular-nums">
                                EQ {lv.eq}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-col items-start gap-0.5">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-body text-[12px] font-semibold whitespace-nowrap ${getPhaseBadgeClass(lv.phase)}`}
                              >
                                {lv.phaseLabel}
                              </span>
                              {lv.htfGate && (
                                <span
                                  className={`font-mono text-[10px] font-medium whitespace-nowrap ${getHtfStatusTextClass(lv.htfGate)}`}
                                >
                                  {lv.htfGate.statusLabel}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-body text-[12px] text-on-surface whitespace-nowrap">
                              {lv.ltf}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span className="font-mono text-[13px] font-medium text-primary tabular-nums">
                              {lv.rr}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* Right Pane (5 cols): Key Levels & Nested Confluence Inspector */}
        <aside
          className="lg:col-span-5 flex flex-col gap-3 lg:sticky lg:top-24"
          aria-label="Key Levels Inspector"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-[20px] font-semibold text-on-surface">
              Key Levels &amp; Confluence
            </h2>
            <span className="font-body text-[12px] text-on-surface-variant">
              {activeSetup.sourceLabel}
            </span>
          </div>

          <article className="bg-surface-container-lowest border border-outline-variant rounded-[16px] p-6 shadow-sm flex flex-col gap-5">
            {/* Inspector Header */}
            <header className="flex items-start justify-between gap-3 pb-4 border-b border-outline-variant">
              <div className="flex flex-col gap-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-headline text-[24px] font-semibold text-on-surface leading-tight">
                    {activeSetup.pair} · {timeframe} CRT
                  </h3>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-body text-[12px] font-semibold ${getBiasBadgeClass(activeLevels.bias)}`}
                  >
                    {activeLevels.bias}
                  </span>
                </div>
                <p className="font-body text-[12px] text-on-surface-variant leading-relaxed">
                  {activeLevels.subtitle}
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="font-body text-[12px] font-semibold text-on-surface-variant block">
                  Live Price
                </span>
                <span className="font-mono text-[18px] font-semibold text-on-surface tabular-nums block">
                  {activeSetup.price}
                </span>
                <span
                  className={`font-mono text-[11px] font-medium tabular-nums ${
                    activeSetup.changePct > 0
                      ? 'text-bullish'
                      : activeSetup.changePct < 0
                        ? 'text-bearish'
                        : 'text-on-surface-variant'
                  }`}
                >
                  {activeSetup.changePct > 0 ? '+' : ''}
                  {activeSetup.changePct.toFixed(2)}%
                </span>
              </div>
            </header>

            {/* Visual CRT Range Diagram (SVG) */}
            <CrtRangeDiagram
              bias={activeLevels.bias}
              phase={activeLevels.phase}
              high={activeLevels.high}
              eq={activeLevels.eq}
              low={activeLevels.low}
            />

            {/* Key Levels Price Ladder */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between mb-1">
                <span className="font-body text-[12px] font-semibold text-on-surface-variant">
                  Key Price Levels
                </span>
                <span className="font-body text-[11px] text-on-surface-variant">
                  Click any row to copy
                </span>
              </div>

              <button
                type="button"
                onClick={() => handleCopySingle('high', 'CRT High', activeLevels.high)}
                className="w-full flex items-center justify-between px-4 py-2 rounded-[8px] bg-bullish-container text-on-bullish-container hover:opacity-90 transition-opacity"
              >
                <span className="font-body text-[12px] font-semibold">CRT High (Target / TP)</span>
                <span className="font-mono text-[14px] font-medium tabular-nums">
                  {copiedLevelKey === 'high' ? 'Copied' : activeLevels.high}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleCopySingle('eq', '50% EQ', activeLevels.eq)}
                className="w-full flex items-center justify-between px-4 py-2 rounded-[8px] bg-surface-container-low text-on-surface hover:bg-surface-container transition-colors"
              >
                <span className="font-body text-[12px] text-on-surface-variant">
                  50% Equilibrium (Mid)
                </span>
                <span className="font-mono text-[14px] font-medium tabular-nums">
                  {copiedLevelKey === 'eq' ? 'Copied' : activeLevels.eq}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleCopySingle('entry', `Entry (${ltf})`, activeLevels.entry)}
                className="w-full flex items-center justify-between px-4 py-2 rounded-[8px] bg-secondary-container text-on-secondary-container hover:opacity-90 transition-opacity"
              >
                <span className="font-body text-[12px] font-semibold">
                  Entry Zone ({ltf} FVG)
                </span>
                <span className="font-mono text-[14px] font-medium tabular-nums">
                  {copiedLevelKey === 'entry' ? 'Copied' : activeLevels.entry}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleCopySingle('low', 'CRT Low', activeLevels.low)}
                className="w-full flex items-center justify-between px-4 py-2 rounded-[8px] bg-surface-container-low text-on-surface hover:bg-surface-container transition-colors"
              >
                <span className="font-body text-[12px] text-on-surface-variant">
                  CRT Low (Range Low)
                </span>
                <span className="font-mono text-[14px] font-medium tabular-nums">
                  {copiedLevelKey === 'low' ? 'Copied' : activeLevels.low}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleCopySingle('sl', 'Invalidation SL', activeLevels.sl)}
                className="w-full flex items-center justify-between px-4 py-2 rounded-[8px] bg-bearish-container text-on-bearish-container hover:opacity-90 transition-opacity"
              >
                <span className="font-body text-[12px] font-semibold">
                  Invalidation (Sweep SL)
                </span>
                <span className="font-mono text-[14px] font-medium tabular-nums">
                  {copiedLevelKey === 'sl' ? 'Copied' : activeLevels.sl}
                </span>
              </button>
            </div>

            {/* H4 & D1 Key Level Gate */}
            {activeLevels.htfGate && (
              <div className="flex flex-col gap-2 pt-3 border-t border-outline-variant">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-body text-[12px] font-semibold text-on-surface-variant">
                    H4 &amp; D1 Key Level Gate
                  </span>
                  <span
                    className={`font-mono text-[11px] font-semibold ${getHtfStatusTextClass(activeLevels.htfGate)}`}
                  >
                    {activeLevels.htfGate.statusLabel}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div
                    className={`rounded-[10px] p-3 flex flex-col gap-1 ${getHtfBoxClass(activeLevels.htfGate.d1Hit)}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-body text-[11px] font-semibold">D1 Key Level</span>
                      {activeLevels.htfGate.d1Hit ? (
                        <CheckCircle2
                          className="w-3.5 h-3.5 text-bullish shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle
                          className="w-3.5 h-3.5 text-on-surface-variant shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <span className="font-mono text-[12px] font-semibold tabular-nums">
                      {activeLevels.htfGate.d1Hit
                        ? `${activeLevels.htfGate.d1Label} ${activeLevels.htfGate.d1Price}`
                        : 'Pending D1 KL'}
                    </span>
                    <div className="flex flex-col font-mono text-[10px] opacity-80 tabular-nums leading-snug pt-0.5">
                      <span>PDH {activeLevels.htfGate.pdh}</span>
                      <span>EQ {activeLevels.htfGate.d1Eq}</span>
                      <span>PDL {activeLevels.htfGate.pdl}</span>
                    </div>
                  </div>

                  <div
                    className={`rounded-[10px] p-3 flex flex-col gap-1 ${getHtfBoxClass(activeLevels.htfGate.h4Hit)}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-body text-[11px] font-semibold">H4 Key Level</span>
                      {activeLevels.htfGate.h4Hit ? (
                        <CheckCircle2
                          className="w-3.5 h-3.5 text-bullish shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle
                          className="w-3.5 h-3.5 text-on-surface-variant shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <span className="font-mono text-[12px] font-semibold tabular-nums">
                      {activeLevels.htfGate.h4Hit
                        ? `${activeLevels.htfGate.h4Label} ${activeLevels.htfGate.h4Price}`
                        : 'Pending H4 KL'}
                    </span>
                    <div className="flex flex-col font-mono text-[10px] opacity-80 tabular-nums leading-snug pt-0.5">
                      <span>PH4H {activeLevels.htfGate.ph4h}</span>
                      <span>EQ {activeLevels.htfGate.h4Eq}</span>
                      <span>PH4L {activeLevels.htfGate.ph4l}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* AMD Verification Gate */}
            <div className="flex flex-col gap-2 pt-3 border-t border-outline-variant">
              <span className="font-body text-[12px] font-semibold text-on-surface-variant">
                AMD Confirmation Gate
              </span>
              <ul className="flex flex-col gap-1.5">
                {activeLevels.checks.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => onToggleCheck(activeSetup.id, timeframe, c.id)}
                      className="w-full text-left flex items-center gap-2 py-1 px-1.5 -mx-1.5 rounded-[8px] hover:bg-surface-container-low transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      {c.done ? (
                        <CheckCircle2 className="w-4 h-4 text-bullish shrink-0" aria-hidden="true" />
                      ) : (
                        <Circle
                          className="w-4 h-4 text-on-surface-variant shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={`font-body text-[12px] ${
                          c.done ? 'text-on-surface' : 'text-on-surface-variant'
                        }`}
                      >
                        {c.text}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Footer Actions */}
            <footer className="flex items-center justify-between gap-2 pt-3 border-t border-outline-variant">
              <span className="font-mono text-[14px] font-medium text-primary tabular-nums whitespace-nowrap">
                {activeLevels.rr === '—'
                  ? 'R:R Pending'
                  : `R:R ${activeLevels.rr.replace('R', '')} : 1`}
              </span>
              <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                <button
                  type="button"
                  onClick={() => onOpenChart(activeSetup.pair)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full border border-outline-variant text-on-surface font-body text-[12px] font-semibold hover:bg-surface-container-low transition-colors whitespace-nowrap"
                >
                  <LineChart className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  <span>Chart</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onOpenLogTrade(activeSetup.pair, timeframe, activeLevels.bias, allChecksDone)
                  }
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full border border-outline-variant text-on-surface font-body text-[12px] font-semibold hover:bg-surface-container-low transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Log</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyAll}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-primary text-on-primary font-body text-[12px] font-semibold hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors whitespace-nowrap"
                >
                  {copiedSummary ? (
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedSummary ? 'Copied!' : 'Copy Levels'}</span>
                </button>
              </div>
            </footer>
          </article>
        </aside>
      </div>
    </div>
  );
}
