import { confidenceHint, confidenceOf, evidenceMix } from "./confidence";
import { oilLine } from "./markets";
import { REGION_META, REGION_ORDER } from "./regions";
import type {
  AoiBrief,
  AreaOfInterest,
  DailyBrief,
  EvidenceMix,
  IntelItem,
  Quote,
  RegionalBrief,
  RegionId,
} from "./types";

const STOP = new Set([
  "the",
  "a",
  "an",
  "and",
  "or",
  "of",
  "to",
  "in",
  "on",
  "for",
  "with",
  "as",
  "at",
  "by",
  "from",
  "after",
  "over",
  "into",
  "about",
  "says",
  "said",
  "will",
  "new",
  "amid",
  "under",
  "against",
  "its",
  "has",
  "have",
  "been",
  "was",
  "were",
  "are",
  "is",
  "be",
]);

export function distill(input: {
  items: IntelItem[];
  quotes: Quote[];
  aoi: AreaOfInterest[];
  sourceHealth: { name: string; ok: boolean; items: number }[];
  dateKey?: string;
  generatedAt?: string;
}): DailyBrief {
  const { items, quotes, aoi, sourceHealth } = input;
  const ranked = [...items].sort((a, b) => scoreItem(b) - scoreItem(a));

  const regions = REGION_ORDER.map((id) =>
    buildRegion(
      id,
      ranked.filter(
        (item) =>
          item.regions.includes(id) ||
          (id === "energy-markets" &&
            (item.lane === "oil" || item.lane === "markets")),
      ),
    ),
  ).filter((r) => r.itemCount > 0);

  const aoiBriefs: AoiBrief[] = aoi
    .map((area) => {
      const hits = ranked.filter((item) => item.aoiHits.includes(area.id));
      if (!hits.length) {
        return {
          id: area.id,
          name: area.name,
          assessment: "No matching open-source items in this collection window.",
          bullets: [],
          itemCount: 0,
          confidence: "thin" as const,
          evidence: emptyMix(),
        };
      }
      const mix = evidenceMix(hits);
      const confidence = confidenceOf(hits, mix);
      return {
        id: area.id,
        name: area.name,
        assessment: withConfidence(synthesize(hits, area.name), confidence),
        bullets: hits.slice(0, 4).map((item) => `${item.title} (${item.source})`),
        itemCount: hits.length,
        confidence,
        evidence: mix,
      };
    })
    .sort((a, b) => b.itemCount - a.itemCount);

  const topGlobal = pickWorldSet(ranked);
  const worldLine = synthesize(topGlobal, "the global picture");
  const generatedAt = input.generatedAt ?? new Date().toISOString();

  return {
    generatedAt,
    dateKey: input.dateKey ?? generatedAt.slice(0, 10),
    worldLine,
    oilLine: oilLine(quotes),
    regions,
    aoi: aoiBriefs,
    quotes,
    sourceHealth,
    itemTotal: ranked.length,
    analyst: {
      used: false,
      model: null,
      note: "Extractive draft pending analyst pass.",
    },
  };
}

function buildRegion(id: RegionId, items: IntelItem[]): RegionalBrief {
  const unique = dedupe(items);
  const statements = unique
    .filter((i) => i.isStatement)
    .slice(0, 3)
    .map((i) => ({
      text: clip(i.title, 140),
      source: i.source,
      link: i.link,
    }));
  const dissent = unique
    .filter((i) => i.isDissent)
    .slice(0, 3)
    .map((i) => ({
      text: clip(i.title, 140),
      source: i.source,
      link: i.link,
    }));

  const mix = evidenceMix(unique);
  const confidence = confidenceOf(unique, mix);
  const assessment = unique.length
    ? withConfidence(synthesize(unique, REGION_META[id].label), confidence)
    : confidenceHint("thin");

  return {
    region: id,
    label: REGION_META[id].label,
    headline: unique[0]?.title ?? "Quiet collection window",
    assessment,
    bullets: unique.slice(0, 5).map((i) => `${i.title} — ${i.source}`),
    statements,
    dissent,
    itemCount: unique.length,
    sources: [...new Set(unique.map((i) => i.source))].slice(0, 8),
    confidence,
    evidence: mix,
  };
}

function withConfidence(
  text: string,
  level: NonNullable<RegionalBrief["confidence"]>,
): string {
  if (level === "thin" || level === "low") {
    return `${confidenceHint(level)} ${text}`;
  }
  return text;
}

function emptyMix(): EvidenceMix {
  return { official: 0, dissent: 0, osint: 0, compiler: 0, markets: 0 };
}

function synthesize(items: IntelItem[], subject: string): string {
  if (!items.length) {
    return `No current open-source items tagged to ${subject}.`;
  }
  const themes = topThemes(items);
  const sources = [...new Set(items.map((i) => i.source))].slice(0, 4);
  const stmt = items.filter((i) => i.isStatement).length;
  const diss = items.filter((i) => i.isDissent).length;
  const themeBit = themes.length
    ? `Recurring themes: ${themes.join("; ")}.`
    : `Lead item: ${clip(items[0].title, 110)}.`;
  const voice =
    stmt || diss
      ? ` Official/leader voice in ${stmt} item${stmt === 1 ? "" : "s"}; dissent or rights pushback in ${diss}.`
      : "";
  return `${items.length} item${items.length === 1 ? "" : "s"} on ${subject} from ${sources.join(", ")}. ${themeBit}${voice}`;
}

function topThemes(items: IntelItem[]): string[] {
  const freq = new Map<string, number>();
  for (const item of items.slice(0, 20)) {
    const tokens = tokenize(`${item.title} ${item.summary}`);
    const seen = new Set<string>();
    for (let i = 0; i < tokens.length - 1; i++) {
      const bigram = `${tokens[i]} ${tokens[i + 1]}`;
      if (seen.has(bigram)) continue;
      seen.add(bigram);
      freq.set(bigram, (freq.get(bigram) ?? 0) + 1);
    }
  }
  return [...freq.entries()]
    .filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([k]) => k);
}

const SIGNAL =
  /\b(war|strike|missile|sanction|invasion|ceasefire|attack|nuclear|opec|hormuz|blockade|coup|troops|drone|refugee|election|summit)\b/i;

function scoreItem(item: IntelItem): number {
  const ageH = (Date.now() - Date.parse(item.publishedAt)) / 36e5;
  let s = Math.max(0, 36 - ageH);
  if (item.lane === "osint") s += 8;
  if (item.lane === "statement") s += 6;
  if (item.lane === "oil") s += 5;
  if (item.lane === "dissent") s += 4;
  s += item.regions.length * 1.5;
  if (SIGNAL.test(`${item.title} ${item.summary}`)) s += 7;
  return s;
}

function pickWorldSet(items: IntelItem[]): IntelItem[] {
  const picked: IntelItem[] = [];
  const seenRegion = new Set<string>();
  for (const item of items) {
    const novel = item.regions.some((r) => !seenRegion.has(r));
    if (novel || picked.length < 4) {
      picked.push(item);
      item.regions.forEach((r) => seenRegion.add(r));
    }
    if (picked.length >= 12) break;
  }
  return picked.length ? picked : items.slice(0, 8);
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOP.has(t));
}

function dedupe(items: IntelItem[]): IntelItem[] {
  const out: IntelItem[] = [];
  for (const item of items) {
    const key = item.title.toLowerCase().slice(0, 48);
    if (out.some((x) => x.title.toLowerCase().slice(0, 48) === key)) continue;
    out.push(item);
  }
  return out;
}

function clip(text: string, n: number): string {
  return text.length <= n ? text : `${text.slice(0, n - 1)}…`;
}
