import { loadAoi, saveAoi } from "@/lib/store";
import type { AreaOfInterest } from "@/lib/types";
import { connection, NextResponse } from "next/server";
import { randomUUID } from "crypto";

export async function GET() {
  await connection();
  return NextResponse.json(await loadAoi());
}

export async function POST(req: Request) {
  const body = (await req.json()) as { name?: string; keywords?: string };
  const name = body.name?.trim();
  const keywords = (body.keywords ?? "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
  if (!name || !keywords.length) {
    return NextResponse.json(
      { error: "Name and at least one keyword are required." },
      { status: 400 },
    );
  }
  const aoi = await loadAoi();
  const next: AreaOfInterest[] = [
    {
      id: randomUUID().slice(0, 8),
      name,
      keywords,
      createdAt: new Date().toISOString(),
    },
    ...aoi,
  ];
  await saveAoi(next);
  return NextResponse.json(next);
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }
  const aoi = await loadAoi();
  const next = aoi.filter((a) => a.id !== id);
  await saveAoi(next);
  return NextResponse.json(next);
}
