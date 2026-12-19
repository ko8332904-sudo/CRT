import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type Timeframe = 'D1' | 'H4' | 'H1' | 'M30' | 'M15';
type MarketCategory = 'majors' | 'crosses' | 'metals' | 'indices' | 'crypto';
type Bias = 'Bullish' | 'Bearish' | 'Neutral';
type SetupPhase = 'REENTRY' | 'SWEEP' | 'RANGE';

interface InstrumentDef {
  id: string;
  pair: string;
  yahooSymbol: string;
  category: MarketCategory;
  decimals: number;
  sourceLabel: string;
}

const INSTRUMENTS: InstrumentDef[] = [
  // Forex Majors (7)
  { id: 'EURUSD', pair: 'EURUSD', yahooSymbol: 'EURUSD=X', category: 'majors', decimals: 5, sourceLabel: 'FX Spot' },
  { id: 'GBPUSD', pair: 'GBPUSD', yahooSymbol: 'GBPUSD=X', category: 'majors', decimals: 5, sourceLabel: 'FX Spot' },
  { id: 'USDJPY', pair: 'USDJPY', yahooSymbol: 'USDJPY=X', category: 'majors', decimals: 3, sourceLabel: 'FX Spot' },
  { id: 'USDCHF', pair: 'USDCHF', yahooSymbol: 'USDCHF=X', category: 'majors', decimals: 5, sourceLabel: 'FX Spot' },
  { id: 'AUDUSD', pair: 'AUDUSD', yahooSymbol: 'AUDUSD=X', category: 'majors', decimals: 5, sourceLabel: 'FX Spot' },
  { id: 'USDCAD', pair: 'USDCAD', yahooSymbol: 'USDCAD=X', category: 'majors', decimals: 5, sourceLabel: 'FX Spot' },
  { id: 'NZDUSD', pair: 'NZDUSD', yahooSymbol: 'NZDUSD=X', category: 'majors', decimals: 5, sourceLabel: 'FX Spot' },

  // Forex Minors / Crosses (21)
  { id: 'EURGBP', pair: 'EURGBP', yahooSymbol: 'EURGBP=X', category: 'crosses', decimals: 5, sourceLabel: 'FX Cross' },
  { id: 'EURJPY', pair: 'EURJPY', yahooSymbol: 'EURJPY=X', category: 'crosses', decimals: 3, sourceLabel: 'FX Cross' },
  { id: 'EURCHF', pair: 'EURCHF', yahooSymbol: 'EURCHF=X', category: 'crosses', decimals: 5, sourceLabel: 'FX Cross' },
  { id: 'EURAUD', pair: 'EURAUD', yahooSymbol: 'EURAUD=X', category: 'crosses', decimals: 5, sourceLabel: 'FX Cross' },
  { id: 'EURCAD', pair: 'EURCAD', yahooSymbol: 'EURCAD=X', category: 'crosses', decimals: 5, sourceLabel: 'FX Cross' },
  { id: 'EURNZD', pair: 'EURNZD', yahooSymbol: 'EURNZD=X', category: 'crosses', decimals: 5, sourceLabel: 'FX Cross' },

  { id: 'GBPJPY', pair: 'GBPJPY', yahooSymbol: 'GBPJPY=X', category: 'crosses', decimals: 3, sourceLabel: 'FX Cross' },
  { id: 'GBPCHF', pair: 'GBPCHF', yahooSymbol: 'GBPCHF=X', category: 'crosses', decimals: 5, sourceLabel: 'FX Cross' },
  { id: 'GBPAUD', pair: 'GBPAUD', yahooSymbol: 'GBPAUD=X', category: 'crosses', decimals: 5, sourceLabel: 'FX Cross' },
  { id: 'GBPCAD', pair: 'GBPCAD', yahooSymbol: 'GBPCAD=X', category: 'crosses', decimals: 5, sourceLabel: 'FX Cross' },
  { id: 'GBPNZD', pair: 'GBPNZD', yahooSymbol: 'GBPNZD=X', category: 'crosses', decimals: 5, sourceLabel: 'FX Cross' },

  { id: 'AUDJPY', pair: 'AUDJPY', yahooSymbol: 'AUDJPY=X', category: 'crosses', decimals: 3, sourceLabel: 'FX Cross' },
  { id: 'AUDCHF', pair: 'AUDCHF', yahooSymbol: 'AUDCHF=X', category: 'crosses', decimals: 5, sourceLabel: 'FX Cross' },
  { id: 'AUDCAD', pair: 'AUDCAD', yahooSymbol: 'AUDCAD=X', category: 'crosses', decimals: 5, sourceLabel: 'FX Cross' },
  { id: 'AUDNZD', pair: 'AUDNZD', yahooSymbol: 'AUDNZD=X', category: 'crosses', decimals: 5, sourceLabel: 'FX Cross' },

  { id: 'NZDJPY', pair: 'NZDJPY', yahooSymbol: 'NZDJPY=X', category: 'crosses', decimals: 3, sourceLabel: 'FX Cross' },
  { id: 'NZDCHF', pair: 'NZDCHF', yahooSymbol: 'NZDCHF=X', category: 'crosses', decimals: 5, sourceLabel: 'FX Cross' },
  { id: 'NZDCAD', pair: 'NZDCAD', yahooSymbol: 'NZDCAD=X', category: 'crosses', decimals: 5, sourceLabel: 'FX Cross' },

  { id: 'CADJPY', pair: 'CADJPY', yahooSymbol: 'CADJPY=X', category: 'crosses', decimals: 3, sourceLabel: 'FX Cross' },
  { id: 'CADCHF', pair: 'CADCHF', yahooSymbol: 'CADCHF=X', category: 'crosses', decimals: 5, sourceLabel: 'FX Cross' },
  { id: 'CHFJPY', pair: 'CHFJPY', yahooSymbol: 'CHFJPY=X', category: 'crosses', decimals: 3, sourceLabel: 'FX Cross' },

  // Metals (2)
  { id: 'XAUUSD', pair: 'XAUUSD', yahooSymbol: 'GC=F', category: 'metals', decimals: 2, sourceLabel: 'COMEX Gold (GC=F)' },
  { id: 'XAGUSD', pair: 'XAGUSD', yahooSymbol: 'SI=F', category: 'metals', decimals: 3, sourceLabel: 'COMEX Silver (SI=F)' },

  // Indices (3)
  { id: 'NAS100', pair: 'NAS100', yahooSymbol: 'NQ=F', category: 'indices', decimals: 2, sourceLabel: 'CME Nasdaq (NQ=F)' },
  { id: 'US500', pair: 'US500', yahooSymbol: 'ES=F', category: 'indices', decimals: 2, sourceLabel: 'CME S&P 500 (ES=F)' },
  { id: 'US30', pair: 'US30', yahooSymbol: 'YM=F', category: 'indices', decimals: 2, sourceLabel: 'CBOT Dow (YM=F)' },

  // Crypto (2)
  { id: 'BTCUSD', pair: 'BTCUSD', yahooSymbol: 'BTC-USD', category: 'crypto', decimals: 2, sourceLabel: 'Crypto Spot' },
  { id: 'ETHUSD', pair: 'ETHUSD', yahooSymbol: 'ETH-USD', category: 'crypto', decimals: 2, sourceLabel: 'Crypto Spot' },
];

const LTF_BY_TF: Record<Timeframe, string> = {
  D1: 'H1',
  H4: 'M15',
  H1: 'M5',
  M30: 'M5',
  M15: 'M1',
};

const TF_CONFIG: Record<Timeframe, { interval: string; range: string; aggregateHours?: number }> = {
  D1: { interval: '1d', range: '15d' },
  H4: { interval: '60m', range: '10d', aggregateHours: 4 },
  H1: { interval: '60m', range: '5d' },
  M30: { interval: '30m', range: '3d' },
  M15: { interval: '15m', range: '2d' },
};

const VALID_TFS = new Set<Timeframe>(['D1', 'H4', 'H1', 'M30', 'M15']);

interface Candle {
  ts: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

interface CacheEntry {
  fetchedAt: number;
  payload: unknown;
}

const CACHE_TTL_MS = 20_000;
const tfCache = new Map<Timeframe, CacheEntry>();

const HTF_CACHE_TTL_MS = 60_000;

interface HtfKeyLevelSnapshot {
  pdh: number;
  pdl: number;
  d1Eq: number;
  d1SwingHigh: number;
  d1SwingLow: number;
  ph4h: number;
  ph4l: number;
  h4Eq: number;
  h4SwingHigh: number;
  h4SwingLow: number;
}

interface HtfCacheEntry {
  fetchedAt: number;
  snapshot: HtfKeyLevelSnapshot;
}

const htfCache = new Map<string, HtfCacheEntry>();

function formatPrice(val: number, decimals: number): string {
  return val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function aggregateCandles(candles: Candle[], hours: number): Candle[] {
  const bucketMs = hours * 3600;
  const buckets = new Map<number, Candle>();
  for (const c of candles) {
    const key = Math.floor(c.ts / bucketMs) * bucketMs;
    const existing = buckets.get(key);
    if (!existing) {
      buckets.set(key, { ts: key, open: c.open, high: c.high, low: c.low, close: c.close });
    } else {
      existing.high = Math.max(existing.high, c.high);
      existing.low = Math.min(existing.low, c.low);
      existing.close = c.close;
    }
  }
  return Array.from(buckets.values()).sort((a, b) => a.ts - b.ts);
}

function parseYahooCandles(
  timestamps: number[],
  quote?: {
    open?: Array<number | null>;
    high?: Array<number | null>;
    low?: Array<number | null>;
    close?: Array<number | null>;
  }
): Candle[] {
  const out: Candle[] = [];
  if (!quote) return out;
  for (let i = 0; i < timestamps.length; i++) {
    const o = quote.open?.[i];
    const h = quote.high?.[i];
    const l = quote.low?.[i];
    const c = quote.close?.[i];
    if (
      typeof o === 'number' &&
      typeof h === 'number' &&
      typeof l === 'number' &&
      typeof c === 'number' &&
      Number.isFinite(o) &&
      Number.isFinite(h) &&
      Number.isFinite(l) &&
      Number.isFinite(c) &&
      h >= l
    ) {
      out.push({ ts: timestamps[i], open: o, high: h, low: l, close: c });
    }
  }
  return out;
}

async function fetchYahooRaw(yahooSymbol: string, interval: string, range: string) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=${interval}&range=${range}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    chart?: {
      result?: Array<{
        meta?: {
          regularMarketPrice?: number;
          regularMarketChangePercent?: number;
          regularMarketTime?: number;
        };
        timestamp?: number[];
        indicators?: {
          quote?: Array<{
            open?: Array<number | null>;
            high?: Array<number | null>;
            low?: Array<number | null>;
            close?: Array<number | null>;
          }>;
        };
      }>;
    };
  };
  const result = data.chart?.result?.[0];
  if (!result || !result.meta) {
    throw new Error('Empty result');
  }
  return result;
}

function buildD1Stats(candles: Candle[]) {
  const ref = candles.length >= 2 ? candles[candles.length - 2] : candles[0];
  const swingWindow = candles.slice(Math.max(0, candles.length - 6), Math.max(1, candles.length - 1));
  const pdh = ref?.high ?? 0;
  const pdl = ref?.low ?? 0;
  const d1Eq = (pdh + pdl) / 2;
  const d1SwingHigh = swingWindow.length ? Math.max(...swingWindow.map((c) => c.high)) : pdh;
  const d1SwingLow = swingWindow.length ? Math.min(...swingWindow.map((c) => c.low)) : pdl;
  return { pdh, pdl, d1Eq, d1SwingHigh, d1SwingLow };
}

function buildH4Stats(candles: Candle[]) {
  const ref = candles.length >= 2 ? candles[candles.length - 2] : candles[0];
  const swingWindow = candles.slice(Math.max(0, candles.length - 7), Math.max(1, candles.length - 1));
  const ph4h = ref?.high ?? 0;
  const ph4l = ref?.low ?? 0;
  const h4Eq = (ph4h + ph4l) / 2;
  const h4SwingHigh = swingWindow.length ? Math.max(...swingWindow.map((c) => c.high)) : ph4h;
  const h4SwingLow = swingWindow.length ? Math.min(...swingWindow.map((c) => c.low)) : ph4l;
  return { ph4h, ph4l, h4Eq, h4SwingHigh, h4SwingLow };
}

async function getHtfSnapshot(
  inst: InstrumentDef,
  overrideTf?: Timeframe,
  overrideCandles?: Candle[]
): Promise<HtfKeyLevelSnapshot> {
  const cached = htfCache.get(inst.id);
  if (cached && Date.now() - cached.fetchedAt < HTF_CACHE_TTL_MS) {
    return cached.snapshot;
  }

  let d1Candles: Candle[];
  let h4Candles: Candle[];

  if (overrideTf === 'D1' && overrideCandles && overrideCandles.length >= 2) {
    d1Candles = overrideCandles;
    const h4Res = await fetchYahooRaw(inst.yahooSymbol, '60m', '10d');
    h4Candles = aggregateCandles(parseYahooCandles(h4Res.timestamp ?? [], h4Res.indicators?.quote?.[0]), 4);
  } else if (overrideTf === 'H4' && overrideCandles && overrideCandles.length >= 2) {
    h4Candles = overrideCandles;
    const d1Res = await fetchYahooRaw(inst.yahooSymbol, '1d', '15d');
    d1Candles = parseYahooCandles(d1Res.timestamp ?? [], d1Res.indicators?.quote?.[0]);
  } else {
    const [d1Res, h4Res] = await Promise.all([
      fetchYahooRaw(inst.yahooSymbol, '1d', '15d'),
      fetchYahooRaw(inst.yahooSymbol, '60m', '10d'),
    ]);
    d1Candles = parseYahooCandles(d1Res.timestamp ?? [], d1Res.indicators?.quote?.[0]);
    h4Candles = aggregateCandles(parseYahooCandles(h4Res.timestamp ?? [], h4Res.indicators?.quote?.[0]), 4);
  }

  const d1 = buildD1Stats(d1Candles);
  const h4 = buildH4Stats(h4Candles);
  const snapshot: HtfKeyLevelSnapshot = { ...d1, ...h4 };
  htfCache.set(inst.id, { fetchedAt: Date.now(), snapshot });
  return snapshot;
}

function matchClosestLevel(
  levels: Array<{ label: string; price: number }>,
  probeLow: number,
  probeHigh: number,
  livePrice: number,
  tol: number
): { label: string; price: number } | null {
  let best: { label: string; price: number; dist: number } | null = null;
  for (const lv of levels) {
    if (!Number.isFinite(lv.price) || lv.price <= 0) continue;
    const pierced = probeLow <= lv.price && probeHigh >= lv.price;
    const dist = pierced
      ? 0
      : Math.min(
          Math.abs(probeHigh - lv.price),
          Math.abs(probeLow - lv.price),
          Math.abs(livePrice - lv.price)
        );
    if (dist <= tol && (!best || dist < best.dist)) {
      best = { label: lv.label, price: lv.price, dist };
    }
  }
  return best ? { label: best.label, price: best.price } : null;
}

function evaluateHtfKeyLevelGate(
  snapshot: HtfKeyLevelSnapshot,
  decimals: number,
  probeLow: number,
  probeHigh: number,
  livePrice: number
) {
  const d1Range = Math.max(snapshot.pdh - snapshot.pdl, 1e-9);
  const h4Range = Math.max(snapshot.ph4h - snapshot.ph4l, 1e-9);

  const d1HitObj = matchClosestLevel(
    [
      { label: 'PDH', price: snapshot.pdh },
      { label: 'PDL', price: snapshot.pdl },
      { label: 'D1 EQ', price: snapshot.d1Eq },
      { label: 'D1 SH', price: snapshot.d1SwingHigh },
      { label: 'D1 SL', price: snapshot.d1SwingLow },
    ],
    probeLow,
    probeHigh,
    livePrice,
    d1Range * 0.14
  );

  const h4HitObj = matchClosestLevel(
    [
      { label: 'PH4H', price: snapshot.ph4h },
      { label: 'PH4L', price: snapshot.ph4l },
      { label: 'H4 EQ', price: snapshot.h4Eq },
      { label: 'H4 SH', price: snapshot.h4SwingHigh },
      { label: 'H4 SL', price: snapshot.h4SwingLow },
    ],
    probeLow,
    probeHigh,
    livePrice,
    h4Range * 0.16
  );

  const d1Hit = Boolean(d1HitObj);
  const h4Hit = Boolean(h4HitObj);
  const bothConfirmed = d1Hit && h4Hit;
  const statusLabel = bothConfirmed
    ? 'H4+D1 ✓'
    : h4Hit
      ? 'H4 ✓ / D1 ✗'
      : d1Hit
        ? 'D1 ✓ / H4 ✗'
        : 'No HTF KL';

  return {
    d1Hit,
    d1Label: d1HitObj?.label ?? null,
    d1Price: d1HitObj ? formatPrice(d1HitObj.price, decimals) : null,
    d1PriceNum: d1HitObj?.price ?? null,
    h4Hit,
    h4Label: h4HitObj?.label ?? null,
    h4Price: h4HitObj ? formatPrice(h4HitObj.price, decimals) : null,
    h4PriceNum: h4HitObj?.price ?? null,
    bothConfirmed,
    statusLabel,
    pdh: formatPrice(snapshot.pdh, decimals),
    pdl: formatPrice(snapshot.pdl, decimals),
    d1Eq: formatPrice(snapshot.d1Eq, decimals),
    ph4h: formatPrice(snapshot.ph4h, decimals),
    ph4l: formatPrice(snapshot.ph4l, decimals),
    h4Eq: formatPrice(snapshot.h4Eq, decimals),
    pdhNum: snapshot.pdh,
    pdlNum: snapshot.pdl,
    d1EqNum: snapshot.d1Eq,
    ph4hNum: snapshot.ph4h,
    ph4lNum: snapshot.ph4l,
    h4EqNum: snapshot.h4Eq,
  };
}

async function fetchYahooInstrument(inst: InstrumentDef, tf: Timeframe) {
  const cfg = TF_CONFIG[tf];
  const result = await fetchYahooRaw(inst.yahooSymbol, cfg.interval, cfg.range);
  const rawCandles = parseYahooCandles(result.timestamp ?? [], result.indicators?.quote?.[0]);

  const candles = cfg.aggregateHours
    ? aggregateCandles(rawCandles, cfg.aggregateHours)
    : rawCandles;

  const livePrice =
    typeof result.meta?.regularMarketPrice === 'number' &&
    Number.isFinite(result.meta.regularMarketPrice)
      ? result.meta.regularMarketPrice
      : candles.at(-1)?.close ?? 0;

  const changePct =
    typeof result.meta?.regularMarketChangePercent === 'number' &&
    Number.isFinite(result.meta.regularMarketChangePercent)
      ? result.meta.regularMarketChangePercent
      : 0;

  const marketTime =
    typeof result.meta?.regularMarketTime === 'number'
      ? result.meta.regularMarketTime * 1000
      : Date.now();

  const ref = candles.length >= 2 ? candles[candles.length - 2] : candles[0];
  const curr = candles.length >= 1 ? candles[candles.length - 1] : undefined;

  const crtHigh = ref ? ref.high : livePrice;
  const crtLow = ref ? ref.low : livePrice;
  const crtEq = (crtHigh + crtLow) / 2;
  const rangeSize = Math.max(crtHigh - crtLow, 1e-9);

  // Evaluate real H4 & D1 Key Level Gate before confirming any CRT setup
  const probeLow = Math.min(curr?.low ?? livePrice, livePrice);
  const probeHigh = Math.max(curr?.high ?? livePrice, livePrice);
  const htfSnapshot = await getHtfSnapshot(inst, tf, candles);
  const htfGate = evaluateHtfKeyLevelGate(htfSnapshot, inst.decimals, probeLow, probeHigh, livePrice);

  const ltf = LTF_BY_TF[tf];
  let phase: SetupPhase = 'RANGE';
  let phaseLabel = 'Range Set';
  let bias: Bias = 'Neutral';
  let entryStr = '—';
  let slStr = '—';
  let rrStr = '—';
  let ltfLabel = 'Accumulation';
  let subtitle = htfGate.bothConfirmed
    ? `H4 (${htfGate.h4Label}) & D1 (${htfGate.d1Label}) Key Level ထိပြီး Sweep စောင့်နေသည်`
    : `${tf} Range အတွင်း Consolidation ဖြစ်နေသည် · H4/D1 KL စောင့်နေသည်`;
  const check2Done = htfGate.bothConfirmed;
  const check2Text = htfGate.bothConfirmed
    ? `2. H4 & D1 Key Level — ${htfGate.h4Label} (${htfGate.h4Price}) + ${htfGate.d1Label} (${htfGate.d1Price}) ထိရောက်ပြီး`
    : `2. H4 & D1 Key Level — ${
        !htfGate.h4Hit && !htfGate.d1Hit
          ? 'H4 နှင့် D1 Key Level မရောက်သေးပါ'
          : !htfGate.d1Hit
            ? `H4 (${htfGate.h4Label}) ထိပြီး · D1 KL စောင့်နေသည်`
            : `D1 (${htfGate.d1Label}) ထိပြီး · H4 KL စောင့်နေသည်`
      }`;
  let check3Done = false;
  let check3Text = `3. Liquidity Sweep — ${formatPrice(crtHigh, inst.decimals)} / ${formatPrice(crtLow, inst.decimals)} Sweep စောင့်နေသည်`;
  let check4Done = false;
  let check4Text = `4. Re-entry & ${ltf} FVG — Key Level + Sweep ပြီးမှ အတည်ပြုမည်`;

  if (curr && ref && crtHigh > crtLow) {
    const sweptLow = curr.low < crtLow;
    const sweptHigh = curr.high > crtHigh;
    const latestPrice = livePrice || curr.close;
    const reenteredFromLow = sweptLow && latestPrice > crtLow;
    const reenteredFromHigh = sweptHigh && latestPrice < crtHigh;

    const makeRR = (entry: number, sl: number, tp: number): string => {
      const risk = Math.abs(entry - sl);
      const reward = Math.abs(tp - entry);
      if (risk <= 1e-9 || reward <= 1e-9) return '—';
      const ratio = Math.min(Math.max(reward / risk, 0.5), 12);
      return `${ratio.toFixed(1)}R`;
    };

    const waitKlLabel =
      htfGate.h4Hit && !htfGate.d1Hit
        ? 'Wait D1 KL'
        : htfGate.d1Hit && !htfGate.h4Hit
          ? 'Wait H4 KL'
          : 'No H4/D1 KL';

    if (
      (reenteredFromLow && !reenteredFromHigh) ||
      (reenteredFromLow && reenteredFromHigh && latestPrice >= crtEq)
    ) {
      bias = 'Bullish';
      const entry = Math.min(Math.max((crtLow + latestPrice) / 2, crtLow), crtEq);
      const sl = curr.low;
      entryStr = formatPrice(entry, inst.decimals);
      slStr = formatPrice(sl, inst.decimals);
      rrStr = makeRR(entry, sl, crtHigh);
      check3Done = true;
      check3Text = `3. Liquidity Sweep — ${slStr} အထိ Low Sweep ဖြစ်ပြီး`;

      if (htfGate.bothConfirmed) {
        phase = 'REENTRY';
        phaseLabel = 'Confirmed';
        ltfLabel = `${ltf} FVG + H4/D1 KL`;
        subtitle = `D1 (${htfGate.d1Label}) & H4 (${htfGate.h4Label}) Key Level ထိပြီး CRT Re-entry အတည်ပြုပြီး`;
        check4Done = true;
        check4Text = `4. Re-entry & ${ltf} FVG — Key Level အတည်ပြုပြီး Range အတွင်း ပြန်ဝင်ပြီး`;
      } else {
        // Strict rule: NOT confirmed until BOTH H4 & D1 Key Levels are reached!
        phase = 'SWEEP';
        phaseLabel = waitKlLabel;
        ltfLabel = `Pending H4/D1 KL`;
        subtitle = `CRT Re-entry ဖြစ်သော်လည်း H4/D1 Key Level မစုံသေးပါ (${htfGate.statusLabel})`;
        check4Done = false;
        check4Text = `4. Re-entry & ${ltf} FVG — H4 နှင့် D1 Key Level ရောက်မှ Confirm ဖြစ်မည်`;
      }
    } else if (reenteredFromHigh) {
      bias = 'Bearish';
      const entry = Math.max(Math.min((crtHigh + latestPrice) / 2, crtHigh), crtEq);
      const sl = curr.high;
      entryStr = formatPrice(entry, inst.decimals);
      slStr = formatPrice(sl, inst.decimals);
      rrStr = makeRR(entry, sl, crtLow);
      check3Done = true;
      check3Text = `3. Liquidity Sweep — ${slStr} အထိ High Sweep ဖြစ်ပြီး`;

      if (htfGate.bothConfirmed) {
        phase = 'REENTRY';
        phaseLabel = 'Confirmed';
        ltfLabel = `${ltf} OB + H4/D1 KL`;
        subtitle = `D1 (${htfGate.d1Label}) & H4 (${htfGate.h4Label}) Key Level ထိပြီး CRT Re-entry အတည်ပြုပြီး`;
        check4Done = true;
        check4Text = `4. Re-entry & ${ltf} FVG — Key Level အတည်ပြုပြီး Range အတွင်း ပြန်ဝင်ပြီး`;
      } else {
        phase = 'SWEEP';
        phaseLabel = waitKlLabel;
        ltfLabel = `Pending H4/D1 KL`;
        subtitle = `CRT Re-entry ဖြစ်သော်လည်း H4/D1 Key Level မစုံသေးပါ (${htfGate.statusLabel})`;
        check4Done = false;
        check4Text = `4. Re-entry & ${ltf} FVG — H4 နှင့် D1 Key Level ရောက်မှ Confirm ဖြစ်မည်`;
      }
    } else if (sweptLow && !sweptHigh) {
      phase = 'SWEEP';
      phaseLabel = 'Sweep';
      bias = 'Bullish';
      const entry = crtLow + rangeSize * 0.18;
      const sl = curr.low;
      entryStr = formatPrice(entry, inst.decimals);
      slStr = formatPrice(sl, inst.decimals);
      rrStr = makeRR(entry, sl, crtHigh);
      ltfLabel = `${ltf} MSS စောင့်ဆိုင်း`;
      subtitle = htfGate.bothConfirmed
        ? `H4 & D1 KL ထိပြီး CRT Low Sweep ဖြစ်နေသည် · Re-entry Close စောင့်နေသည်`
        : `CRT Low Sweep ဖြစ်နေသည် · H4/D1 KL (${htfGate.statusLabel}) နှင့် Re-entry စောင့်နေသည်`;
      check3Done = true;
      check3Text = `3. Liquidity Sweep — ${slStr} အထိ Low Sweep ဖြစ်ပြီး`;
      check4Done = false;
      check4Text = `4. Re-entry & ${ltf} FVG — ${formatPrice(crtLow, inst.decimals)} အပေါ် Close စောင့်နေသည်`;
    } else if (sweptHigh && !sweptLow) {
      phase = 'SWEEP';
      phaseLabel = 'Sweep';
      bias = 'Bearish';
      const entry = crtHigh - rangeSize * 0.18;
      const sl = curr.high;
      entryStr = formatPrice(entry, inst.decimals);
      slStr = formatPrice(sl, inst.decimals);
      rrStr = makeRR(entry, sl, crtLow);
      ltfLabel = `${ltf} MSS စောင့်ဆိုင်း`;
      subtitle = htfGate.bothConfirmed
        ? `H4 & D1 KL ထိပြီး CRT High Sweep ဖြစ်နေသည် · Re-entry Close စောင့်နေသည်`
        : `CRT High Sweep ဖြစ်နေသည် · H4/D1 KL (${htfGate.statusLabel}) နှင့် Re-entry စောင့်နေသည်`;
      check3Done = true;
      check3Text = `3. Liquidity Sweep — ${slStr} အထိ High Sweep ဖြစ်ပြီး`;
      check4Done = false;
      check4Text = `4. Re-entry & ${ltf} FVG — ${formatPrice(crtHigh, inst.decimals)} အောက် Close စောင့်နေသည်`;
    }
  }

  return {
    id: inst.id,
    pair: inst.pair,
    category: inst.category,
    sourceLabel: inst.sourceLabel,
    price: formatPrice(livePrice, inst.decimals),
    rawPrice: livePrice,
    changePct: Number(changePct.toFixed(2)),
    marketTime,
    levels: {
      high: formatPrice(crtHigh, inst.decimals),
      eq: formatPrice(crtEq, inst.decimals),
      entry: entryStr,
      low: formatPrice(crtLow, inst.decimals),
      sl: slStr,
      ltf: ltfLabel,
      rr: rrStr,
      phase,
      phaseLabel,
      bias,
      subtitle,
      htfGate,
      checks: [
        { id: 'c1', done: true, text: `1. Reference Range (${tf}) — High/Low မှတ်သားပြီး` },
        { id: 'c2', done: check2Done, text: check2Text },
        { id: 'c3', done: check3Done, text: check3Text },
        { id: 'c4', done: check4Done, text: check4Text },
      ],
    },
  };
}

async function fetchAllForTimeframe(tf: Timeframe) {
  const cached = tfCache.get(tf);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.payload;
  }

  const results = await Promise.allSettled(
    INSTRUMENTS.map((inst) => fetchYahooInstrument(inst, tf))
  );

  const items: Array<Awaited<ReturnType<typeof fetchYahooInstrument>>> = [];
  let failedCount = 0;

  for (const r of results) {
    if (r.status === 'fulfilled') {
      items.push(r.value);
    } else {
      failedCount += 1;
    }
  }

  const payload = {
    timeframe: tf,
    ltf: LTF_BY_TF[tf],
    updatedAt: new Date().toISOString(),
    total: INSTRUMENTS.length,
    loaded: items.length,
    failed: failedCount,
    items,
  };

  if (items.length > 0) {
    tfCache.set(tf, { fetchedAt: Date.now(), payload });
  }

  return payload;
}

const INSTRUMENT_MAP = new Map<string, InstrumentDef>(INSTRUMENTS.map((i) => [i.id, i]));

const CHART_TF_CONFIG: Record<Timeframe, { interval: string; range: string; aggregateHours?: number }> = {
  D1: { interval: '1d', range: '6mo' },
  H4: { interval: '60m', range: '60d', aggregateHours: 4 },
  H1: { interval: '60m', range: '30d' },
  M30: { interval: '30m', range: '15d' },
  M15: { interval: '15m', range: '7d' },
};

const CHART_CACHE_TTL_MS = 12_000;
const chartCache = new Map<string, CacheEntry>();

async function fetchChartCandles(inst: InstrumentDef, tf: Timeframe) {
  const cacheKey = `${inst.id}:${tf}`;
  const cached = chartCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < CHART_CACHE_TTL_MS) {
    return cached.payload;
  }

  const cfg = CHART_TF_CONFIG[tf];
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(inst.yahooSymbol)}?interval=${cfg.interval}&range=${cfg.range}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  const data = (await res.json()) as {
    chart?: {
      result?: Array<{
        meta?: {
          regularMarketPrice?: number;
          regularMarketChangePercent?: number;
          regularMarketTime?: number;
        };
        timestamp?: number[];
        indicators?: {
          quote?: Array<{
            open?: Array<number | null>;
            high?: Array<number | null>;
            low?: Array<number | null>;
            close?: Array<number | null>;
          }>;
        };
      }>;
    };
  };

  const result = data.chart?.result?.[0];
  if (!result || !result.meta) {
    throw new Error('Empty chart result');
  }

  const timestamps = result.timestamp ?? [];
  const quote = result.indicators?.quote?.[0];
  const rawCandles: Candle[] = [];

  if (quote) {
    for (let i = 0; i < timestamps.length; i++) {
      const o = quote.open?.[i];
      const h = quote.high?.[i];
      const l = quote.low?.[i];
      const c = quote.close?.[i];
      if (
        typeof o === 'number' &&
        typeof h === 'number' &&
        typeof l === 'number' &&
        typeof c === 'number' &&
        Number.isFinite(o) &&
        Number.isFinite(h) &&
        Number.isFinite(l) &&
        Number.isFinite(c) &&
        h >= l
      ) {
        rawCandles.push({ ts: timestamps[i], open: o, high: h, low: l, close: c });
      }
    }
  }

  // Deduplicate & sort strictly ascending timestamps for Lightweight Charts
  const merged = cfg.aggregateHours ? aggregateCandles(rawCandles, cfg.aggregateHours) : rawCandles;
  const dedupedMap = new Map<number, Candle>();
  for (const c of merged) {
    dedupedMap.set(c.ts, c);
  }
  const candles = Array.from(dedupedMap.values())
    .sort((a, b) => a.ts - b.ts)
    .slice(-260);

  const livePrice =
    typeof result.meta.regularMarketPrice === 'number' &&
    Number.isFinite(result.meta.regularMarketPrice)
      ? result.meta.regularMarketPrice
      : candles.at(-1)?.close ?? 0;

  // Ensure the final candle reflects livePrice cleanly
  if (candles.length > 0 && livePrice > 0) {
    const last = candles[candles.length - 1];
    last.close = livePrice;
    last.high = Math.max(last.high, livePrice);
    last.low = Math.min(last.low, livePrice);
  }

  const changePct =
    typeof result.meta.regularMarketChangePercent === 'number' &&
    Number.isFinite(result.meta.regularMarketChangePercent)
      ? Number(result.meta.regularMarketChangePercent.toFixed(2))
      : 0;

  const ref = candles.length >= 2 ? candles[candles.length - 2] : candles[0];
  const curr = candles.length >= 1 ? candles[candles.length - 1] : undefined;

  const probeLow = Math.min(curr?.low ?? livePrice, livePrice);
  const probeHigh = Math.max(curr?.high ?? livePrice, livePrice);
  const htfSnapshot = await getHtfSnapshot(inst, tf, candles);
  const htfGate = evaluateHtfKeyLevelGate(htfSnapshot, inst.decimals, probeLow, probeHigh, livePrice);

  let crt: {
    high: number;
    eq: number;
    low: number;
    entry: number | null;
    sl: number | null;
    phase: SetupPhase;
    phaseLabel: string;
    bias: Bias;
    htfGate: ReturnType<typeof evaluateHtfKeyLevelGate>;
  } | null = null;

  if (ref && ref.high >= ref.low) {
    const crtHigh = ref.high;
    const crtLow = ref.low;
    const crtEq = (crtHigh + crtLow) / 2;
    const rangeSize = Math.max(crtHigh - crtLow, 1e-9);

    let phase: SetupPhase = 'RANGE';
    let phaseLabel = 'Range Set';
    let bias: Bias = 'Neutral';
    let entry: number | null = null;
    let sl: number | null = null;

    if (curr && crtHigh > crtLow) {
      const sweptLow = curr.low < crtLow;
      const sweptHigh = curr.high > crtHigh;
      const latest = livePrice || curr.close;
      const reenteredFromLow = sweptLow && latest > crtLow;
      const reenteredFromHigh = sweptHigh && latest < crtHigh;

      const waitKlLabel =
        htfGate.h4Hit && !htfGate.d1Hit
          ? 'Wait D1 KL'
          : htfGate.d1Hit && !htfGate.h4Hit
            ? 'Wait H4 KL'
            : 'No H4/D1 KL';

      if (
        (reenteredFromLow && !reenteredFromHigh) ||
        (reenteredFromLow && reenteredFromHigh && latest >= crtEq)
      ) {
        bias = 'Bullish';
        entry = Math.min(Math.max((crtLow + latest) / 2, crtLow), crtEq);
        sl = curr.low;
        phase = htfGate.bothConfirmed ? 'REENTRY' : 'SWEEP';
        phaseLabel = htfGate.bothConfirmed ? 'Confirmed' : waitKlLabel;
      } else if (reenteredFromHigh) {
        bias = 'Bearish';
        entry = Math.max(Math.min((crtHigh + latest) / 2, crtHigh), crtEq);
        sl = curr.high;
        phase = htfGate.bothConfirmed ? 'REENTRY' : 'SWEEP';
        phaseLabel = htfGate.bothConfirmed ? 'Confirmed' : waitKlLabel;
      } else if (sweptLow && !sweptHigh) {
        phase = 'SWEEP';
        phaseLabel = 'Sweep';
        bias = 'Bullish';
        entry = crtLow + rangeSize * 0.18;
        sl = curr.low;
      } else if (sweptHigh && !sweptLow) {
        phase = 'SWEEP';
        phaseLabel = 'Sweep';
        bias = 'Bearish';
        entry = crtHigh - rangeSize * 0.18;
        sl = curr.high;
      }
    }

    crt = { high: crtHigh, eq: crtEq, low: crtLow, entry, sl, phase, phaseLabel, bias, htfGate };
  }

  const payload = {
    pair: inst.pair,
    category: inst.category,
    sourceLabel: inst.sourceLabel,
    decimals: inst.decimals,
    timeframe: tf,
    ltf: LTF_BY_TF[tf],
    price: livePrice,
    priceFormatted: formatPrice(livePrice, inst.decimals),
    changePct,
    updatedAt: new Date().toISOString(),
    candles: candles.map((c) => ({
      time: c.ts,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    })),
    crt,
  };

  if (candles.length > 0) {
    chartCache.set(cacheKey, { fetchedAt: Date.now(), payload });
  }
  return payload;
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.get('/api/market', async (req, res) => {
    const rawTf = String(req.query.tf || 'H4').toUpperCase();
    if (!VALID_TFS.has(rawTf as Timeframe)) {
      res.status(400).json({ error: 'Unsupported timeframe. Use D1, H4, H1, M30, or M15.' });
      return;
    }
    const tf = rawTf as Timeframe;
    const force = req.query.force === '1';
    if (force) {
      tfCache.delete(tf);
    }

    try {
      const payload = await fetchAllForTimeframe(tf);
      res.setHeader('Cache-Control', 'no-store');
      res.json(payload);
    } catch {
      res.status(502).json({ error: 'Unable to fetch live market prices right now.' });
    }
  });

  app.get('/api/candles', async (req, res) => {
    const rawPair = String(req.query.pair || 'EURUSD').toUpperCase();
    const rawTf = String(req.query.tf || 'H4').toUpperCase();

    const inst = INSTRUMENT_MAP.get(rawPair);
    if (!inst) {
      res.status(400).json({ error: 'Unsupported instrument pair.' });
      return;
    }
    if (!VALID_TFS.has(rawTf as Timeframe)) {
      res.status(400).json({ error: 'Unsupported timeframe. Use D1, H4, H1, M30, or M15.' });
      return;
    }

    const tf = rawTf as Timeframe;
    if (req.query.force === '1') {
      chartCache.delete(`${inst.id}:${tf}`);
    }

    try {
      const payload = await fetchChartCandles(inst, tf);
      res.setHeader('Cache-Control', 'no-store');
      res.json(payload);
    } catch {
      res.status(502).json({ error: 'Unable to fetch live chart candles right now.' });
    }
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
  const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
  const ALLOWED_TF_HINTS = new Set(['AUTO', 'D1', 'H4', 'H1', 'M30', 'M15']);

  const CHART_ANALYSIS_SCHEMA = {
    type: 'object',
    properties: {
      isChartImage: {
        type: 'boolean',
        description: 'True only if the image shows a financial/trading price chart.',
      },
      detectedPair: {
        type: 'string',
        description: 'Detected symbol/pair such as EURUSD, GBPUSD, XAUUSD, BTCUSD, or Unknown.',
      },
      detectedTimeframe: {
        type: 'string',
        description: 'Detected chart timeframe such as D1, H4, H1, M30, M15, M5, or Unknown.',
      },
      bias: {
        type: 'string',
        enum: ['Bullish', 'Bearish', 'Neutral'],
      },
      amdPhase: {
        type: 'string',
        enum: [
          'Accumulation (Range)',
          'Manipulation (Sweep)',
          'Distribution (Re-entry)',
          'Unclear',
        ],
      },
      confirmationStatus: {
        type: 'string',
        enum: [
          'Confirmed',
          'Wait D1 KL',
          'Wait H4 KL',
          'No H4/D1 KL',
          'Wait Sweep',
          'Wait Re-entry',
          'No Valid Setup',
        ],
      },
      confidence: {
        type: 'string',
        enum: ['High', 'Medium', 'Low'],
      },
      d1KeyLevel: {
        type: 'object',
        properties: {
          reached: { type: 'boolean' },
          level: { type: 'string', description: 'Price or zone label such as PDH 1.0745 or Not visible.' },
          detail: { type: 'string', description: 'Short explanation in Burmese.' },
        },
        required: ['reached', 'level', 'detail'],
      },
      h4KeyLevel: {
        type: 'object',
        properties: {
          reached: { type: 'boolean' },
          level: { type: 'string', description: 'Price or zone label such as PH4L 1.0680 or Not visible.' },
          detail: { type: 'string', description: 'Short explanation in Burmese.' },
        },
        required: ['reached', 'level', 'detail'],
      },
      crtRange: {
        type: 'object',
        properties: {
          high: { type: 'string' },
          eq: { type: 'string' },
          low: { type: 'string' },
        },
        required: ['high', 'eq', 'low'],
      },
      tradePlan: {
        type: 'object',
        properties: {
          entry: { type: 'string' },
          stopLoss: { type: 'string' },
          takeProfit1: { type: 'string' },
          takeProfit2: { type: 'string' },
          estimatedRR: { type: 'string' },
        },
        required: ['entry', 'stopLoss', 'takeProfit1', 'takeProfit2', 'estimatedRR'],
      },
      summaryBurmese: {
        type: 'string',
        description: 'Clear 2-4 sentence trading analysis written in natural Burmese.',
      },
      keyObservations: {
        type: 'array',
        items: { type: 'string' },
        description: '3 to 5 concise observations in natural Burmese with standard trading terms.',
      },
      riskNote: {
        type: 'string',
        description: 'One concise Burmese note describing invalidation or caution.',
      },
    },
    required: [
      'isChartImage',
      'detectedPair',
      'detectedTimeframe',
      'bias',
      'amdPhase',
      'confirmationStatus',
      'confidence',
      'd1KeyLevel',
      'h4KeyLevel',
      'crtRange',
      'tradePlan',
      'summaryBurmese',
      'keyObservations',
      'riskNote',
    ],
  } as const;

  const CHART_SYSTEM_INSTRUCTION = `You are an expert institutional Forex, Metals, Indices, and Crypto analyst specializing strictly in Candle Range Theory (CRT), AMD (Accumulation, Manipulation, Distribution), Liquidity Sweeps, Fair Value Gaps (FVG), and Order Blocks (OB).

Analyze the uploaded chart screenshot carefully and follow this STRICT confirmation rule:
- A CRT setup can ONLY have confirmationStatus = "Confirmed" if BOTH D1 Key Level (e.g., PDH, PDL, D1 EQ, D1 Swing High/Low, Daily OB/FVG) AND H4 Key Level (e.g., PH4H, PH4L, H4 EQ, H4 Swing High/Low, H4 OB/FVG) appear to have been reached/mitigated by price (and sweep + re-entry occurred).
- If only H4 Key Level is reached (or visible), set confirmationStatus = "Wait D1 KL".
- If only D1 Key Level is reached (or visible), set confirmationStatus = "Wait H4 KL".
- If neither can be confirmed on the image (for example, a low timeframe screenshot with no HTF levels clearly visible or price is in mid-range), be honest—set reached=false and confirmationStatus = "No H4/D1 KL" (or "Wait Sweep" / "Wait Re-entry" as appropriate).
- Read exact price numbers from the chart axis whenever clearly readable. If a price level is not readable or not present, write "—" instead of inventing numbers.
- If the uploaded image is NOT a financial trading chart, set isChartImage = false and explain politely in summaryBurmese.
- Write summaryBurmese, keyObservations, riskNote, d1KeyLevel.detail, and h4KeyLevel.detail in clear, natural Burmese (Myanmar script) while keeping standard abbreviations (CRT, PDH, PDL, PH4H, PH4L, EQ, FVG, OB, SL, TP, R:R) in English.
- Keep responses concise and objective. Never promise guaranteed profits.`;

  app.post('/api/analyze-chart', express.json({ limit: '10mb' }), async (req, res) => {
    const body = req.body as {
      imageBase64?: unknown;
      mimeType?: unknown;
      note?: unknown;
      timeframeHint?: unknown;
    };

    if (typeof body.mimeType !== 'string' || !ALLOWED_IMAGE_MIMES.has(body.mimeType)) {
      res.status(400).json({ error: 'Unsupported image format. Please upload PNG, JPEG, or WebP.' });
      return;
    }

    if (typeof body.imageBase64 !== 'string' || body.imageBase64.trim().length < 32) {
      res.status(400).json({ error: 'Missing image data. Please select a chart screenshot.' });
      return;
    }

    const rawBase64 = body.imageBase64
      .trim()
      .replace(/^data:image\/(?:png|jpeg|webp);base64,/i, '')
      .replace(/\s+/g, '');

    if (!/^[A-Za-z0-9+/=]+$/.test(rawBase64)) {
      res.status(400).json({ error: 'Invalid base64 image payload.' });
      return;
    }

    const approxBytes = Math.floor((rawBase64.length * 3) / 4);
    if (approxBytes > MAX_IMAGE_BYTES) {
      res.status(413).json({ error: 'Image is too large. Please upload a screenshot under 6 MB.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error:
          'Chart analyzer is not configured yet. Please check your GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const rawTfHint =
      typeof body.timeframeHint === 'string' ? body.timeframeHint.trim().toUpperCase() : 'AUTO';
    const tfHint = ALLOWED_TF_HINTS.has(rawTfHint) ? rawTfHint : 'AUTO';

    const userNote =
      typeof body.note === 'string' ? body.note.trim().slice(0, 500) : '';

    const promptParts = [
      'Analyze this trading chart screenshot using Candle Range Theory (CRT) and the strict H4 + D1 Key Level confirmation rule.',
      tfHint !== 'AUTO' ? `User timeframe hint: ${tfHint}.` : '',
      userNote ? `User question / focus: ${userNote}` : '',
      'Return strictly valid JSON matching the schema.',
    ].filter(Boolean);

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: CHART_SYSTEM_INSTRUCTION,
        input: [
          {
            type: 'image',
            mime_type: body.mimeType,
            data: rawBase64,
          },
          {
            type: 'text',
            text: promptParts.join('\n'),
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: CHART_ANALYSIS_SCHEMA,
        },
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Empty analysis response returned. Please try again.' });
        return;
      }

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        res.status(502).json({ error: 'Could not parse analysis result. Please try again.' });
        return;
      }

      // Deterministic server-side guard: never return "Confirmed" unless both D1 & H4 KL are reached
      const d1Obj = parsed.d1KeyLevel as { reached?: unknown } | undefined;
      const h4Obj = parsed.h4KeyLevel as { reached?: unknown } | undefined;
      const d1Hit = Boolean(d1Obj && d1Obj.reached === true);
      const h4Hit = Boolean(h4Obj && h4Obj.reached === true);
      if (parsed.confirmationStatus === 'Confirmed' && !(d1Hit && h4Hit)) {
        parsed.confirmationStatus = h4Hit
          ? 'Wait D1 KL'
          : d1Hit
            ? 'Wait H4 KL'
            : 'No H4/D1 KL';
      }

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        id: `an-${Date.now()}`,
        analyzedAt: new Date().toISOString(),
        ...parsed,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
        res.status(403).json({
          error:
            'API key issue detected. Please verify your API key in Settings > Secrets and try again.',
        });
        return;
      }
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
        res.status(429).json({
          error: 'Too many requests right now (rate limit reached). Please wait a moment and retry.',
        });
        return;
      }
      res.status(502).json({ error: 'Unable to analyze this chart right now. Please try again.' });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (isProd && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`CRT Pulse server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
