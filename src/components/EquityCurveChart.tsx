import { useState } from 'react';
import type { EquityPoint } from '../types/crt';

interface EquityCurveChartProps {
  points: EquityPoint[];
  riskPerR: number;
}

export function EquityCurveChart({ points, riskPerR }: EquityCurveChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 640;
  const height = 210;
  const padLeft = 48;
  const padRight = 24;
  const padTop = 24;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxRaw = Math.max(...points.map((p) => p.r), 5);
  const niceMax = Math.ceil(maxRaw / 2) * 2 + 2;
  const minVal = 0;
  const range = niceMax - minVal;

  const getX = (idx: number) =>
    points.length <= 1 ? padLeft : padLeft + (idx / (points.length - 1)) * plotW;
  const getY = (val: number) => padTop + plotH - ((val - minVal) / range) * plotH;

  const coords = points.map((p, i) => ({ x: getX(i), y: getY(p.r), ...p }));
  const linePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaPoints = `${padLeft},${padTop + plotH} ${linePoints} ${coords[coords.length - 1].x.toFixed(1)},${padTop + plotH}`;

  const ticks = [0, Math.round(niceMax * 0.33), Math.round(niceMax * 0.66), niceMax];
  const labelIndices = new Set([
    0,
    Math.floor((points.length - 1) / 3),
    Math.floor(((points.length - 1) * 2) / 3),
    points.length - 1,
  ]);

  const activePoint = hoverIdx !== null ? coords[hoverIdx] : null;

  return (
    <div className="bg-surface-container-low rounded-[12px] p-4 border border-outline-variant relative">
      {activePoint && (
        <div
          className="pointer-events-none absolute top-3 right-3 z-10 bg-surface-container-lowest border border-outline-variant rounded-[8px] px-2.5 py-1.5 shadow-sm flex items-center gap-2 text-[12px]"
          role="status"
          aria-live="polite"
        >
          <span className="font-mono text-on-surface-variant">{activePoint.label}</span>
          <span className="font-mono font-semibold text-primary tabular-nums">
            {activePoint.r >= 0 ? `+${activePoint.r.toFixed(1)}R` : `${activePoint.r.toFixed(1)}R`}
          </span>
          <span className="font-mono text-bullish tabular-nums">
            {activePoint.r >= 0
              ? `+$${Math.round(activePoint.r * riskPerR).toLocaleString()}`
              : `-$${Math.round(Math.abs(activePoint.r) * riskPerR).toLocaleString()}`}
          </span>
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-52 overflow-visible"
        role="img"
        aria-label="Cumulative R-Multiple Equity Curve Chart"
        onMouseLeave={() => setHoverIdx(null)}
      >
        {/* Horizontal Grid Lines */}
        {ticks.map((val, idx) => {
          const y = getY(val);
          const isZero = idx === 0;
          return (
            <g key={val}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke={isZero ? 'var(--crt-chart-axis)' : 'var(--crt-chart-grid)'}
                strokeWidth={isZero ? '1.2' : '1'}
                strokeDasharray={isZero ? undefined : '3 3'}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fill="var(--crt-chart-text)"
                fontFamily="Spline Sans Mono, monospace"
                fontSize="11"
              >
                {val === 0 ? '0R' : `+${val}R`}
              </text>
            </g>
          );
        })}

        {/* Area Fill */}
        <polygon points={areaPoints} fill="var(--crt-chart-fill)" opacity="0.85" />

        {/* Equity Line */}
        <polyline
          points={linePoints}
          fill="none"
          stroke="var(--crt-primary)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Hover vertical guide */}
        {activePoint && (
          <line
            x1={activePoint.x}
            y1={padTop}
            x2={activePoint.x}
            y2={padTop + plotH}
            stroke="var(--crt-primary)"
            strokeWidth="1"
            strokeDasharray="3 3"
            opacity="0.55"
          />
        )}

        {/* Data Points + Hit Targets */}
        {coords.map((c, idx) => {
          const isLast = idx === coords.length - 1;
          const isHovered = hoverIdx === idx;
          return (
            <g key={c.label}>
              <circle
                cx={c.x}
                cy={c.y}
                r={isHovered ? 6 : isLast ? 5 : 3.5}
                fill={isLast ? 'var(--crt-bullish)' : 'var(--crt-primary)'}
                stroke="var(--crt-surface-container-lowest)"
                strokeWidth={isHovered || isLast ? '2' : '0'}
              />
              <rect
                x={c.x - plotW / Math.max(coords.length * 2, 1)}
                y={padTop}
                width={plotW / Math.max(coords.length, 1)}
                height={plotH + 16}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(idx)}
                onClick={() => setHoverIdx(idx)}
              />
            </g>
          );
        })}

        {/* X-Axis Labels */}
        {coords.map((c, idx) => {
          if (!labelIndices.has(idx)) return null;
          return (
            <text
              key={`lbl-${c.label}`}
              x={c.x}
              y={height - 14}
              textAnchor={idx === 0 ? 'start' : idx === coords.length - 1 ? 'end' : 'middle'}
              fill="var(--crt-chart-text)"
              fontFamily="Instrument Sans, sans-serif"
              fontSize="11"
            >
              {c.label}
            </text>
          );
        })}
      </svg>
    </div>
  );
}
