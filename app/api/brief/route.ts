import { runBrief } from "@/lib/pipeline";
import { getSchedule } from "@/lib/scheduler";
import { cachedPayload } from "@/lib/store";
import { connection, NextResponse } from "next/server";

export async function GET(req: Request) {
  await connection();
  const refresh = new URL(req.url).searchParams.get("refresh") === "1";
  try {
    if (!refresh) {
      const cached = await cachedPayload();
      if (cached) return NextResponse.json(cached);
    }
    const payload = await runBrief();
    return NextResponse.json({
      ...payload,
      schedule: payload.schedule ?? (await getSchedule()),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Brief failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
