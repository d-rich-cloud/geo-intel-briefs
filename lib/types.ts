export type Lane =
  | "osint"
  | "news"
  | "statement"
  | "dissent"
  | "markets"
  | "oil";

export type RegionId =
  | "north-america"
  | "latin-america"
  | "europe"
  | "russia-eurasia"
  | "mena"
  | "sub-saharan-africa"
  | "south-asia"
  | "east-asia-pacific"
  | "global-institutions"
  | "energy-markets";

export interface SourceDef {
  id: string;
  name: string;
  url: string;
  lane: Lane;
}

export interface IntelItem {
  id: string;
  title: string;
  summary: string;
  link: string;
  publishedAt: string;
  source: string;
  lane: Lane;
  regions: RegionId[];
  aoiHits: string[];
  isStatement: boolean;
  isDissent: boolean;
}

export interface AreaOfInterest {
  id: string;
  name: string;
  keywords: string[];
  createdAt: string;
}

export interface Quote {
  symbol: string;
  name: string;
  price: number | null;
  changePct: number | null;
  asOf?: string | null;
  source?: string;
}

export type Confidence = "high" | "medium" | "low" | "thin";

export interface EvidenceMix {
  official: number;
  dissent: number;
  osint: number;
  compiler: number;
  markets: number;
}

export interface StatementLine {
  text: string;
  source: string;
  link: string;
}

export interface RegionalBrief {
  region: RegionId;
  label: string;
  headline: string;
  assessment: string;
  bullets: string[];
  statements: StatementLine[];
  dissent: StatementLine[];
  itemCount: number;
  sources: string[];
  confidence?: Confidence;
  evidence?: EvidenceMix;
}

export interface AoiBrief {
  id: string;
  name: string;
  assessment: string;
  bullets: string[];
  itemCount: number;
  confidence?: Confidence;
  evidence?: EvidenceMix;
}

export interface AnalystMeta {
  used: boolean;
  model: string | null;
  note: string;
}

export interface DailyBrief {
  generatedAt: string;
  dateKey: string;
  worldLine: string;
  oilLine: string;
  regions: RegionalBrief[];
  aoi: AoiBrief[];
  quotes: Quote[];
  sourceHealth: { name: string; ok: boolean; items: number }[];
  itemTotal: number;
  analyst?: AnalystMeta;
}

export interface ScheduleInfo {
  cron: string;
  timezone: string;
  lastRun: string | null;
  nextRun: string | null;
}

export interface BriefPayload {
  current: DailyBrief;
  previous: DailyBrief | null;
  aoi: AreaOfInterest[];
  schedule: ScheduleInfo;
}
