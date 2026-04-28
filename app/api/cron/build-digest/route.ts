import { NextResponse } from "next/server";
import { fetchRecentArticles } from "@/lib/sources";
import { summarizeTop5 } from "@/lib/claude";
import { saveDigest } from "@/lib/storage";
import type { Digest } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Daily cron — runs at 05:00 UTC (configured in vercel.json).
 *
 * Pipeline:
 *   1. Pull RSS from curated feeds.
 *   2. Ask Claude to pick + summarize the top 5.
 *   3. Persist digest to KV. The home page revalidates and serves it.
 */
export async function GET(req: Request) {
  // Only Vercel Cron (or someone with the secret) can run this.
  const authHeader = req.headers.get("authorization");
  const expected = `Bearer ${process.env.CRON_SECRET}`;
  if (process.env.CRON_SECRET && authHeader !== expected) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const articles = await fetchRecentArticles();
    if (articles.length === 0) {
      return NextResponse.json({ error: "no articles fetched" }, { status: 502 });
    }

    const stories = await summarizeTop5(articles);
    if (stories.length === 0) {
      return NextResponse.json({ error: "summarization returned no stories" }, { status: 502 });
    }

    const digest: Digest = {
      date: new Date().toISOString().slice(0, 10),
      generatedAt: new Date().toISOString(),
      stories,
    };
    await saveDigest(digest);

    return NextResponse.json({
      ok: true,
      date: digest.date,
      count: digest.stories.length,
      candidatesScanned: articles.length,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[cron/build-digest] failed:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
