import { briefToMarkdown } from "@/lib/export-brief";
import { loadArchive } from "@/lib/store";
import { connection, NextResponse } from "next/server";

export async function GET() {
  await connection();
  const archive = await loadArchive();
  const brief = archive[0];
  if (!brief) {
    return NextResponse.json({ error: "No brief to export" }, { status: 404 });
  }
  const markdown = briefToMarkdown(brief);
  return new NextResponse(markdown, {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "content-disposition": `attachment; filename="geo-intel-brief-${brief.dateKey}.md"`,
    },
  });
}
