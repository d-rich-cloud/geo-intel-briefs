import { analyzeBrief } from "./analyst";
import { distill } from "./distill";
import { fetchSource } from "./fetch-rss";
import { fetchQuotes } from "./markets";
import { SOURCES } from "./sources";
import { getSchedule } from "./scheduler";
import { loadAoi, saveBrief, yesterdayOf } from "./store";
import type { BriefPayload, IntelItem } from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;

export async function runBrief(): Promise<BriefPayload> {
  const aoi = await loadAoi();
  const quotes = await fetchQuotes();
  const sourceResults = await Promise.all(
    SOURCES.map((source) => fetchSource(source, aoi)),
  );

  const items: IntelItem[] = [];
  const sourceHealth = SOURCES.map((source, i) => {
    const result = sourceResults[i];
    items.push(...result.items);
    return { name: source.name, ok: result.ok, items: result.items.length };
  });

  const now = Date.now();
  const currentItems = items.filter(
    (item) => Date.parse(item.publishedAt) >= now - DAY_MS,
  );
  const priorItems = items.filter((item) => {
    const t = Date.parse(item.publishedAt);
    return t < now - DAY_MS && t >= now - 2 * DAY_MS;
  });

  const currentPool = currentItems.length >= 8 ? currentItems : items;
  const generatedAt = new Date().toISOString();
  const dateKey = generatedAt.slice(0, 10);

  const draft = distill({
    items: currentPool,
    quotes,
    aoi,
    sourceHealth,
    dateKey,
    generatedAt,
  });
  const current = await analyzeBrief(draft);

  const archive = await saveBrief(current);
  const archivedYesterday = yesterdayOf(archive, dateKey);

  const priorDate = new Date(now - DAY_MS).toISOString().slice(0, 10);
  const previousFromFeed =
    priorItems.length >= 5
      ? distill({
          items: priorItems,
          quotes,
          aoi,
          sourceHealth,
          dateKey: priorDate,
          generatedAt: new Date(now - DAY_MS).toISOString(),
        })
      : null;

  return {
    current,
    previous: archivedYesterday ?? previousFromFeed,
    aoi,
    schedule: await getSchedule(),
  };
}
