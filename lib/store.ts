import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import type { AreaOfInterest, BriefPayload, DailyBrief } from "./types";
import { getSchedule } from "./scheduler";

const DATA = path.join(process.cwd(), "data");
const ARCHIVE = path.join(DATA, "archive.json");
const AOI = path.join(DATA, "aoi.json");

const DEFAULT_AOI: AreaOfInterest[] = [
  {
    id: "strait-hormuz",
    name: "Strait of Hormuz / tanker risk",
    keywords: ["hormuz", "tanker", "red sea", "houthi", "bab al-mandab"],
    createdAt: new Date().toISOString(),
  },
  {
    id: "taiwan-strait",
    name: "Taiwan Strait",
    keywords: ["taiwan", "pla navy", "south china sea", "adiz"],
    createdAt: new Date().toISOString(),
  },
];

async function ensureDir() {
  await mkdir(DATA, { recursive: true });
}

export async function loadArchive(): Promise<DailyBrief[]> {
  try {
    const raw = await readFile(ARCHIVE, "utf8");
    const parsed = JSON.parse(raw) as DailyBrief[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveBrief(brief: DailyBrief): Promise<DailyBrief[]> {
  await ensureDir();
  const archive = await loadArchive();
  const next = [
    brief,
    ...archive.filter((b) => b.dateKey !== brief.dateKey),
  ].slice(0, 14);
  await writeFile(ARCHIVE, JSON.stringify(next, null, 2));
  return next;
}

export async function loadAoi(): Promise<AreaOfInterest[]> {
  try {
    const raw = await readFile(AOI, "utf8");
    const parsed = JSON.parse(raw) as AreaOfInterest[];
    return Array.isArray(parsed) ? parsed : DEFAULT_AOI;
  } catch {
    return DEFAULT_AOI;
  }
}

export async function saveAoi(aoi: AreaOfInterest[]): Promise<void> {
  await ensureDir();
  await writeFile(AOI, JSON.stringify(aoi, null, 2));
}

export function yesterdayOf(
  archive: DailyBrief[],
  dateKey: string,
): DailyBrief | null {
  const older = archive.filter((b) => b.dateKey < dateKey);
  return older[0] ?? null;
}

export async function cachedPayload(): Promise<BriefPayload | null> {
  const archive = await loadArchive();
  const today = new Date().toISOString().slice(0, 10);
  const current = archive.find((b) => b.dateKey === today);
  if (!current) return null;
  return {
    current,
    previous: yesterdayOf(archive, today),
    aoi: await loadAoi(),
    schedule: await getSchedule(),
  };
}
