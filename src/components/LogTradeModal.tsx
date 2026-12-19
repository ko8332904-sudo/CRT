import { useState } from 'react';
import { X } from 'lucide-react';
import { ALL_PAIRS, LTF_MAP } from '../data/crtData';
import type { ClosedTrade, Timeframe, TradeKillzone } from '../types/crt';

interface LogTradeModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (trade: ClosedTrade) => void;
  defaultPair?: string;
  defaultTimeframe?: Timeframe;
  defaultBias?: string;
  defaultGate3?: boolean;
}

export function LogTradeModal({
  open,
  onClose,
  onSave,
  defaultPair = 'XAUUSD',
  defaultTimeframe = 'H4',
  defaultBias = 'Bullish',
  defaultGate3 = true,
}: LogTradeModalProps) {
  const [pair, setPair] = useState(defaultPair);
  const [tf, setTf] = useState<Timeframe>(defaultTimeframe);
  const [kz, setKz] = useState<TradeKillzone>('NY');
  const [direction, setDirection] = useState<'Bullish' | 'Bearish'>(
    defaultBias === 'Bearish' ? 'Bearish' : 'Bullish'
  );
  const [gate, setGate] = useState<'3/3 Confirmed' | '2/3 Early'>(
    defaultGate3 ? '3/3 Confirmed' : '2/3 Early'
  );
  const [outcomeStr, setOutcomeStr] = useState('2.5');
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedR = Number(outcomeStr);
    if (!Number.isFinite(parsedR) || parsedR < -10 || parsedR > 30) {
      setError('Enter a valid R-multiple between -10 and +30.');
      return;
    }

    const now = new Date();
    const dateLabel = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const kzLabel = kz === 'NY' ? 'NY Open' : 'London';
    const setupType =
      direction === 'Bullish'
        ? gate === '3/3 Confirmed'
          ? 'Low Sweep Re-entry (Bullish)'
          : 'Low Sweep (No Close)'
        : gate === '3/3 Confirmed'
          ? 'High Sweep Re-entry (Bearish)'
          : 'High Sweep (No Close)';

    onSave({
      id: `custom-${Date.now()}`,
      date: `${dateLabel} · ${kzLabel}`,
      kz,
      pair: `${pair} · ${tf}/${LTF_MAP[tf]}`,
      type: setupType,
      gate,
      outcomeR: Number(parsedR.toFixed(1)),
      isCustom: true,
    });
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-trade-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-[20px] p-6 shadow-xl flex flex-col gap-5 animate-crt-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2
              id="log-trade-title"
              className="font-headline text-[22px] font-semibold text-on-surface"
            >
              Log Closed CRT Trade
            </h2>
            <p className="font-body text-[12px] text-on-surface-variant">
              Updates your journal metrics and equity curve immediately.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full inline-flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-body text-[12px] font-semibold text-on-surface-variant">
                Pair
              </span>
              <select
                value={pair}
                onChange={(e) => setPair(e.target.value)}
                className="px-3 py-2 rounded-[10px] border border-outline-variant bg-surface-container-low text-on-surface font-body text-[13px] focus:outline-none focus:border-primary"
              >
                {ALL_PAIRS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-body text-[12px] font-semibold text-on-surface-variant">
                Timeframe
              </span>
              <select
                value={tf}
                onChange={(e) => setTf(e.target.value as Timeframe)}
                className="px-3 py-2 rounded-[10px] border border-outline-variant bg-surface-container-low text-on-surface font-body text-[13px] focus:outline-none focus:border-primary"
              >
                <option value="D1">D1 / H1</option>
                <option value="H4">H4 / M15</option>
                <option value="H1">H1 / M5</option>
                <option value="M30">M30 / M5</option>
                <option value="M15">M15 / M1</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <span className="font-body text-[12px] font-semibold text-on-surface-variant">
                Killzone
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-[10px] bg-surface-container-low border border-outline-variant">
                <button
                  type="button"
                  onClick={() => setKz('NY')}
                  className={`py-1.5 rounded-[7px] text-[12px] font-semibold transition-colors ${
                    kz === 'NY' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
                  }`}
                >
                  NY Open
                </button>
                <button
                  type="button"
                  onClick={() => setKz('LONDON')}
                  className={`py-1.5 rounded-[7px] text-[12px] font-semibold transition-colors ${
                    kz === 'LONDON' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
                  }`}
                >
                  London
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <span className="font-body text-[12px] font-semibold text-on-surface-variant">
                Direction
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-[10px] bg-surface-container-low border border-outline-variant">
                <button
                  type="button"
                  onClick={() => setDirection('Bullish')}
                  className={`py-1.5 rounded-[7px] text-[12px] font-semibold transition-colors ${
                    direction === 'Bullish'
                      ? 'bg-bullish-container text-on-bullish-container'
                      : 'text-on-surface-variant'
                  }`}
                >
                  Bullish
                </button>
                <button
                  type="button"
                  onClick={() => setDirection('Bearish')}
                  className={`py-1.5 rounded-[7px] text-[12px] font-semibold transition-colors ${
                    direction === 'Bearish'
                      ? 'bg-bearish-container text-on-bearish-container'
                      : 'text-on-surface-variant'
                  }`}
                >
                  Bearish
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-body text-[12px] font-semibold text-on-surface-variant">
                AMD Gate
              </span>
              <select
                value={gate}
                onChange={(e) => setGate(e.target.value as '3/3 Confirmed' | '2/3 Early')}
                className="px-3 py-2 rounded-[10px] border border-outline-variant bg-surface-container-low text-on-surface font-body text-[13px] focus:outline-none focus:border-primary"
              >
                <option value="3/3 Confirmed">3/3 Confirmed</option>
                <option value="2/3 Early">2/3 Early</option>
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-body text-[12px] font-semibold text-on-surface-variant">
                Outcome (R)
              </span>
              <input
                type="number"
                step="0.1"
                value={outcomeStr}
                onChange={(e) => setOutcomeStr(e.target.value)}
                placeholder="e.g. 2.5 or -1.0"
                className="px-3 py-2 rounded-[10px] border border-outline-variant bg-surface-container-low text-on-surface font-mono text-[13px] tabular-nums focus:outline-none focus:border-primary"
              />
            </label>
          </div>

          {error && <p className="text-[12px] text-bearish font-medium">{error}</p>}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline-variant">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full border border-outline-variant text-on-surface text-[13px] font-semibold hover:bg-surface-container-low transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-primary text-on-primary text-[13px] font-semibold hover:bg-primary-container transition-colors"
            >
              Save Trade
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
