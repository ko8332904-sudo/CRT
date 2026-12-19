import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { AnalyticsView } from './components/AnalyticsView';
import { ChartAnalyzeView } from './components/ChartAnalyzeView';
import { Header } from './components/Header';
import { LiveChartView } from './components/LiveChartView';
import { LogTradeModal } from './components/LogTradeModal';
import { ScannerView } from './components/ScannerView';
import { INITIAL_SETUPS, INITIAL_TRADES } from './data/crtData';
import type {
  AppView,
  ClosedTrade,
  CrtSetup,
  Killzone,
  LiveMarketResponse,
  MarketCategory,
  Period,
  Phase,
  SetupPhase,
  Timeframe,
} from './types/crt';

const STORAGE_KEYS = {
  checkOverrides: 'crt-pulse-checks-v2',
  trades: 'crt-pulse-trades-v1',
  risk: 'crt-pulse-risk-v1',
  theme: 'crt-pulse-theme-v1',
};

type CheckOverrides = Record<string, Record<string, boolean>>;

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface LogDefaults {
  pair: string;
  timeframe: Timeframe;
  bias: string;
  gate3: boolean;
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('scanner');
  const [timeframe, setTimeframe] = useState<Timeframe>('H4');
  const [activePhase, setActivePhase] = useState<Phase>('ALL');
  const [activeCategory, setActiveCategory] = useState<MarketCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>('EURUSD');

  const [period, setPeriod] = useState<Period>('30D');
  const [killzone, setKillzone] = useState<Killzone>('ALL');

  const [rawSetups, setRawSetups] = useState<CrtSetup[]>(INITIAL_SETUPS);
  const [checkOverrides, setCheckOverrides] = useState<CheckOverrides>(() =>
    readStorage<CheckOverrides>(STORAGE_KEYS.checkOverrides, {})
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isLiveConnected, setIsLiveConnected] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [liveError, setLiveError] = useState<string | null>(null);

  const [trades, setTrades] = useState<ClosedTrade[]>(() =>
    readStorage<ClosedTrade[]>(STORAGE_KEYS.trades, INITIAL_TRADES)
  );
  const [riskPerR, setRiskPerR] = useState<number>(() =>
    readStorage<number>(STORAGE_KEYS.risk, 250)
  );
  const [isDark, setIsDark] = useState<boolean>(() =>
    readStorage<boolean>(STORAGE_KEYS.theme, false)
  );

  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logDefaults, setLogDefaults] = useState<LogDefaults>({
    pair: 'EURUSD',
    timeframe: 'H4',
    bias: 'Bullish',
    gate3: true,
  });

  const [toast, setToast] = useState<string | null>(null);

  const fetchLiveMarket = useCallback(async (tf: Timeframe, force = false) => {
    setIsLoading(true);
    try {
      const qs = force ? `?tf=${encodeURIComponent(tf)}&force=1` : `?tf=${encodeURIComponent(tf)}`;
      const res = await fetch(`/api/market${qs}`, { cache: 'no-store' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as LiveMarketResponse;
      if (!Array.isArray(data.items) || data.items.length === 0) {
        throw new Error('No market quotes returned');
      }

      setRawSetups((prev) => {
        const prevMap = new Map(prev.map((s) => [s.id, s]));
        return data.items.map((item) => {
          const existing = prevMap.get(item.id);
          return {
            id: item.id,
            pair: item.pair,
            price: item.price,
            category: item.category,
            sourceLabel: item.sourceLabel,
            changePct: item.changePct,
            byTimeframe: {
              ...(existing?.byTimeframe ?? {}),
              [tf]: item.levels,
            },
          };
        });
      });

      setIsLiveConnected(true);
      setLastUpdated(data.updatedAt);
      setLiveError(null);
    } catch {
      setLiveError('Live market feed temporarily unavailable — showing last loaded prices.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Fetch on mount and whenever timeframe changes
  useEffect(() => {
    void fetchLiveMarket(timeframe, false);
  }, [timeframe, fetchLiveMarket]);

  // Auto-refresh live prices every 30 seconds while viewing Scanner or Chart
  useEffect(() => {
    if (activeView === 'analytics' || activeView === 'analyze') return;
    const id = window.setInterval(() => {
      void fetchLiveMarket(timeframe, false);
    }, 30_000);
    return () => window.clearInterval(id);
  }, [activeView, timeframe, fetchLiveMarket]);

  // Apply manual checklist overrides cleanly on top of live data
  const setups = useMemo<CrtSetup[]>(() => {
    return rawSetups.map((s) => {
      const nextByTf: CrtSetup['byTimeframe'] = { ...s.byTimeframe };
      for (const key of Object.keys(nextByTf) as Timeframe[]) {
        const lv = nextByTf[key];
        if (!lv) continue;
        const overrideKey = `${s.id}:${key}`;
        const overrides = checkOverrides[overrideKey];
        if (!overrides) continue;

        const nextChecks = lv.checks.map((c) =>
          typeof overrides[c.id] === 'boolean' ? { ...c, done: overrides[c.id] } : c
        );
        const doneCount = nextChecks.filter((c) => c.done).length;
        const allDone = nextChecks.length > 0 && doneCount === nextChecks.length;
        const htfBlocked = Boolean(lv.htfGate && !lv.htfGate.bothConfirmed);
        const nextPhase: SetupPhase =
          allDone && !htfBlocked ? 'REENTRY' : doneCount >= 2 ? 'SWEEP' : 'RANGE';
        const nextLabel =
          nextPhase === 'REENTRY'
            ? 'Confirmed'
            : allDone && htfBlocked
              ? lv.htfGate!.statusLabel
              : nextPhase === 'SWEEP'
                ? 'Sweep'
                : 'Range Set';

        nextByTf[key] = {
          ...lv,
          checks: nextChecks,
          phase: nextPhase,
          phaseLabel: nextLabel,
        };
      }
      return {
        ...s,
        byTimeframe: nextByTf,
      };
    });
  }, [rawSetups, checkOverrides]);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, JSON.stringify(isDark));
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.checkOverrides, JSON.stringify(checkOverrides));
    } catch {
      // Ignore storage errors
    }
  }, [checkOverrides]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.trades, JSON.stringify(trades));
    } catch {
      // Ignore storage errors
    }
  }, [trades]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.risk, JSON.stringify(riskPerR));
    } catch {
      // Ignore storage errors
    }
  }, [riskPerR]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((current) => (current === msg ? null : current));
    }, 2000);
  };

  const handleCopyText = (text: string, label: string) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    showToast(label);
  };

  const handleToggleCheck = (setupId: string, tf: Timeframe, checkId: string) => {
    const currentSetup = setups.find((s) => s.id === setupId);
    const currentDone =
      currentSetup?.byTimeframe[tf]?.checks.find((c) => c.id === checkId)?.done ?? false;
    const key = `${setupId}:${tf}`;

    setCheckOverrides((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] ?? {}),
        [checkId]: !currentDone,
      },
    }));
  };

  const handleSaveTrade = (trade: ClosedTrade) => {
    setTrades((prev) => [trade, ...prev]);
    showToast(`Logged ${trade.pair} (${trade.outcomeR >= 0 ? '+' : ''}${trade.outcomeR}R)`);
    setActiveView('analytics');
  };

  const handleDeleteTrade = (id: string) => {
    setTrades((prev) => prev.filter((t) => t.id !== id));
    showToast('Trade removed');
  };

  const handleOpenLogFromScanner = (
    pair: string,
    tf: Timeframe,
    bias: string,
    gate3: boolean
  ) => {
    setLogDefaults({ pair, timeframe: tf, bias, gate3 });
    setLogModalOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface transition-colors duration-150">
      <Header
        activeView={activeView}
        onViewChange={setActiveView}
        timeframe={timeframe}
        onTimeframeChange={setTimeframe}
        period={period}
        onPeriodChange={setPeriod}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
      />

      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 lg:px-6 py-4 lg:py-6 flex flex-col gap-6">
        {activeView === 'scanner' ? (
          <ScannerView
            setups={setups}
            timeframe={timeframe}
            selectedId={selectedId}
            onSelectId={setSelectedId}
            activePhase={activePhase}
            onPhaseChange={setActivePhase}
            activeCategory={activeCategory}
            onCategoryChange={setActiveCategory}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            isLoading={isLoading}
            isLiveConnected={isLiveConnected}
            lastUpdated={lastUpdated}
            liveError={liveError}
            onRefresh={() => void fetchLiveMarket(timeframe, true)}
            onToggleCheck={handleToggleCheck}
            onCopyText={handleCopyText}
            onOpenLogTrade={handleOpenLogFromScanner}
            onOpenChart={(pair) => {
              setSelectedId(pair);
              setActiveView('chart');
            }}
          />
        ) : activeView === 'chart' ? (
          <LiveChartView
            pair={selectedId}
            onSelectPair={setSelectedId}
            timeframe={timeframe}
            onTimeframeChange={setTimeframe}
            setups={setups}
            isDark={isDark}
          />
        ) : activeView === 'analyze' ? (
          <ChartAnalyzeView
            onCopyText={handleCopyText}
            onOpenChart={(pair, tf) => {
              setSelectedId(pair);
              if (tf) setTimeframe(tf);
              setActiveView('chart');
            }}
            onOpenLogTrade={handleOpenLogFromScanner}
          />
        ) : (
          <AnalyticsView
            period={period}
            killzone={killzone}
            onKillzoneChange={setKillzone}
            trades={trades}
            onDeleteTrade={handleDeleteTrade}
            riskPerR={riskPerR}
            onRiskPerRChange={setRiskPerR}
            onOpenLogTrade={() => {
              setLogDefaults({
                pair: selectedId,
                timeframe,
                bias: 'Bullish',
                gate3: true,
              });
              setLogModalOpen(true);
            }}
          />
        )}
      </main>

      <LogTradeModal
        key={`${logDefaults.pair}-${logDefaults.timeframe}-${logDefaults.bias}-${logModalOpen}`}
        open={logModalOpen}
        onClose={() => setLogModalOpen(false)}
        onSave={handleSaveTrade}
        defaultPair={logDefaults.pair}
        defaultTimeframe={logDefaults.timeframe}
        defaultBias={logDefaults.bias}
        defaultGate3={logDefaults.gate3}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-on-surface text-surface text-[12px] font-semibold shadow-lg animate-crt-enter"
        >
          <Check className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
