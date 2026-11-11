import cron from "node-cron";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import type { ScheduleInfo } from "./types";

const DATA = path.join(process.cwd(), "data");
const FILE = path.join(DATA, "schedule.json");
const DEFAULT_CRON = "0 6 * * *";
const TZ = "UTC";

declare global {
  var __geoIntelCron: string | undefined;
}

export function cronExpr(): string {
  const raw = process.env.COLLECT_CRON?.trim() || DEFAULT_CRON;
  return cron.validate(raw) ? raw : DEFAULT_CRON;
}

export async function getSchedule(): Promise<ScheduleInfo> {
  const expr = cronExpr();
  let lastRun: string | null = null;
  try {
    const raw = await readFile(FILE, "utf8");
    const parsed = JSON.parse(raw) as { lastRun?: string };
    lastRun = parsed.lastRun ?? null;
  } catch {
    lastRun = null;
  }
  return {
    cron: expr,
    timezone: TZ,
    lastRun,
    nextRun: nextUtcRun(expr).toISOString(),
  };
}

export async function markScheduleRun(at = new Date()): Promise<void> {
  await mkdir(DATA, { recursive: true });
  await writeFile(
    FILE,
    JSON.stringify({ lastRun: at.toISOString() }, null, 2),
  );
}

export function startScheduler(): void {
  const expr = cronExpr();
  if (globalThis.__geoIntelCron === expr) return;
  globalThis.__geoIntelCron = expr;
  cron.schedule(
    expr,
    () => {
      void runScheduledCollect();
    },
    { timezone: TZ },
  );
  console.log(`[geo-intel] scheduled collection ${expr} ${TZ}`);
}

async function runScheduledCollect() {
  const { runBrief } = await import("./pipeline");
  try {
    await runBrief();
    await markScheduleRun();
    console.log("[geo-intel] scheduled collection finished");
  } catch (error) {
    console.error("[geo-intel] scheduled collection failed", error);
  }
}

function nextUtcRun(expr: string): Date {
  const parts = expr.split(/\s+/);
  const minute = Number(parts[0] ?? 0);
  const hour = Number(parts[1] ?? 6);
  const now = new Date();
  const next = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
      Number.isFinite(hour) ? hour : 6,
      Number.isFinite(minute) ? minute : 0,
      0,
      0,
    ),
  );
  if (next.getTime() <= now.getTime()) {
    next.setUTCDate(next.getUTCDate() + 1);
  }
  return next;
}
