import { useMemo, useState } from 'react';
import {
  Plus,
  Scale,
  Trash2,
  TrendingUp,
  Wallet,
  Zap,
} from 'lucide-react';
import { ANALYTICS_DATA } from '../data/crtData';
import type { ClosedTrade, Killzone, Period } from '../types/crt';
import { EquityCurveChart } from './EquityCurveChart';

interface AnalyticsViewProps {
  period: Period;
  killzone: Killzone;
  onKillzoneChange: (kz: Killzone) => void;
  trades: ClosedTrade[];
  onDeleteTrade: (id: string) => void;
  riskPerR: number;
  onRiskPerRChange: (amount: number) => void;
  onOpenLogTrade: () => void;
}

function formatUsd(val: number): string {
  const abs = Math.abs(Math.round(val)).toLocaleString();
  return val >= 0 ? `+$${abs}` : `-$${abs}`;
}

function formatR(val: number): string {
  return val >= 0 ? `+${val.toFixed(1)}R` : `${val.toFixed(1)}R`;
}

function getBarColor(accent: 'bullish' | 'primary' | 'secondary' | 'outline'): string {
  if (accent === 'bullish') return 'bg-bullish';
  if (accent === 'primary') return 'bg-primary';
  if (accent === 'secondary') return 'bg-secondary';
  return 'bg-outline';
}

function getPairTextColor(accent: 'bullish' | 'primary' | 'secondary' | 'outline'): string {
  if (accent === 'bullish') return 'text-bullish';
  if (accent === 'primary') return 'text-primary';
  if (accent === 'secondary') return 'text-secondary';
  return 'text-on-surface-variant';
}

export function AnalyticsView({
  period,
  killzone,
  onKillzoneChange,
  trades,
  onDeleteTrade,
  riskPerR,
  onRiskPerRChange,
  onOpenLogTrade,
}: AnalyticsViewProps) {
  const [editingRisk, setEditingRisk] = useState(false);
  const [riskDraft, setRiskDraft] = useState(String(riskPerR));

  const customTrades = useMemo(() => trades.filter((t) => t.isCustom), [trades]);

  const baseMetrics = ANALYTICS_DATA[period][killzone];

  // Dynamically blend any user-logged custom trades into KPI metrics & curve
  const metrics = useMemo(() => {
    const relevantCustom =
      killzone === 'ALL' ? customTrades : customTrades.filter((t) => t.kz === killzone);

    if (relevantCustom.length === 0) return baseMetrics;

    const addedR = relevantCustom.reduce((acc, t) => acc + t.outcomeR, 0);
    const addedWins = relevantCustom.filter((t) => t.outcomeR > 0).length;
    const totalSetups = baseMetrics.totalSetups + relevantCustom.length;
    const wins = baseMetrics.wins + addedWins;
    const winRatePct = totalSetups > 0 ? ((wins / totalSetups) * 100).toFixed(1) : '0.0';
    const netR = Number((baseMetrics.netR + addedR).toFixed(1));

    const updatedCurve = [...baseMetrics.curve];
    let running = baseMetrics.netR;
    relevantCustom.forEach((t, idx) => {
      running = Number((running + t.outcomeR).toFixed(1));
      updatedCurve.push({
        label: t.date.split('·')[0].trim() || `New ${idx + 1}`,
        r: running,
        detail: `${t.pair} ${formatR(t.outcomeR)}`,
      });
    });

    return {
      ...baseMetrics,
      wins,
      totalSetups,
      winRate: `${winRatePct}%`,
      netR,
      curve: updatedCurve,
      sessionCounts: {
        all: baseMetrics.sessionCounts.all + customTrades.length,
        ny: baseMetrics.sessionCounts.ny + customTrades.filter((t) => t.kz === 'NY').length,
        london:
          baseMetrics.sessionCounts.london + customTrades.filter((t) => t.kz === 'LONDON').length,
      },
    };
  }, [baseMetrics, customTrades, killzone]);

  const filteredTrades = useMemo(() => {
    return killzone === 'ALL' ? trades : trades.filter((t) => t.kz === killzone);
  }, [trades, killzone]);

  const commitRisk = () => {
    const parsed = Number(riskDraft);
    if (Number.isFinite(parsed) && parsed >= 10 && parsed <= 100000) {
      onRiskPerRChange(Math.round(parsed));
    } else {
      setRiskDraft(String(riskPerR));
    }
    setEditingRisk(false);
  };

  return (
    <div className="flex flex-col gap-4 lg:gap-6 animate-crt-enter">
      {/* Top Killzone Filter Row */}
      <section
        aria-label="Session Filter"
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 max-w-full">
          <span className="hidden sm:inline font-body text-[12px] font-semibold text-on-surface-variant mr-1 whitespace-nowrap">
            Killzone Filter:
          </span>

          <button
            type="button"
            aria-pressed={killzone === 'ALL'}
            onClick={() => onKillzoneChange('ALL')}
            className={`shrink-0 px-3.5 py-1.5 rounded-full font-body text-[12px] font-semibold whitespace-nowrap transition-colors duration-120 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              killzone === 'ALL'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:bg-surface-container-low'
            }`}
          >
            All Sessions ({metrics.sessionCounts.all})
          </button>

          <button
            type="button"
            aria-pressed={killzone === 'NY'}
            onClick={() => onKillzoneChange('NY')}
            className={`shrink-0 px-3.5 py-1.5 rounded-full font-body text-[12px] font-semibold whitespace-nowrap transition-colors duration-120 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              killzone === 'NY'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:bg-surface-container-low'
            }`}
          >
            NY Killzone ({metrics.sessionCounts.ny})
          </button>

          <button
            type="button"
            aria-pressed={killzone === 'LONDON'}
            onClick={() => onKillzoneChange('LONDON')}
            className={`shrink-0 px-3.5 py-1.5 rounded-full font-body text-[12px] font-semibold whitespace-nowrap transition-colors duration-120 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              killzone === 'LONDON'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:bg-surface-container-low'
            }`}
          >
            London Killzone ({metrics.sessionCounts.london})
          </button>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {editingRisk ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                commitRisk();
              }}
              className="flex items-center gap-1.5"
            >
              <label htmlFor="risk-per-r-input" className="text-[12px] text-on-surface-variant">
                1R = $
              </label>
              <input
                id="risk-per-r-input"
                type="number"
                min={10}
                max={100000}
                value={riskDraft}
                onChange={(e) => setRiskDraft(e.target.value)}
                onBlur={commitRisk}
                autoFocus
                className="w-20 px-2 py-0.5 rounded-[8px] border border-primary bg-surface-container-lowest text-on-surface font-mono text-[12px] tabular-nums"
              />
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setRiskDraft(String(riskPerR));
                setEditingRisk(true);
              }}
              title="Click to adjust dollar risk per 1R"
              className="font-body text-[12px] text-on-surface-variant hover:text-primary transition-colors tabular-nums"
            >
              Verified CRT Journal · 1R = ${riskPerR}
            </button>
          )}
        </div>
      </section>

      {/* 4-Column Top KPI Strip (2x2 on mobile matching Mobile Analytics HTML) */}
      <section
        aria-label="Key Performance Metrics"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4 items-stretch"
      >
        <article className="bg-surface-container-lowest border border-outline-variant rounded-[16px] p-4 lg:p-6 flex flex-col justify-between gap-1.5 lg:gap-2 h-full">
          <div className="flex items-center justify-between gap-1">
            <span className="font-body text-[12px] font-semibold text-on-surface-variant">
              <span className="hidden sm:inline">Win Rate (Re-entry)</span>
              <span className="sm:hidden">Win Rate</span>
            </span>
            <TrendingUp className="hidden sm:block w-4 h-4 text-bullish" aria-hidden="true" />
          </div>
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <span className="font-mono text-[24px] lg:text-[36px] leading-tight font-bold text-on-surface tabular-nums">
              {metrics.winRate}
            </span>
            <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full bg-bullish-container text-on-bullish-container font-mono text-[12px] font-medium tabular-nums">
              {metrics.winDelta}
            </span>
          </div>
          <span className="font-body text-[12px] text-on-surface-variant tabular-nums">
            <span className="hidden sm:inline">
              {metrics.wins} wins / {metrics.totalSetups} setups
            </span>
            <span className="sm:hidden text-bullish">{metrics.winDelta} vs prior</span>
          </span>
        </article>

        <article className="bg-surface-container-lowest border border-outline-variant rounded-[16px] p-4 lg:p-6 flex flex-col justify-between gap-1.5 lg:gap-2 h-full">
          <div className="flex items-center justify-between gap-1">
            <span className="font-body text-[12px] font-semibold text-on-surface-variant">
              Avg Realized R:R
            </span>
            <Scale className="hidden sm:block w-4 h-4 text-primary" aria-hidden="true" />
          </div>
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <span className="font-mono text-[24px] lg:text-[36px] leading-tight font-bold text-on-surface tabular-nums">
              {metrics.avgRR}
            </span>
            <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-mono text-[12px] font-medium tabular-nums">
              PF {metrics.profitFactor}
            </span>
          </div>
          <span className="font-body text-[12px] text-on-surface-variant tabular-nums">
            <span className="hidden sm:inline">Target benchmark: 2.50R</span>
            <span className="sm:hidden">Profit Factor {metrics.profitFactor}</span>
          </span>
        </article>

        <article className="bg-surface-container-lowest border border-outline-variant rounded-[16px] p-4 lg:p-6 flex flex-col justify-between gap-1.5 lg:gap-2 h-full">
          <div className="flex items-center justify-between gap-1">
            <span className="font-body text-[12px] font-semibold text-on-surface-variant">
              Net Return
            </span>
            <Wallet className="hidden sm:block w-4 h-4 text-bullish" aria-hidden="true" />
          </div>
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <span
              className={`font-mono text-[24px] lg:text-[36px] leading-tight font-bold tabular-nums ${
                metrics.netR >= 0 ? 'text-bullish' : 'text-bearish'
              }`}
            >
              {formatR(metrics.netR)}
            </span>
            <span className="hidden sm:inline font-mono text-[14px] font-medium text-on-surface-variant tabular-nums">
              {formatUsd(metrics.netR * riskPerR)}
            </span>
          </div>
          <span className="font-body text-[12px] text-on-surface-variant tabular-nums">
            <span className="hidden sm:inline">Max drawdown: {metrics.maxDrawdown}</span>
            <span className="sm:hidden font-mono">{formatUsd(metrics.netR * riskPerR)}</span>
          </span>
        </article>

        <article className="bg-surface-container-lowest border border-outline-variant rounded-[16px] p-4 lg:p-6 flex flex-col justify-between gap-1.5 lg:gap-2 h-full">
          <div className="flex items-center justify-between gap-1">
            <span className="font-body text-[12px] font-semibold text-on-surface-variant">
              Best Killzone
            </span>
            <Zap className="hidden sm:block w-4 h-4 text-secondary" aria-hidden="true" />
          </div>
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <span className="font-headline text-[22px] lg:text-[32px] leading-tight font-semibold text-on-surface">
              {metrics.bestKillzone}
            </span>
            <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full bg-bullish-container text-on-bullish-container font-mono text-[12px] font-medium tabular-nums">
              {metrics.bestKillzoneWR}
            </span>
          </div>
          <span className="font-body text-[12px] text-on-surface-variant tabular-nums">
            <span className="hidden sm:inline">{metrics.bestKillzoneSub}</span>
            <span className="sm:hidden font-mono text-bullish">{metrics.bestKillzoneWR} WR</span>
          </span>
        </article>
      </section>

      {/* Dual-Pane Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-stretch">
        {/* Left Pane (7 cols): Cumulative R-Multiple Equity Curve */}
        <section
          className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded-[16px] p-4 lg:p-6 flex flex-col justify-between gap-4 h-full order-2 lg:order-1"
          aria-label="Equity Curve"
        >
          <header className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-[18px] lg:text-[20px] font-semibold text-on-surface">
                Cumulative R-Multiple Curve
              </h2>
              <p className="font-body text-[12px] text-on-surface-variant">
                Steady compounding from 3-Step AMD Gate setups
              </p>
            </div>
            <span
              className={`font-mono text-[14px] font-medium tabular-nums shrink-0 ${
                metrics.netR >= 0 ? 'text-bullish' : 'text-bearish'
              }`}
            >
              {formatR(metrics.netR)}
            </span>
          </header>

          <EquityCurveChart points={metrics.curve} riskPerR={riskPerR} />

          {/* Timeframe Matrix */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {metrics.timeframes.map((tf) => (
              <div
                key={tf.label}
                className="p-3.5 rounded-[12px] bg-surface-container-low flex flex-col gap-0.5"
              >
                <span className="font-body text-[12px] font-semibold text-on-surface-variant">
                  {tf.label}
                </span>
                <span
                  className={`font-mono text-[18px] font-semibold tabular-nums ${
                    tf.accent === 'bullish'
                      ? 'text-bullish'
                      : tf.accent === 'primary'
                        ? 'text-primary'
                        : 'text-on-surface'
                  }`}
                >
                  {tf.winRate}
                </span>
                <span className="font-body text-[12px] text-on-surface-variant tabular-nums">
                  {tf.meta}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Right Pane (5 cols): AMD Gate Impact & Top Pairs */}
        <aside
          className="lg:col-span-5 bg-surface-container-lowest border border-outline-variant rounded-[16px] p-4 lg:p-6 flex flex-col justify-between gap-5 h-full order-1 lg:order-2"
          aria-label="Setup Breakdown"
        >
          {/* AMD Gate Compliance Comparison */}
          <div className="flex flex-col gap-2.5">
            <div>
              <h2 className="font-headline text-[18px] lg:text-[20px] font-semibold text-on-surface">
                AMD Gate Compliance Impact
              </h2>
              <p className="font-body text-[12px] text-on-surface-variant">
                Waiting for Re-entry + M15 FVG doubles expectancy
              </p>
            </div>

            <div className="p-3.5 rounded-[12px] bg-bullish-container text-on-bullish-container flex items-center justify-between gap-3">
              <div className="flex flex-col">
                <span className="font-body text-[12px] font-semibold">
                  3/3 Gate Confirmed (Re-entry)
                </span>
                <span className="font-body text-[12px] tabular-nums opacity-90">
                  {metrics.gate3Count} setups · {metrics.gate3NetR}
                </span>
              </div>
              <span className="font-mono text-[18px] font-semibold tabular-nums">
                {metrics.gate3WR}
              </span>
            </div>

            <div className="p-3.5 rounded-[12px] bg-warning-container text-on-warning-container flex items-center justify-between gap-3">
              <div className="flex flex-col">
                <span className="font-body text-[12px] font-semibold">
                  2/3 Early Entry (Sweep Only)
                </span>
                <span className="font-body text-[12px] tabular-nums opacity-90">
                  {metrics.gate2Count} setups · {metrics.gate2NetR}
                </span>
              </div>
              <span className="font-mono text-[18px] font-semibold tabular-nums">
                {metrics.gate2WR}
              </span>
            </div>
          </div>

          {/* Net R by Pair */}
          <div className="flex flex-col gap-3 pt-4 border-t border-outline-variant">
            <h3 className="font-headline text-[16px] font-semibold text-on-surface">
              Net R by Pair
            </h3>
            <div className="flex flex-col gap-3">
              {metrics.pairs.map((p) => (
                <div key={p.pair} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="font-body text-[12px] font-semibold text-on-surface">
                      {p.pair}
                    </span>
                    <span
                      className={`font-mono text-[12px] font-medium tabular-nums ${getPairTextColor(p.accent)}`}
                    >
                      {formatR(p.netR)} ({p.winRate})
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-surface-container-low overflow-hidden">
                    <div
                      className={`h-2 rounded-full transition-all duration-300 ${getBarColor(p.accent)}`}
                      style={{ width: `${Math.max(4, Math.min(100, p.widthPct))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {/* Recent Closed CRT Setups */}
      <section className="flex flex-col gap-3" aria-label="Closed CRT Setups">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-[18px] lg:text-[20px] font-semibold text-on-surface">
              Recent Closed CRT Setups
            </h2>
            <p className="font-body text-[12px] text-on-surface-variant">
              Showing {filteredTrades.length} executed trade{filteredTrades.length === 1 ? '' : 's'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenLogTrade}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-primary text-on-primary font-body text-[12px] font-semibold hover:bg-primary-container transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Log Closed Trade</span>
          </button>
        </div>

        {/* Mobile Cards Feed (< md) */}
        <div className="md:hidden flex flex-col gap-2">
          {filteredTrades.map((t) => {
            const win = t.outcomeR >= 0;
            return (
              <article
                key={t.id}
                className="bg-surface-container-lowest border border-outline-variant rounded-[16px] p-4 flex items-center justify-between gap-3"
              >
                <div className="flex flex-col min-w-0">
                  <span className="font-body text-[15px] font-semibold text-on-surface truncate">
                    {t.pair}
                  </span>
                  <span className="font-body text-[12px] text-on-surface-variant truncate">
                    {t.type} · {t.kz === 'NY' ? 'NY Open' : 'London'}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`font-mono text-[14px] font-semibold tabular-nums ${
                      win ? 'text-bullish' : 'text-bearish'
                    }`}
                  >
                    {formatR(t.outcomeR)}
                  </span>
                  {t.isCustom && (
                    <button
                      type="button"
                      aria-label={`Delete trade ${t.pair}`}
                      onClick={() => onDeleteTrade(t.id)}
                      className="p-1 text-on-surface-variant hover:text-bearish"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        {/* Desktop Standard Table (md+) */}
        <div className="hidden md:block bg-surface-container-lowest border border-outline-variant rounded-[16px] overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th
                    scope="col"
                    className="px-4 py-3 font-body text-[12px] font-semibold text-on-surface-variant"
                  >
                    Date / Killzone
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-body text-[12px] font-semibold text-on-surface-variant"
                  >
                    Pair / TF
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-body text-[12px] font-semibold text-on-surface-variant"
                  >
                    CRT Setup Type
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-body text-[12px] font-semibold text-on-surface-variant"
                  >
                    AMD Gate
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-body text-[12px] font-semibold text-on-surface-variant text-right"
                  >
                    Outcome
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {filteredTrades.map((t) => {
                  const win = t.outcomeR >= 0;
                  return (
                    <tr
                      key={t.id}
                      className="hover:bg-surface-container-low/70 transition-colors duration-120"
                    >
                      <td className="px-4 py-4">
                        <span className="font-mono text-[12px] font-medium text-on-surface-variant tabular-nums whitespace-nowrap">
                          {t.date}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span className="font-body text-[15px] font-semibold text-on-surface whitespace-nowrap">
                          {t.pair}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span className="font-body text-[14px] text-on-surface">{t.type}</span>
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full font-body text-[12px] font-semibold whitespace-nowrap ${
                            t.gate.startsWith('3/3')
                              ? 'bg-secondary-container text-on-secondary-container'
                              : 'bg-warning-container text-on-warning-container'
                          }`}
                        >
                          {t.gate}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <span
                            className={`font-mono text-[14px] font-medium tabular-nums ${
                              win ? 'text-bullish' : 'text-bearish'
                            }`}
                          >
                            {formatR(t.outcomeR)}
                          </span>
                          {t.isCustom && (
                            <button
                              type="button"
                              aria-label={`Remove ${t.pair} trade`}
                              onClick={() => onDeleteTrade(t.id)}
                              className="p-1 rounded-[6px] text-on-surface-variant hover:text-bearish hover:bg-bearish-container/40 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
