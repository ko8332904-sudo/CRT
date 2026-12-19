import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  ImagePlus,
  LineChart,
  Loader2,
  Plus,
  ScanSearch,
  Trash2,
  Upload,
} from 'lucide-react';
import { ALL_PAIRS } from '../data/crtData';
import type { ChartAnalysisResult, Timeframe } from '../types/crt';

interface ChartAnalyzeViewProps {
  onCopyText: (text: string, label: string) => void;
  onOpenChart: (pair: string, tf?: Timeframe) => void;
  onOpenLogTrade: (pair: string, tf: Timeframe, bias: string, gate3: boolean) => void;
}

const HISTORY_STORAGE_KEY = 'crt-pulse-analysis-history-v1';
const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_FILE_BYTES = 6 * 1024 * 1024;
const TF_HINTS = ['AUTO', 'D1', 'H4', 'H1', 'M30', 'M15'] as const;
const VALID_LIVE_TFS = new Set<string>(['D1', 'H4', 'H1', 'M30', 'M15']);
const LIVE_PAIR_SET = new Set<string>(ALL_PAIRS);

function readHistory(): ChartAnalysisResult[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed.slice(0, 6) as ChartAnalysisResult[]) : [];
  } catch {
    return [];
  }
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function getBiasClass(bias: string): string {
  if (bias === 'Bullish') return 'bg-bullish-container text-on-bullish-container';
  if (bias === 'Bearish') return 'bg-bearish-container text-on-bearish-container';
  return 'bg-surface-container text-on-surface-variant';
}

function getConfirmationClass(status: string): string {
  if (status === 'Confirmed') return 'bg-bullish-container text-on-bullish-container';
  if (status === 'Wait D1 KL' || status === 'Wait H4 KL' || status === 'Wait Re-entry') {
    return 'bg-warning-container text-on-warning-container';
  }
  return 'bg-surface-container text-on-surface-variant';
}

export function ChartAnalyzeView({
  onCopyText,
  onOpenChart,
  onOpenLogTrade,
}: ChartAnalyzeViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('image/png');
  const [fileName, setFileName] = useState<string>('');
  const [fileSize, setFileSize] = useState<number>(0);

  const [timeframeHint, setTimeframeHint] = useState<(typeof TF_HINTS)[number]>('AUTO');
  const [note, setNote] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ChartAnalysisResult | null>(null);
  const [history, setHistory] = useState<ChartAnalysisResult[]>(() => readHistory());
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, 6)));
    } catch {
      // Ignore storage errors
    }
  }, [history]);

  const loadFile = useCallback((file: File) => {
    if (!ALLOWED_TYPES.has(file.type)) {
      setError('PNG, JPEG, သို့မဟုတ် WebP ပုံဖိုင်များကိုသာ ထည့်သွင်းနိုင်ပါသည်။');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('ပုံအရွယ်အစား 6 MB ထက် မကျော်ရပါ။');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = dataUrl.indexOf(',');
      if (commaIdx === -1) {
        setError('ပုံဖတ်ရာတွင် အဆင်မပြေပါ။ ထပ်မံကြိုးစားပါ။');
        return;
      }
      setPreviewUrl(dataUrl);
      setImageBase64(dataUrl.slice(commaIdx + 1));
      setMimeType(file.type);
      setFileName(file.name || 'chart-screenshot.png');
      setFileSize(file.size);
      setError(null);
    };
    reader.onerror = () => {
      setError('ပုံဖတ်ရာတွင် အဆင်မပြေပါ။ ထပ်မံကြိုးစားပါ။');
    };
    reader.readAsDataURL(file);
  }, []);

  // Support Ctrl+V / Cmd+V pasting a TradingView/MT5 screenshot directly
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            loadFile(blob);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [loadFile]);

  const handleClearImage = () => {
    setPreviewUrl(null);
    setImageBase64(null);
    setFileName('');
    setFileSize(0);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleAnalyze = async () => {
    if (!imageBase64) {
      setError('ကျေးဇူးပြု၍ Chart ပုံတစ်ပုံကို အရင်ထည့်သွင်းပါ။');
      return;
    }

    setAnalyzing(true);
    setError(null);

    try {
      const res = await fetch('/api/analyze-chart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          mimeType,
          timeframeHint,
          note: note.trim(),
        }),
      });

      const data = (await res.json()) as Partial<ChartAnalysisResult> & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || `Request failed (HTTP ${res.status})`);
      }

      const analysis = data as ChartAnalysisResult;
      setResult(analysis);
      if (analysis.isChartImage) {
        setHistory((prev) => [analysis, ...prev.filter((h) => h.id !== analysis.id)].slice(0, 6));
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'ခွဲခြမ်းစိတ်ဖြာရာတွင် အဆင်မပြေပါ။ ထပ်မံကြိုးစားပါ။'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleCopyLevel = (key: string, label: string, value: string) => {
    if (!value || value === '—') return;
    onCopyText(`${result?.detectedPair ?? 'Chart'} ${label}: ${value}`, `${label} copied`);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1200);
  };

  const handleCopySummary = () => {
    if (!result) return;
    const text = [
      `${result.detectedPair} (${result.detectedTimeframe}) · ${result.bias} · ${result.confirmationStatus}`,
      `D1 KL: ${result.d1KeyLevel.reached ? '✓' : '✗'} ${result.d1KeyLevel.level}`,
      `H4 KL: ${result.h4KeyLevel.reached ? '✓' : '✗'} ${result.h4KeyLevel.level}`,
      `CRT High: ${result.crtRange.high} | EQ: ${result.crtRange.eq} | Low: ${result.crtRange.low}`,
      `Entry: ${result.tradePlan.entry} | SL: ${result.tradePlan.stopLoss} | TP1: ${result.tradePlan.takeProfit1} | TP2: ${result.tradePlan.takeProfit2} | R:R: ${result.tradePlan.estimatedRR}`,
      '',
      result.summaryBurmese,
    ].join('\n');
    onCopyText(text, 'Analysis summary copied');
    setCopiedSummary(true);
    window.setTimeout(() => setCopiedSummary(false), 1500);
  };

  const normalizedPair = result?.detectedPair?.replace('/', '').trim().toUpperCase() ?? '';
  const canOpenLiveChart = LIVE_PAIR_SET.has(normalizedPair);
  const resolvedTf: Timeframe =
    result && VALID_LIVE_TFS.has(result.detectedTimeframe.toUpperCase())
      ? (result.detectedTimeframe.toUpperCase() as Timeframe)
      : timeframeHint !== 'AUTO'
        ? timeframeHint
        : 'H4';

  return (
    <div className="flex flex-col gap-5 animate-crt-enter">
      {/* Intro Strip */}
      <section className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-headline text-[22px] font-semibold text-on-surface leading-tight">
            Chart ပုံထည့်၍ CRT ခွဲခြမ်းစိတ်ဖြာရန်
          </h2>
          <p className="font-body text-[12px] text-on-surface-variant mt-0.5">
            TradingView / MT4 / MT5 screenshot ကို upload လုပ်ခြင်း (သို့) Ctrl+V paste လုပ်ပြီး H4 + D1 Key Level, Sweep, Re-entry နှင့် Entry/SL/TP စစ်ဆေးပါ။
          </p>
        </div>
        <span className="font-mono text-[11px] font-medium text-on-surface-variant bg-surface-container-low border border-outline-variant px-2.5 py-1 rounded-[8px]">
          PNG · JPEG · WebP · Max 6 MB
        </span>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column (5 cols): Upload & Controls */}
        <section className="lg:col-span-5 flex flex-col gap-4">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-[16px] p-4 sm:p-5 shadow-sm flex flex-col gap-4">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) loadFile(file);
              }}
              className="hidden"
              aria-label="Upload chart screenshot"
            />

            {!previewUrl ? (
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) loadFile(file);
                }}
                className={`cursor-pointer border-2 border-dashed rounded-[14px] px-5 py-10 flex flex-col items-center justify-center text-center gap-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  isDragging
                    ? 'border-primary bg-secondary-container/30'
                    : 'border-outline-variant bg-surface-container-low hover:border-primary/60'
                }`}
              >
                <div className="w-12 h-12 rounded-[12px] bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-primary">
                  <ImagePlus className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="font-body text-[14px] font-semibold text-on-surface">
                    Chart ပုံကို ဒီနေရာတွင် ထည့်ပါ
                  </span>
                  <span className="font-body text-[12px] text-on-surface-variant">
                    နှိပ်၍ ရွေးပါ · Drag &amp; Drop · Ctrl+V Paste
                  </span>
                </div>
                <span className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface-container-lowest border border-outline-variant text-[12px] font-semibold text-on-surface">
                  <Upload className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  <span>Select Image</span>
                </span>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                <div className="relative rounded-[12px] overflow-hidden border border-outline-variant bg-surface-container-low">
                  <img
                    src={previewUrl}
                    alt="Uploaded trading chart screenshot preview"
                    className="w-full max-h-[300px] object-contain block"
                  />
                  <button
                    type="button"
                    onClick={handleClearImage}
                    aria-label="Remove uploaded image"
                    className="absolute top-2 right-2 w-8 h-8 rounded-full bg-surface-container-lowest/90 border border-outline-variant text-on-surface hover:text-bearish inline-flex items-center justify-center transition-colors shadow-sm"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-on-surface-variant">
                  <span className="truncate">{fileName}</span>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-primary font-semibold hover:underline shrink-0"
                  >
                    Change ({formatFileSize(fileSize)})
                  </button>
                </div>
              </div>
            )}

            {/* Timeframe Hint Selector */}
            <div className="flex flex-col gap-1.5">
              <span className="font-body text-[12px] font-semibold text-on-surface-variant">
                Chart Timeframe (Optional)
              </span>
              <div
                className="flex items-center gap-1 flex-wrap"
                role="group"
                aria-label="Timeframe hint"
              >
                {TF_HINTS.map((tf) => {
                  const active = timeframeHint === tf;
                  return (
                    <button
                      key={tf}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setTimeframeHint(tf)}
                      className={`px-2.5 py-1 rounded-[8px] font-mono text-[11px] font-semibold transition-colors ${
                        active
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container-low text-on-surface-variant border border-outline-variant hover:text-on-surface'
                      }`}
                    >
                      {tf}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Note / Focus Question */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="chart-analyze-note"
                className="font-body text-[12px] font-semibold text-on-surface-variant"
              >
                မေးချင်သည့်အချက် / မှတ်ချက် (Optional)
              </label>
              <textarea
                id="chart-analyze-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={500}
                rows={2}
                placeholder="ဥပမာ - H4 နဲ့ D1 Key Level ထိပြီး Re-entry ဝင်လို့ရပြီလား စစ်ပေးပါ..."
                className="w-full px-3 py-2 rounded-[10px] border border-outline-variant bg-surface-container-low text-on-surface placeholder:text-on-surface-variant/70 text-[12px] font-body focus:outline-none focus:border-primary resize-none"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="px-3 py-2.5 rounded-[10px] bg-bearish-container text-on-bearish-container text-[12px] font-medium flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleAnalyze()}
              disabled={!imageBase64 || analyzing}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-primary text-on-primary font-body text-[13px] font-semibold hover:bg-primary-container disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {analyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>ခွဲခြမ်းစိတ်ဖြာနေပါသည်...</span>
                </>
              ) : (
                <>
                  <ScanSearch className="w-4 h-4" aria-hidden="true" />
                  <span>ခွဲခြမ်းစိတ်ဖြာမည် (Analyze Chart)</span>
                </>
              )}
            </button>
          </div>

          {/* Recent Analysis History */}
          {history.length > 0 && (
            <div className="bg-surface-container-lowest border border-outline-variant rounded-[16px] p-4 shadow-sm flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-headline text-[16px] font-semibold text-on-surface">
                  Recent Analyses
                </h3>
                <button
                  type="button"
                  onClick={() => setHistory([])}
                  className="text-[11px] font-semibold text-on-surface-variant hover:text-bearish"
                >
                  Clear
                </button>
              </div>
              <div className="flex flex-col divide-y divide-outline-variant/60">
                {history.map((item) => {
                  const selected = result?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setResult(item)}
                      className={`py-2 px-2 -mx-2 rounded-[8px] flex items-center justify-between gap-2 text-left transition-colors ${
                        selected ? 'bg-surface-container-low' : 'hover:bg-surface-container-low/60'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[12px] font-semibold text-on-surface">
                            {item.detectedPair}
                          </span>
                          <span className="font-mono text-[11px] text-on-surface-variant">
                            {item.detectedTimeframe}
                          </span>
                        </div>
                        <span className="font-body text-[11px] text-on-surface-variant block truncate">
                          {item.confirmationStatus} · {item.bias}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-on-surface-variant shrink-0 tabular-nums">
                        {formatTime(item.analyzedAt)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Right Column (7 cols): Analysis Output */}
        <section className="lg:col-span-7 flex flex-col gap-4">
          {analyzing ? (
            <div className="bg-surface-container-lowest border border-outline-variant rounded-[16px] p-8 shadow-sm flex flex-col items-center justify-center text-center gap-3 min-h-[380px]">
              <Loader2 className="w-8 h-8 text-primary animate-spin" aria-hidden="true" />
              <div className="flex flex-col gap-1">
                <h3 className="font-headline text-[18px] font-semibold text-on-surface">
                  Chart ပုံကို CRT စနစ်ဖြင့် စစ်ဆေးနေပါသည်...
                </h3>
                <p className="font-body text-[12px] text-on-surface-variant">
                  D1 &amp; H4 Key Levels, Candle Range, Liquidity Sweep နှင့် Entry/SL/TP တန်ဖိုးများကို တွက်ချက်နေပါသည်။
                </p>
              </div>
            </div>
          ) : !result ? (
            <div className="bg-surface-container-lowest border border-outline-variant rounded-[16px] p-8 shadow-sm flex flex-col items-center justify-center text-center gap-3 min-h-[380px]">
              <div className="w-12 h-12 rounded-[14px] bg-surface-container-low border border-outline-variant flex items-center justify-center text-primary">
                <ScanSearch className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="max-w-md flex flex-col gap-1.5">
                <h3 className="font-headline text-[20px] font-semibold text-on-surface">
                  Analysis Result ဒီနေရာတွင် ပေါ်လာပါမည်
                </h3>
                <p className="font-body text-[13px] text-on-surface-variant leading-relaxed">
                  ဘယ်ဘက်တွင် Chart screenshot ထည့်ပြီး{' '}
                  <strong className="text-on-surface">Analyze Chart</strong> ကို နှိပ်ပါ။ H4 နှင့် D1 Key Level နှစ်ခုလုံး ထိရောက်ပြီးမှသာ{' '}
                  <strong className="text-bullish">Confirmed</strong> အဖြစ် သတ်မှတ်ပေးပါမည်။
                </p>
              </div>
            </div>
          ) : !result.isChartImage ? (
            <div className="bg-surface-container-lowest border border-outline-variant rounded-[16px] p-6 shadow-sm flex flex-col gap-3">
              <div className="flex items-center gap-2 text-warning">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                <h3 className="font-headline text-[18px] font-semibold text-on-surface">
                  Trading Chart ပုံ မဟုတ်သေးပါ
                </h3>
              </div>
              <p className="font-body text-[13px] text-on-surface-variant leading-relaxed">
                {result.summaryBurmese}
              </p>
            </div>
          ) : (
            <article className="bg-surface-container-lowest border border-outline-variant rounded-[16px] p-5 sm:p-6 shadow-sm flex flex-col gap-5">
              {/* Header */}
              <header className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-outline-variant">
                <div className="flex flex-col gap-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-headline text-[24px] font-semibold text-on-surface leading-tight">
                      {result.detectedPair} · {result.detectedTimeframe}
                    </h3>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[12px] font-semibold ${getBiasClass(result.bias)}`}
                    >
                      {result.bias}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[12px] font-semibold ${getConfirmationClass(result.confirmationStatus)}`}
                    >
                      {result.confirmationStatus}
                    </span>
                  </div>
                  <span className="font-body text-[12px] text-on-surface-variant">
                    AMD Phase: <strong className="text-on-surface">{result.amdPhase}</strong> · Confidence:{' '}
                    <strong className="text-on-surface">{result.confidence}</strong>
                  </span>
                </div>
                <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                  {formatTime(result.analyzedAt)}
                </span>
              </header>

              {/* H4 & D1 Key Level Gate */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div
                  className={`rounded-[12px] p-3.5 flex flex-col gap-1 ${
                    result.d1KeyLevel.reached
                      ? 'bg-bullish-container/60 border border-bullish/25 text-on-bullish-container'
                      : 'bg-surface-container-low border border-outline-variant text-on-surface-variant'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-body text-[12px] font-semibold">D1 Key Level</span>
                    {result.d1KeyLevel.reached ? (
                      <CheckCircle2 className="w-4 h-4 text-bullish shrink-0" aria-hidden="true" />
                    ) : (
                      <Circle className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                    )}
                  </div>
                  <span className="font-mono text-[13px] font-semibold tabular-nums">
                    {result.d1KeyLevel.level}
                  </span>
                  <span className="font-body text-[11px] leading-snug opacity-90">
                    {result.d1KeyLevel.detail}
                  </span>
                </div>

                <div
                  className={`rounded-[12px] p-3.5 flex flex-col gap-1 ${
                    result.h4KeyLevel.reached
                      ? 'bg-bullish-container/60 border border-bullish/25 text-on-bullish-container'
                      : 'bg-surface-container-low border border-outline-variant text-on-surface-variant'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-body text-[12px] font-semibold">H4 Key Level</span>
                    {result.h4KeyLevel.reached ? (
                      <CheckCircle2 className="w-4 h-4 text-bullish shrink-0" aria-hidden="true" />
                    ) : (
                      <Circle className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                    )}
                  </div>
                  <span className="font-mono text-[13px] font-semibold tabular-nums">
                    {result.h4KeyLevel.level}
                  </span>
                  <span className="font-body text-[11px] leading-snug opacity-90">
                    {result.h4KeyLevel.detail}
                  </span>
                </div>
              </div>

              {/* CRT Range & Trade Plan Grid */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-body text-[12px] font-semibold text-on-surface-variant">
                    CRT Range &amp; Estimated Levels
                  </span>
                  <span className="font-body text-[11px] text-on-surface-variant">
                    Click any box to copy
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { key: 'high', label: 'CRT High', value: result.crtRange.high, tone: 'bg-surface-container-low text-on-surface' },
                    { key: 'eq', label: '50% EQ', value: result.crtRange.eq, tone: 'bg-surface-container-low text-on-surface' },
                    { key: 'low', label: 'CRT Low', value: result.crtRange.low, tone: 'bg-surface-container-low text-on-surface' },
                    { key: 'rr', label: 'Est. R:R', value: result.tradePlan.estimatedRR, tone: 'bg-secondary-container text-on-secondary-container' },
                    { key: 'entry', label: 'Entry Zone', value: result.tradePlan.entry, tone: 'bg-secondary-container text-on-secondary-container' },
                    { key: 'sl', label: 'Stop Loss', value: result.tradePlan.stopLoss, tone: 'bg-bearish-container text-on-bearish-container' },
                    { key: 'tp1', label: 'Target TP1', value: result.tradePlan.takeProfit1, tone: 'bg-bullish-container text-on-bullish-container' },
                    { key: 'tp2', label: 'Target TP2', value: result.tradePlan.takeProfit2, tone: 'bg-bullish-container text-on-bullish-container' },
                  ].map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleCopyLevel(item.key, item.label, item.value)}
                      className={`text-left px-3 py-2 rounded-[10px] flex flex-col gap-0.5 hover:opacity-90 transition-opacity ${item.tone}`}
                    >
                      <span className="font-body text-[10px] font-semibold opacity-85">
                        {item.label}
                      </span>
                      <span className="font-mono text-[13px] font-semibold tabular-nums truncate">
                        {copiedKey === item.key ? 'Copied' : item.value}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Burmese Summary */}
              <div className="rounded-[12px] bg-surface-container-low border border-outline-variant p-4 flex flex-col gap-1.5">
                <span className="font-body text-[12px] font-semibold text-primary">
                  သုံးသပ်ချက် (Burmese Analysis)
                </span>
                <p className="font-body text-[13px] text-on-surface leading-relaxed">
                  {result.summaryBurmese}
                </p>
              </div>

              {/* Observations */}
              {Array.isArray(result.keyObservations) && result.keyObservations.length > 0 && (
                <div className="flex flex-col gap-2">
                  <span className="font-body text-[12px] font-semibold text-on-surface-variant">
                    အဓိက တွေ့ရှိချက်များ
                  </span>
                  <ul className="flex flex-col gap-1.5">
                    {result.keyObservations.map((obs, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 font-body text-[13px] text-on-surface leading-relaxed"
                      >
                        <CheckCircle2
                          className="w-4 h-4 text-secondary shrink-0 mt-1"
                          aria-hidden="true"
                        />
                        <span>{obs}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Risk / Invalidation Note */}
              {result.riskNote && (
                <div className="rounded-[10px] bg-warning-container/60 border border-warning/25 px-3.5 py-2.5 flex items-start gap-2 text-on-warning-container">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="font-body text-[12px] leading-relaxed">{result.riskNote}</p>
                </div>
              )}

              {/* Footer Actions */}
              <footer className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-outline-variant">
                <span className="font-body text-[11px] text-on-surface-variant">
                  Educational analysis only — always verify live price action.
                </span>
                <div className="flex items-center gap-2 flex-wrap">
                  {canOpenLiveChart && (
                    <button
                      type="button"
                      onClick={() => onOpenChart(normalizedPair, resolvedTf)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-outline-variant text-on-surface font-body text-[12px] font-semibold hover:bg-surface-container-low transition-colors"
                    >
                      <LineChart className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                      <span>Live Chart</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onOpenLogTrade(
                        canOpenLiveChart ? normalizedPair : 'EURUSD',
                        resolvedTf,
                        result.bias,
                        result.confirmationStatus === 'Confirmed'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-outline-variant text-on-surface font-body text-[12px] font-semibold hover:bg-surface-container-low transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Log</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopySummary}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-primary text-on-primary font-body text-[12px] font-semibold hover:bg-primary-container transition-colors"
                  >
                    {copiedSummary ? (
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedSummary ? 'Copied!' : 'Copy Summary'}</span>
                  </button>
                </div>
              </footer>
            </article>
          )}
        </section>
      </div>
    </div>
  );
}
