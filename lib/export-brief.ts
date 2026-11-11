import type { DailyBrief } from "./types";

export function briefToMarkdown(brief: DailyBrief): string {
  const lines: string[] = [
    `# Geo Intel Brief — ${brief.dateKey}`,
    "",
    `Unclassified // Open source. Generated ${brief.generatedAt}.`,
    brief.analyst?.used
      ? `Analyst: ${brief.analyst.model}.`
      : "Analyst: extractive draft.",
    "",
    "## World",
    brief.worldLine,
    "",
    "## Oil & markets",
    brief.oilLine,
    "",
  ];

  const quotes = brief.quotes.filter((q) => q.price != null);
  if (quotes.length) {
    lines.push("| Contract | Price | d/d | As of | Source |", "| --- | ---: | ---: | --- | --- |");
    for (const q of quotes) {
      const chg =
        q.changePct == null
          ? "—"
          : `${q.changePct >= 0 ? "+" : ""}${q.changePct.toFixed(2)}%`;
      lines.push(
        `| ${q.name} | ${q.price!.toFixed(2)} | ${chg} | ${q.asOf ?? "—"} | ${q.source} |`,
      );
    }
    lines.push("");
  }

  const aoi = brief.aoi.filter((a) => a.itemCount > 0);
  if (aoi.length) {
    lines.push("## Areas of interest", "");
    for (const area of aoi) {
      lines.push(
        `### ${area.name}`,
        `Confidence: ${area.confidence}. ${area.itemCount} items.`,
        "",
        area.assessment,
        "",
        ...area.bullets.map((b) => `- ${b}`),
        "",
      );
    }
  }

  lines.push("## Regional briefs", "");
  for (const region of brief.regions) {
    lines.push(
      `### ${region.label}`,
      `Confidence: ${region.confidence}. ${region.itemCount} items. ${mixLine(region.evidence)}`,
      "",
      region.assessment,
      "",
      ...region.bullets.map((b) => `- ${b}`),
    );
    if (region.statements.length) {
      lines.push("", "**Leader / institution**");
      for (const s of region.statements) {
        lines.push(`- ${s.text} (${s.source})`);
      }
    }
    if (region.dissent.length) {
      lines.push("", "**Dissent / pushback**");
      for (const s of region.dissent) {
        lines.push(`- ${s.text} (${s.source})`);
      }
    }
    lines.push("");
  }

  return lines.join("\n");
}

function mixLine(mix: DailyBrief["regions"][number]["evidence"]): string {
  if (!mix) return "";
  return `Official ${mix.official} · dissent ${mix.dissent} · OSINT ${mix.osint} · compilers ${mix.compiler} · markets ${mix.markets}.`;
}
