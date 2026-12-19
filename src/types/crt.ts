export type AppView = 'scanner' | 'chart' | 'analyze' | 'analytics';
export type Timeframe = 'D1' | 'H4' | 'H1' | 'M30' | 'M15';
export type MarketCategory = 'ALL' | 'majors' | 'crosses' | 'metals' | 'indices' | 'crypto';
export type Phase = 'ALL' | 'REENTRY' | 'SWEEP' | 'RANGE';
export type SetupPhase = Exclude<Phase, 'ALL'>;
export type Bias = 'Bullish' | 'Bearish' | 'Neutral';
export type Killzone = 'ALL' | 'NY' | 'LONDON';
export type TradeKillzone = Exclude<Killzone, 'ALL'>;
export type Period = '7D' | '30D' | '90D';

export interface ChartAnalysisResult {
  id: string;
  analyzedAt: string;
  isChartImage: boolean;
  detectedPair: string;
  detectedTimeframe: string;
  bias: Bias;
  amdPhase: string;
  confirmationStatus: string;
  confidence: 'High' | 'Medium' | 'Low';
  d1KeyLevel: {
    reached: boolean;
    level: string;
    detail: string;
  };
  h4KeyLevel: {
    reached: boolean;
    level: string;
    detail: string;
  };
  crtRange: {
    high: string;
    eq: string;
    low: string;
  };
  tradePlan: {
    entry: string;
    stopLoss: string;
    takeProfit1: string;
    takeProfit2: string;
    estimatedRR: string;
  };
  summaryBurmese: string;
  keyObservations: string[];
  riskNote: string;
}

export interface ChecklistItem {
  id: string;
  done: boolean;
  text: string;
}

export interface HtfKeyLevelGate {
  d1Hit: boolean;
  d1Label: string | null;
  d1Price: string | null;
  d1PriceNum: number | null;
  h4Hit: boolean;
  h4Label: string | null;
  h4Price: string | null;
  h4PriceNum: number | null;
  bothConfirmed: boolean;
  statusLabel: string;
  pdh: string;
  pdl: string;
  d1Eq: string;
  ph4h: string;
  ph4l: string;
  h4Eq: string;
  pdhNum: number;
  pdlNum: number;
  d1EqNum: number;
  ph4hNum: number;
  ph4lNum: number;
  h4EqNum: number;
}

export interface CrtSetupLevels {
  high: string;
  eq: string;
  entry: string;
  low: string;
  sl: string;
  ltf: string;
  rr: string;
  phase: SetupPhase;
  phaseLabel: string;
  bias: Bias;
  subtitle: string;
  checks: ChecklistItem[];
  htfGate?: HtfKeyLevelGate;
}

export interface LiveMarketItem {
  id: string;
  pair: string;
  category: Exclude<MarketCategory, 'ALL'>;
  sourceLabel: string;
  price: string;
  rawPrice: number;
  changePct: number;
  marketTime: number;
  levels: CrtSetupLevels;
}

export interface LiveMarketResponse {
  timeframe: Timeframe;
  ltf: string;
  updatedAt: string;
  total: number;
  loaded: number;
  failed: number;
  items: LiveMarketItem[];
}

export interface CrtSetup {
  id: string;
  pair: string;
  price: string;
  category: Exclude<MarketCategory, 'ALL'>;
  sourceLabel: string;
  changePct: number;
  byTimeframe: Partial<Record<Timeframe, CrtSetupLevels>>;
}

export interface CandlePoint {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface ChartCrtOverlay {
  high: number;
  eq: number;
  low: number;
  entry: number | null;
  sl: number | null;
  phase: SetupPhase;
  phaseLabel: string;
  bias: Bias;
  htfGate?: HtfKeyLevelGate;
}

export interface ChartDataResponse {
  pair: string;
  category: Exclude<MarketCategory, 'ALL'>;
  sourceLabel: string;
  decimals: number;
  timeframe: Timeframe;
  ltf: string;
  price: number;
  priceFormatted: string;
  changePct: number;
  updatedAt: string;
  candles: CandlePoint[];
  crt: ChartCrtOverlay | null;
}

export interface ClosedTrade {
  id: string;
  date: string;
  kz: TradeKillzone;
  pair: string;
  type: string;
  gate: '3/3 Confirmed' | '2/3 Early';
  outcomeR: number;
  isCustom?: boolean;
}

export interface EquityPoint {
  label: string;
  r: number;
  detail: string;
}

export interface TimeframeBreakdown {
  label: string;
  winRate: string;
  meta: string;
  accent: 'bullish' | 'primary' | 'neutral';
}

export interface PairPerformance {
  pair: string;
  netR: number;
  winRate: string;
  widthPct: number;
  accent: 'bullish' | 'primary' | 'secondary' | 'outline';
}

export interface PeriodMetrics {
  winRate: string;
  winDelta: string;
  wins: number;
  totalSetups: number;
  avgRR: string;
  profitFactor: string;
  netR: number;
  maxDrawdown: string;
  bestKillzone: string;
  bestKillzoneWR: string;
  bestKillzoneSub: string;
  gate3Count: number;
  gate3NetR: string;
  gate3WR: string;
  gate2Count: number;
  gate2NetR: string;
  gate2WR: string;
  curve: EquityPoint[];
  timeframes: TimeframeBreakdown[];
  pairs: PairPerformance[];
  sessionCounts: {
    all: number;
    ny: number;
    london: number;
  };
}
