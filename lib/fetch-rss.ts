import { XMLParser } from "fast-xml-parser";
import { createHash } from "crypto";
import type { AreaOfInterest, IntelItem, Lane, SourceDef } from "./types";
import { classifyRegions } from "./regions";

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  trimValues: true,
});

const UA =
  "GeoIntelBriefs/1.0 (open-source research dashboard; +https://localhost)";

function asArray<T>(value: T | T[] | undefined | null): T[] {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

function textOf(node: unknown): string {
  if (node == null) return "";
  if (typeof node === "string") return node;
  if (typeof node === "number") return String(node);
  if (typeof node === "object") {
    const rec = node as Record<string, unknown>;
    if (typeof rec["#text"] === "string") return rec["#text"];
    if (typeof rec._ === "string") return rec._;
  }
  return "";
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

const STATEMENT_RE =
  /\b(said|says|announced|remarks|statement|spokesman|spokesperson|president|prime minister|secretary-general|minister|king |emir|chancellor)\b/i;
const DISSENT_RE =
  /\b(condemn(ed|s)?|denounc(ed|es)?|protest|opposition|reject(ed|s)?|walkout|boycott|criticiz(ed|es)?|dissent|accused|rights group|amnesty|human rights)\b/i;

export async function fetchSource(
  source: SourceDef,
  aoi: AreaOfInterest[],
): Promise<{ items: IntelItem[]; ok: boolean }> {
  try {
    const res = await fetch(source.url, {
      headers: { "user-agent": UA, accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, */*" },
      signal: AbortSignal.timeout(12000),
      cache: "no-store",
    });
    if (!res.ok) return { items: [], ok: false };
    const xml = await res.text();
    const items = parseFeed(xml, source, aoi);
    return { items, ok: true };
  } catch {
    return { items: [], ok: false };
  }
}

export function parseFeed(
  xml: string,
  source: SourceDef,
  aoi: AreaOfInterest[],
): IntelItem[] {
  let doc: Record<string, unknown>;
  try {
    doc = parser.parse(xml) as Record<string, unknown>;
  } catch {
    return [];
  }

  const rssItems = asArray(
    (doc.rss as Record<string, unknown> | undefined)?.channel
      ? (
          (doc.rss as Record<string, unknown>).channel as Record<
            string,
            unknown
          >
        ).item
      : undefined,
  );
  const rdfItems = asArray(
    (doc["rdf:RDF"] as Record<string, unknown> | undefined)?.item,
  );
  const atomFeed = doc.feed as Record<string, unknown> | undefined;
  const atomItems = asArray(atomFeed?.entry);

  const raw = [...rssItems, ...rdfItems, ...atomItems].slice(0, 40);

  return raw
    .map((entry) => normalizeItem(entry as Record<string, unknown>, source, aoi))
    .filter((item): item is IntelItem => Boolean(item));
}

function normalizeItem(
  entry: Record<string, unknown>,
  source: SourceDef,
  aoi: AreaOfInterest[],
): IntelItem | null {
  const title = stripHtml(textOf(entry.title));
  if (!title) return null;

  const link =
    pickLink(entry.link) ||
    textOf(entry.guid) ||
    textOf(entry.id) ||
    "";
  const summary = stripHtml(
    textOf(entry.description) ||
      textOf(entry.summary) ||
      textOf(entry.content) ||
      textOf(entry["content:encoded"]),
  ).slice(0, 420);

  const publishedAt = parseDate(
    textOf(entry.pubDate) ||
      textOf(entry.published) ||
      textOf(entry.updated) ||
      textOf(entry["dc:date"]),
  );

  const blob = `${title} ${summary}`;
  const regions = classifyRegions(blob);
  const aoiHits = aoi
    .filter((area) => area.keywords.some((kw) => keywordHit(blob, kw)))
    .map((area) => area.id);

  const isStatement =
    source.lane === "statement" || STATEMENT_RE.test(blob);
  const isDissent = source.lane === "dissent" || DISSENT_RE.test(blob);

  const id = createHash("sha1")
    .update(`${source.id}|${title}|${link}`)
    .digest("hex")
    .slice(0, 16);

  return {
    id,
    title,
    summary,
    link,
    publishedAt,
    source: source.name,
    lane: inferLane(source.lane, isStatement, isDissent),
    regions,
    aoiHits,
    isStatement,
    isDissent,
  };
}

function inferLane(
  sourceLane: Lane,
  isStatement: boolean,
  isDissent: boolean,
): Lane {
  if (sourceLane === "oil" || sourceLane === "markets" || sourceLane === "osint")
    return sourceLane;
  if (sourceLane === "statement") return "statement";
  if (sourceLane === "dissent") return "dissent";
  if (isDissent) return "dissent";
  if (isStatement) return "statement";
  return "news";
}

function pickLink(node: unknown): string {
  if (typeof node === "string") return node;
  const list = asArray(node as Record<string, unknown>);
  for (const item of list) {
    if (!item) continue;
    if (typeof item === "string") return item;
    const rec = item as Record<string, unknown>;
    if (rec["@_href"]) return String(rec["@_href"]);
    if (rec["#text"]) return String(rec["#text"]);
  }
  return "";
}

function keywordHit(text: string, keyword: string): boolean {
  const trimmed = keyword.trim();
  if (!trimmed) return false;
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}\\b`, "i").test(text);
}

function parseDate(value: string): string {
  const t = Date.parse(value);
  if (Number.isNaN(t)) return new Date().toISOString();
  return new Date(t).toISOString();
}
