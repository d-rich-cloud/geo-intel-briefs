import type { Confidence, EvidenceMix, IntelItem } from "./types";

export function evidenceMix(items: IntelItem[]): EvidenceMix {
  const mix: EvidenceMix = {
    official: 0,
    dissent: 0,
    osint: 0,
    compiler: 0,
    markets: 0,
  };
  for (const item of items) {
    mix[bucket(item)] += 1;
  }
  return mix;
}

export function confidenceOf(
  items: IntelItem[],
  mix: EvidenceMix,
): Confidence {
  const sources = new Set(items.map((i) => i.source)).size;
  const n = items.length;
  const primary = mix.official + mix.osint + mix.dissent;
  if (n === 0) return "thin";
  if (n >= 12 && sources >= 4 && primary >= 3) return "high";
  if (n >= 6 && sources >= 3) return "medium";
  if (n >= 3 && sources >= 2) return "low";
  return "thin";
}

export function confidenceHint(level: Confidence): string {
  if (level === "high") return "Several independent sources, including official or OSINT.";
  if (level === "medium") return "Enough volume to brief; still open-source only.";
  if (level === "low") return "Limited corroboration — treat as a watch item.";
  return "Thin collection window — insufficient for a confident read.";
}

function bucket(item: IntelItem): keyof EvidenceMix {
  if (item.lane === "statement" || item.isStatement) return "official";
  if (item.lane === "dissent" || item.isDissent) return "dissent";
  if (item.lane === "osint") return "osint";
  if (item.lane === "oil" || item.lane === "markets") return "markets";
  return "compiler";
}
