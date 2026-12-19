import type { Bias, SetupPhase } from '../types/crt';

interface CrtRangeDiagramProps {
  bias: Bias;
  phase: SetupPhase;
  high: string;
  eq: string;
  low: string;
}

export function CrtRangeDiagram({ bias, phase, high, eq, low }: CrtRangeDiagramProps) {
  const isBearish = bias === 'Bearish';
  const isNeutral = bias === 'Neutral' || phase === 'RANGE';

  return (
    <div className="bg-surface-container-low rounded-[12px] p-4 border border-outline-variant">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="font-body text-[12px] font-semibold text-on-surface">
          CRT Range Structure
        </span>
        <span
          className={`font-body text-[12px] font-semibold ${
            phase === 'REENTRY'
              ? 'text-bullish'
              : phase === 'SWEEP'
                ? 'text-warning'
                : 'text-on-surface-variant'
          }`}
        >
          {phase === 'REENTRY'
            ? 'Distribution (Re-entry)'
            : phase === 'SWEEP'
              ? 'Manipulation (Sweep)'
              : 'Accumulation (Range Set)'}
        </span>
      </div>

      <svg
        viewBox="0 0 360 116"
        className="w-full h-28"
        role="img"
        aria-label={`CRT ${bias} Candle Range Diagram`}
      >
        {/* CRT High Line */}
        <line
          x1="12"
          y1="20"
          x2="348"
          y2="20"
          stroke={isBearish ? 'var(--crt-primary)' : 'var(--crt-bullish)'}
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
        <text
          x="14"
          y="14"
          fill={isBearish ? 'var(--crt-primary)' : 'var(--crt-bullish)'}
          fontFamily="Spline Sans Mono, monospace"
          fontSize="10"
          fontWeight="600"
        >
          {isBearish ? 'CRT HIGH' : isNeutral ? 'CRT HIGH' : 'CRT HIGH (TP)'}
        </text>
        <text
          x="346"
          y="14"
          textAnchor="end"
          fill="var(--crt-chart-text)"
          fontFamily="Spline Sans Mono, monospace"
          fontSize="9"
        >
          {high}
        </text>

        {/* 50% EQ Line */}
        <line
          x1="12"
          y1="56"
          x2="348"
          y2="56"
          stroke="var(--crt-chart-axis)"
          strokeWidth="1"
          strokeDasharray="2 3"
        />
        <text
          x="14"
          y="50"
          fill="var(--crt-chart-text)"
          fontFamily="Spline Sans Mono, monospace"
          fontSize="10"
        >
          50% EQ
        </text>
        <text
          x="346"
          y="50"
          textAnchor="end"
          fill="var(--crt-chart-text)"
          fontFamily="Spline Sans Mono, monospace"
          fontSize="9"
        >
          {eq}
        </text>

        {/* CRT Low Line */}
        <line
          x1="12"
          y1="92"
          x2="348"
          y2="92"
          stroke={isBearish ? 'var(--crt-bearish)' : 'var(--crt-primary)'}
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
        <text
          x="14"
          y="86"
          fill={isBearish ? 'var(--crt-bearish)' : 'var(--crt-primary)'}
          fontFamily="Spline Sans Mono, monospace"
          fontSize="10"
          fontWeight="600"
        >
          {isBearish ? 'CRT LOW (TP)' : 'CRT LOW'}
        </text>
        <text
          x="346"
          y="86"
          textAnchor="end"
          fill="var(--crt-chart-text)"
          fontFamily="Spline Sans Mono, monospace"
          fontSize="9"
        >
          {low}
        </text>

        {/* Candle 1: Reference Range */}
        <line
          x1="130"
          y1="20"
          x2="130"
          y2="92"
          stroke="var(--crt-candle-wick)"
          strokeWidth="2"
        />
        <rect
          x="120"
          y="30"
          width="20"
          height="50"
          rx="3"
          fill="var(--crt-candle-body)"
        />
        <text
          x="130"
          y="110"
          textAnchor="middle"
          fill="var(--crt-chart-text)"
          fontFamily="Instrument Sans, sans-serif"
          fontSize="9"
        >
          1. Range
        </text>

        {isNeutral ? (
          <>
            {/* Consolidating inside candles */}
            <line
              x1="196"
              y1="38"
              x2="196"
              y2="78"
              stroke="var(--crt-candle-wick)"
              strokeWidth="2"
            />
            <rect
              x="187"
              y="46"
              width="18"
              height="24"
              rx="3"
              fill="var(--crt-outline)"
            />
            <line
              x1="246"
              y1="32"
              x2="246"
              y2="74"
              stroke="var(--crt-candle-wick)"
              strokeWidth="2"
            />
            <rect
              x="237"
              y="40"
              width="18"
              height="22"
              rx="3"
              fill="var(--crt-candle-body)"
            />
            <text
              x="221"
              y="110"
              textAnchor="middle"
              fill="var(--crt-chart-text)"
              fontFamily="Instrument Sans, sans-serif"
              fontSize="9"
              fontWeight="600"
            >
              2. Consolidating
            </text>
            <text
              x="298"
              y="62"
              textAnchor="middle"
              fill="var(--crt-chart-text)"
              fontFamily="Instrument Sans, sans-serif"
              fontSize="9"
            >
              Wait Sweep
            </text>
          </>
        ) : isBearish ? (
          <>
            {/* Bearish Sweep above CRT High */}
            <line
              x1="215"
              y1="8"
              x2="215"
              y2="52"
              stroke="var(--crt-sweep-wick)"
              strokeWidth="2"
            />
            <rect
              x="205"
              y={phase === 'REENTRY' ? 24 : 18}
              width="20"
              height="22"
              rx="3"
              fill="var(--crt-bearish)"
            />
            <circle cx="215" cy="8" r="3" fill="var(--crt-sweep-wick)" />
            <text
              x="215"
              y="110"
              textAnchor="middle"
              fill="var(--crt-warning)"
              fontFamily="Instrument Sans, sans-serif"
              fontSize="9"
              fontWeight="600"
            >
              2. High Sweep
            </text>

            {/* Bearish Target Projection Arrow */}
            <path
              d="M 246 42 Q 282 64 306 88"
              fill="none"
              stroke="var(--crt-bearish)"
              strokeWidth="2"
              strokeDasharray={phase === 'SWEEP' ? '4 3' : undefined}
            />
            <polygon points="306,88 298,86 303,80" fill="var(--crt-bearish)" />
            <text
              x="292"
              y="110"
              textAnchor="middle"
              fill="var(--crt-bearish)"
              fontFamily="Instrument Sans, sans-serif"
              fontSize="9"
              fontWeight="600"
            >
              3. Target
            </text>
          </>
        ) : (
          <>
            {/* Bullish Sweep below CRT Low */}
            <line
              x1="215"
              y1="62"
              x2="215"
              y2="104"
              stroke="var(--crt-sweep-wick)"
              strokeWidth="2"
            />
            <rect
              x="205"
              y={phase === 'REENTRY' ? 68 : 74}
              width="20"
              height="20"
              rx="3"
              fill="var(--crt-bullish)"
            />
            <circle cx="215" cy="104" r="3" fill="var(--crt-sweep-wick)" />
            <text
              x="215"
              y="113"
              textAnchor="middle"
              fill="var(--crt-warning)"
              fontFamily="Instrument Sans, sans-serif"
              fontSize="9"
              fontWeight="600"
            >
              2. Sweep
            </text>

            {/* Bullish Target Projection Arrow */}
            <path
              d="M 246 72 Q 282 50 306 24"
              fill="none"
              stroke="var(--crt-bullish)"
              strokeWidth="2"
              strokeDasharray={phase === 'SWEEP' ? '4 3' : undefined}
            />
            <polygon points="306,24 298,27 303,32" fill="var(--crt-bullish)" />
            <text
              x="292"
              y="110"
              textAnchor="middle"
              fill="var(--crt-bullish)"
              fontFamily="Instrument Sans, sans-serif"
              fontSize="9"
              fontWeight="600"
            >
              3. Target
            </text>
          </>
        )}
      </svg>
    </div>
  );
}
