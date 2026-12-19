import { useEffect, useState } from 'react';
import {
  BarChart3,
  CandlestickChart,
  Clock,
  LineChart,
  Moon,
  Radar,
  ScanSearch,
  Sun,
} from 'lucide-react';
import type { AppView, Period, Timeframe } from '../types/crt';

interface HeaderProps {
  activeView: AppView;
  onViewChange: (view: AppView) => void;
  timeframe: Timeframe;
  onTimeframeChange: (tf: Timeframe) => void;
  period: Period;
  onPeriodChange: (period: Period) => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

const TIMEFRAMES: Timeframe[] = ['D1', 'H4', 'H1', 'M30', 'M15'];
const PERIODS: Period[] = ['7D', '30D', '90D'];

function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, totalSeconds);
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

export function Header({
  activeView,
  onViewChange,
  timeframe,
  onTimeframeChange,
  period,
  onPeriodChange,
  isDark,
  onToggleTheme,
}: HeaderProps) {
  // Starts at 01:42:18 matching the Stitch design export and ticks down live
  const [secondsLeft, setSecondsLeft] = useState(1 * 3600 + 42 * 60 + 18);

  useEffect(() => {
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 2 * 3600));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const fullTime = formatCountdown(secondsLeft);
  const shortTime = fullTime.slice(0, 5);

  return (
    <header className="bg-surface-container-lowest border-b border-outline-variant sticky top-0 z-20 transition-colors duration-150">
      <div className="max-w-[1360px] mx-auto px-4 lg:px-6 py-3 lg:py-4 flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
        {/* Top Row on Mobile / Left Zone on Desktop */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 lg:gap-4 min-w-0">
            <div className="w-9 h-9 lg:w-10 lg:h-10 shrink-0 rounded-[12px] bg-primary text-on-primary flex items-center justify-center">
              <CandlestickChart className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="font-headline text-[22px] lg:text-[24px] font-semibold text-on-surface leading-tight tracking-normal truncate">
                CRT Pulse
              </h1>
              <p className="font-body text-[12px] leading-[16px] text-on-surface-variant truncate hidden sm:block">
                {activeView === 'scanner'
                  ? 'Candle Range Theory · Setup & Key Levels'
                  : activeView === 'chart'
                    ? 'Live Candlestick Chart · Real-Time CRT Levels'
                    : activeView === 'analyze'
                      ? 'Chart Screenshot Analyzer · CRT & H4/D1 Key Levels'
                      : 'Trading Analytics · Performance & AMD Compliance'}
              </p>
              <p className="font-body text-[11px] leading-[14px] text-on-surface-variant truncate sm:hidden">
                {activeView === 'scanner'
                  ? 'Setup & Key Levels'
                  : activeView === 'chart'
                    ? 'Live Free Chart'
                    : activeView === 'analyze'
                      ? 'Chart Analyzer'
                      : 'Trading Analytics'}
              </p>
            </div>
          </div>

          {/* Mobile right controls: Killzone + theme */}
          <div className="flex items-center gap-2 lg:hidden shrink-0">
            <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container">
              <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="font-body text-[11px] font-semibold whitespace-nowrap">NY Live</span>
              <span className="font-mono text-[11px] font-medium tabular-nums">{shortTime}</span>
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="w-8 h-8 rounded-full inline-flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low border border-outline-variant transition-colors"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Center/Right Navigation & Controls */}
        <div className="flex items-center justify-between lg:justify-end gap-2 lg:gap-4 overflow-x-auto no-scrollbar">
          {/* Primary View Switcher */}
          <nav
            aria-label="Workspace view"
            className="inline-flex items-center p-1 rounded-full bg-surface-container-low border border-outline-variant gap-1 shrink-0"
          >
            <button
              type="button"
              onClick={() => onViewChange('scanner')}
              aria-pressed={activeView === 'scanner'}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-semibold whitespace-nowrap shrink-0 transition-colors duration-120 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                activeView === 'scanner'
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <Radar className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Scanner</span>
            </button>
            <button
              type="button"
              onClick={() => onViewChange('chart')}
              aria-pressed={activeView === 'chart'}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-semibold whitespace-nowrap shrink-0 transition-colors duration-120 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                activeView === 'chart'
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <LineChart className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Chart</span>
            </button>
            <button
              type="button"
              onClick={() => onViewChange('analyze')}
              aria-pressed={activeView === 'analyze'}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-semibold whitespace-nowrap shrink-0 transition-colors duration-120 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                activeView === 'analyze'
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <ScanSearch className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Analyze</span>
            </button>
            <button
              type="button"
              onClick={() => onViewChange('analytics')}
              aria-pressed={activeView === 'analytics'}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-semibold whitespace-nowrap shrink-0 transition-colors duration-120 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                activeView === 'analytics'
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Analytics</span>
            </button>
          </nav>

          {/* Desktop Killzone Status Chip */}
          <div className="hidden lg:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-secondary-container text-on-secondary-container shrink-0">
            <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="font-body text-[12px] font-semibold whitespace-nowrap">
              NY Killzone · Live
            </span>
            <span className="font-mono text-[12px] font-medium tabular-nums">{fullTime}</span>
          </div>

          {/* Contextual Switcher: Timeframe (Scanner / Chart) or Period (Analytics) */}
          {activeView === 'scanner' || activeView === 'chart' ? (
            <div
              className="inline-flex items-center p-1 rounded-full bg-surface-container-low border border-outline-variant gap-1 shrink-0"
              role="group"
              aria-label="Reference Timeframe"
            >
              {TIMEFRAMES.map((tf) => {
                const active = timeframe === tf;
                return (
                  <button
                    key={tf}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onTimeframeChange(tf)}
                    className={`px-3 py-1 rounded-full font-body text-[12px] font-semibold whitespace-nowrap shrink-0 transition-colors duration-120 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {tf}
                  </button>
                );
              })}
            </div>
          ) : activeView === 'analytics' ? (
            <div
              className="inline-flex items-center p-1 rounded-full bg-surface-container-low border border-outline-variant gap-1 shrink-0"
              role="group"
              aria-label="Analytics Period"
            >
              {PERIODS.map((p) => {
                const active = period === p;
                return (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onPeriodChange(p)}
                    className={`px-3 py-1 rounded-full font-body text-[12px] font-semibold whitespace-nowrap shrink-0 transition-colors duration-120 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
          ) : null}

          {/* Desktop Theme Toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Light mode' : 'Dark mode'}
            className="hidden lg:inline-flex w-9 h-9 rounded-full items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low border border-outline-variant transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </header>
  );
}
