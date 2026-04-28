import Anthropic from "@anthropic-ai/sdk";
import type { Category, RawArticle, Story } from "./types";

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

const MODEL = "claude-sonnet-4-6";

// JSON-only schema we ask Claude to follow.
type ClaudePick = {
  index: number;            // index into the input array
  category: Category;
  summary: string;          // ~150 words
  ranking_reason: string;   // why this story made the cut (debug)
};

type ClaudeResponse = {
  picks: ClaudePick[];
};

const SYSTEM_PROMPT = `You are the editor of daily.exec, a daily tech briefing read by founders, engineers, and operators.

Your job: pick the FIVE most important and newsworthy tech stories from a candidate list and write a sharp ~150-word mini-article for each.

Selection criteria — in order of importance:
1. Genuine impact on the AI/tech industry (model releases, major product launches, large funding rounds, policy changes, M&A).
2. Diversity across categories (AI, startups & funding, big tech & products) — don't pick five AI stories if other categories have strong news.
3. Recency and signal-over-noise — skip rumors, opinion pieces, and SEO listicles.
4. Avoid duplicates — if two articles cover the same event, pick the better-sourced one.

For each pick, write a ~150-word summary that:
- Leads with the most important fact.
- Explains who is affected and why it matters.
- Notes what to watch next.
- Is written in a clean, declarative voice. No hype words ("revolutionary", "game-changer"). No emojis. No marketing fluff.

Return ONLY valid JSON matching this exact shape — no preamble, no markdown:
{
  "picks": [
    { "index": <number>, "category": "ai"|"startups"|"big-tech", "summary": "<~150 words>", "ranking_reason": "<short>" }
  ]
}

The "picks" array MUST have exactly 5 items, ranked from most to least important.`;

function buildUserMessage(articles: RawArticle[]): string {
  const rows = articles
    .map((a, i) =>
      [
        `[${i}] (${a.category}) ${a.title}`,
        `    source: ${a.source} · ${a.publishedAt}`,
        `    url: ${a.url}`,
        `    description: ${a.description || "(none)"}`,
      ].join("\n")
    )
    .join("\n\n");
  return `Today's candidate articles:\n\n${rows}\n\nPick the 5 most important and write summaries.`;
}

function extractJson(text: string): ClaudeResponse {
  // Claude is asked for raw JSON. Strip code fences just in case.
  let cleaned = text.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  }
  const parsed = JSON.parse(cleaned);
  if (!parsed?.picks || !Array.isArray(parsed.picks)) {
    throw new Error("Claude response missing 'picks' array");
  }
  return parsed as ClaudeResponse;
}

/**
 * Calls Claude to pick the top 5 stories from a candidate pool and write
 * ~150-word summaries. Returns finalized Story records.
 */
export async function summarizeTop5(articles: RawArticle[]): Promise<Story[]> {
  if (articles.length === 0) return [];

  // Cap input so we don't blow the context window — top 30 most recent.
  const candidates = articles.slice(0, 30);

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 4000,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: buildUserMessage(candidates) }],
  });

  const text = response.content
    .map((b) => (b.type === "text" ? b.text : ""))
    .join("");

  const parsed = extractJson(text);

  const stories: Story[] = parsed.picks
    .slice(0, 5)
    .map((pick, rank) => {
      const article = candidates[pick.index];
      if (!article) return null;
      return {
        id: `${new Date().toISOString().slice(0, 10)}-${rank}`,
        title: article.title,
        summary: pick.summary.trim(),
        url: article.url,
        source: article.source,
        category: pick.category,
        publishedAt: article.publishedAt,
      } satisfies Story;
    })
    .filter((s): s is Story => s !== null);

  return stories;
}
