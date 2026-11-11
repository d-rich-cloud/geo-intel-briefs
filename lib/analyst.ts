import type { DailyBrief } from "./types";

interface AnalystJson {
  worldLine?: string;
  oilLine?: string;
  regions?: { region?: string; assessment?: string }[];
  aoi?: { id?: string; assessment?: string }[];
}

const SYSTEM = `You are an unclassified open-source intelligence analyst writing a daily regional brief.
Rules:
- Use only the supplied collection. Do not invent events, numbers, quotes, or actors.
- If reporting conflicts, say so. If volume is thin, say the picture is incomplete.
- Voice: calm, direct, desk-officer. No hype, no policy advice, no classified framing.
- worldLine: 2-3 sentences on the global picture.
- oilLine: 1-2 sentences. Use the quoted prices and percent moves exactly; interpret risk only from the oil/energy items.
- Each region and AOI assessment: 2-4 sentences. Weigh official statements against dissent/pushback when both appear.
- If volume is thin or low-confidence, say so in the first sentence. Do not upgrade confidence beyond the sources.
- Return JSON only with keys: worldLine, oilLine, regions (array of {region, assessment}), aoi (array of {id, assessment}).`;

export function analystConfig(): {
  provider: "openai" | "anthropic" | null;
  model: string;
  key: string;
  baseUrl: string;
} | null {
  const openai = process.env.OPENAI_API_KEY?.trim();
  const anthropic = process.env.ANTHROPIC_API_KEY?.trim();
  const groq = process.env.GROQ_API_KEY?.trim();
  if (openai) {
    return {
      provider: "openai",
      model: process.env.ANALYST_MODEL?.trim() || "gpt-4o-mini",
      key: openai,
      baseUrl: (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(
        /\/$/,
        "",
      ),
    };
  }
  if (groq) {
    return {
      provider: "openai",
      model: process.env.ANALYST_MODEL?.trim() || "llama-3.3-70b-versatile",
      key: groq,
      baseUrl: "https://api.groq.com/openai/v1",
    };
  }
  if (anthropic) {
    return {
      provider: "anthropic",
      model: process.env.ANALYST_MODEL?.trim() || "claude-haiku-4-5",
      key: anthropic,
      baseUrl: "https://api.anthropic.com",
    };
  }
  return null;
}

export async function analyzeBrief(brief: DailyBrief): Promise<DailyBrief> {
  const cfg = analystConfig();
  if (!cfg) {
    return {
      ...brief,
      analyst: {
        used: false,
        model: null,
        note: "Extractive mode. Add OPENAI_API_KEY, GROQ_API_KEY, or ANTHROPIC_API_KEY to .env.local for the LLM analyst.",
      },
    };
  }

  try {
    const raw =
      cfg.provider === "anthropic"
        ? await callAnthropic(cfg, packet(brief))
        : await callOpenAI(cfg, packet(brief));
    const parsed = parseJson(raw);
    return merge(brief, parsed, cfg.model);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Analyst call failed";
    return {
      ...brief,
      analyst: {
        used: false,
        model: cfg.model,
        note: `Analyst unavailable (${clip(message, 160)}). Showing extractive draft.`,
      },
    };
  }
}

function packet(brief: DailyBrief) {
  return {
    date: brief.dateKey,
    quotes: brief.quotes,
    extractiveOilLine: brief.oilLine,
    extractiveWorldLine: brief.worldLine,
    aoi: brief.aoi.map((a) => ({
      id: a.id,
      name: a.name,
      itemCount: a.itemCount,
      bullets: a.bullets.slice(0, 5),
    })),
    regions: brief.regions.map((r) => ({
      region: r.region,
      label: r.label,
      itemCount: r.itemCount,
      sources: r.sources,
      bullets: r.bullets.slice(0, 6),
      statements: r.statements.map((s) => `${s.text} (${s.source})`),
      dissent: r.dissent.map((s) => `${s.text} (${s.source})`),
    })),
  };
}

async function callOpenAI(
  cfg: { model: string; key: string; baseUrl: string },
  payload: unknown,
): Promise<string> {
  const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${cfg.key}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: cfg.model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM },
        {
          role: "user",
          content: JSON.stringify(payload),
        },
      ],
    }),
    signal: AbortSignal.timeout(45000),
  });
  if (!res.ok) {
    throw new Error(`provider ${res.status}: ${clip(await res.text(), 180)}`);
  }
  const json = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = json.choices?.[0]?.message?.content;
  if (!content) throw new Error("Empty analyst response");
  return content;
}

async function callAnthropic(
  cfg: { model: string; key: string; baseUrl: string },
  payload: unknown,
): Promise<string> {
  const res = await fetch(`${cfg.baseUrl}/v1/messages`, {
    method: "POST",
    headers: {
      "x-api-key": cfg.key,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: cfg.model,
      max_tokens: 2500,
      temperature: 0.2,
      system: SYSTEM,
      messages: [{ role: "user", content: JSON.stringify(payload) }],
    }),
    signal: AbortSignal.timeout(45000),
  });
  if (!res.ok) {
    throw new Error(`provider ${res.status}: ${clip(await res.text(), 180)}`);
  }
  const json = (await res.json()) as {
    content?: { type: string; text?: string }[];
  };
  const text = json.content?.find((b) => b.type === "text")?.text;
  if (!text) throw new Error("Empty analyst response");
  return text;
}

function parseJson(raw: string): AnalystJson {
  const trimmed = raw.trim().replace(/^```json\s*/i, "").replace(/```$/i, "");
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start < 0 || end < 0) throw new Error("Analyst did not return JSON");
  return JSON.parse(trimmed.slice(start, end + 1)) as AnalystJson;
}

function merge(
  brief: DailyBrief,
  parsed: AnalystJson,
  model: string,
): DailyBrief {
  const regionMap = new Map(
    (parsed.regions ?? [])
      .filter((r) => r.region && r.assessment)
      .map((r) => [r.region, r.assessment!.trim()]),
  );
  const aoiMap = new Map(
    (parsed.aoi ?? [])
      .filter((a) => a.id && a.assessment)
      .map((a) => [a.id, a.assessment!.trim()]),
  );

  return {
    ...brief,
    worldLine: clean(parsed.worldLine) || brief.worldLine,
    oilLine: clean(parsed.oilLine) || brief.oilLine,
    regions: brief.regions.map((r) => ({
      ...r,
      assessment: regionMap.get(r.region) || r.assessment,
    })),
    aoi: brief.aoi.map((a) => ({
      ...a,
      assessment: aoiMap.get(a.id) || a.assessment,
    })),
    analyst: {
      used: true,
      model,
      note: `LLM analyst · ${model}`,
    },
  };
}

function clean(value?: string): string {
  return value?.replace(/\s+/g, " ").trim() ?? "";
}

function clip(text: string, n: number): string {
  return text.length <= n ? text : `${text.slice(0, n - 1)}…`;
}
