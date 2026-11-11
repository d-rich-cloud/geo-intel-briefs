import type { Quote } from "./types";

const SYMBOLS: {
  symbol: string;
  name: string;
  stooq: string;
  eiaId?: string;
}[] = [
  { symbol: "CL=F", name: "WTI crude", stooq: "cl.f", eiaId: "RWTC" },
  { symbol: "BZ=F", name: "Brent crude", stooq: "eb.f", eiaId: "RBRTE" },
  { symbol: "^GSPC", name: "S&P 500", stooq: "^spx" },
  { symbol: "^IXIC", name: "Nasdaq", stooq: "^ndq" },
  { symbol: "^GDAXI", name: "DAX", stooq: "^dax" },
  { symbol: "^N225", name: "Nikkei", stooq: "^nkx" },
  { symbol: "GC=F", name: "Gold", stooq: "gc.f" },
  { symbol: "DX-Y.NYB", name: "US dollar index", stooq: "dx.f" },
];

export async function fetchQuotes(): Promise<Quote[]> {
  const eia = await fetchEiaSpot();
  return Promise.all(
    SYMBOLS.map(async (def) => {
      const fromEia = def.eiaId ? eia.get(def.eiaId) : undefined;
      if (fromEia?.price != null) {
        return { ...fromEia, symbol: def.symbol, name: def.name };
      }
      const yahoo = await fetchYahooDaily(def.symbol, def.name);
      if (yahoo.price != null) return yahoo;
      return fetchStooq(def.stooq, def.symbol, def.name);
    }),
  );
}

async function fetchEiaSpot(): Promise<Map<string, Quote>> {
  const out = new Map<string, Quote>();
  const key = process.env.EIA_API_KEY?.trim();
  if (!key) return out;
  try {
    const url =
      "https://api.eia.gov/v2/petroleum/pri/spt/data/" +
      `?api_key=${encodeURIComponent(key)}` +
      "&frequency=daily&data[0]=value&sort[0][column]=period&sort[0][direction]=desc&length=8" +
      "&facets[product][]=EPCBRENT&facets[product][]=EPCWTI";
    const res = await fetch(url, {
      signal: AbortSignal.timeout(12000),
      cache: "no-store",
    });
    if (!res.ok) return out;
    const json = (await res.json()) as {
      response?: {
        data?: { period: string; product: string; value: number | string }[];
      };
    };
    const rows = json.response?.data ?? [];
    const grouped = new Map<string, { period: string; value: number }[]>();
    for (const row of rows) {
      const product = row.product === "EPCWTI" ? "RWTC" : row.product === "EPCBRENT" ? "RBRTE" : "";
      if (!product) continue;
      const value = Number(row.value);
      if (!Number.isFinite(value)) continue;
      const list = grouped.get(product) ?? [];
      list.push({ period: row.period, value });
      grouped.set(product, list);
    }
    for (const [id, list] of grouped) {
      const sorted = list.sort((a, b) => b.period.localeCompare(a.period));
      const last = sorted[0];
      const prev = sorted[1];
      const changePct =
        last && prev && prev.value
          ? ((last.value - prev.value) / prev.value) * 100
          : null;
      out.set(id, {
        symbol: id,
        name: id,
        price: last?.value ?? null,
        changePct,
        asOf: last?.period ?? null,
        source: "EIA spot",
      });
    }
  } catch {
    return out;
  }
  return out;
}

async function fetchYahooDaily(symbol: string, name: string): Promise<Quote> {
  const empty: Quote = {
    symbol,
    name,
    price: null,
    changePct: null,
    asOf: null,
    source: "Yahoo",
  };
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      symbol,
    )}?interval=1d&range=1mo`;
    const res = await fetch(url, {
      headers: {
        "user-agent": "Mozilla/5.0 GeoIntelBriefs/1.0",
        accept: "application/json",
      },
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });
    if (!res.ok) return empty;
    const json = (await res.json()) as {
      chart?: {
        result?: {
          timestamp?: number[];
          meta?: { regularMarketPrice?: number; regularMarketTime?: number };
          indicators?: { quote?: { close?: (number | null)[] }[] };
        }[];
      };
    };
    const result = json.chart?.result?.[0];
    const closes = result?.indicators?.quote?.[0]?.close ?? [];
    const stamps = result?.timestamp ?? [];
    const series: { t: number; c: number }[] = [];
    for (let i = 0; i < closes.length; i++) {
      const c = closes[i];
      const t = stamps[i];
      if (c != null && Number.isFinite(c) && t) series.push({ t, c });
    }
    if (series.length < 2) return empty;
    const last = series[series.length - 1];
    const prev = series[series.length - 2];
    const live = result?.meta?.regularMarketPrice;
    const liveT = result?.meta?.regularMarketTime;
    const useLive = live != null && liveT != null && liveT > last.t;
    const price = useLive ? live : last.c;
    const basis = useLive ? last.c : prev.c;
    const changePct = basis ? ((price - basis) / basis) * 100 : null;
    const asOf = new Date((useLive ? liveT! : last.t) * 1000)
      .toISOString()
      .slice(0, 10);
    return {
      symbol,
      name,
      price,
      changePct,
      asOf,
      source: "Yahoo session close",
    };
  } catch {
    return empty;
  }
}

async function fetchStooq(
  stooq: string,
  symbol: string,
  name: string,
): Promise<Quote> {
  const empty: Quote = {
    symbol,
    name,
    price: null,
    changePct: null,
    asOf: null,
    source: "Stooq",
  };
  try {
    const url = `https://stooq.com/q/d/l/?s=${encodeURIComponent(stooq)}&i=d`;
    const res = await fetch(url, {
      headers: { "user-agent": "GeoIntelBriefs/1.0" },
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });
    if (!res.ok) return empty;
    const text = await res.text();
    const rows = text
      .trim()
      .split("\n")
      .slice(1)
      .map((line) => line.split(","))
      .filter((cols) => cols.length >= 5 && cols[4] !== "null");
    if (rows.length < 2) return empty;
    const last = rows[rows.length - 1];
    const prev = rows[rows.length - 2];
    const price = Number(last[4]);
    const prior = Number(prev[4]);
    if (!Number.isFinite(price)) return empty;
    return {
      symbol,
      name,
      price,
      changePct: prior ? ((price - prior) / prior) * 100 : null,
      asOf: last[0],
      source: "Stooq daily",
    };
  } catch {
    return empty;
  }
}

export function oilLine(quotes: Quote[]): string {
  const wti = quotes.find((q) => q.symbol === "CL=F");
  const brent = quotes.find((q) => q.symbol === "BZ=F");
  const bits: string[] = [];
  if (wti?.price != null) {
    bits.push(`WTI $${wti.price.toFixed(2)}${fmtChg(wti.changePct)}`);
  }
  if (brent?.price != null) {
    bits.push(`Brent $${brent.price.toFixed(2)}${fmtChg(brent.changePct)}`);
  }
  if (!bits.length) return "Oil quotes unavailable from EIA, Yahoo, and Stooq.";
  const move = Math.max(
    Math.abs(wti?.changePct ?? 0),
    Math.abs(brent?.changePct ?? 0),
  );
  const tone =
    move >= 5
      ? "Large day-on-day close — treat as a supply or risk-premium move until corroborated."
      : move >= 2
        ? "Elevated session-to-session move."
        : move >= 1
          ? "Moderate day-on-day close."
          : "Contained day-on-day close.";
  const src = wti?.source || brent?.source || "market feed";
  const asOf = wti?.asOf || brent?.asOf;
  const stamp = asOf ? ` As of ${asOf} (${src}).` : ` Source: ${src}.`;
  return `${bits.join(" · ")}. ${tone}${stamp}`;
}

function fmtChg(pct: number | null): string {
  if (pct == null) return "";
  const sign = pct >= 0 ? "+" : "";
  return ` (${sign}${pct.toFixed(2)}% d/d)`;
}
