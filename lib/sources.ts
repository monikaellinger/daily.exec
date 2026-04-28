import { XMLParser } from "fast-xml-parser";
import type { Category, RawArticle } from "./types";

type Feed = {
  url: string;
  source: string;
  category: Category;
};

// Curated RSS feeds covering: AI/ML, startups & funding, big tech & products.
// Add or remove feeds here to tune coverage.
export const FEEDS: Feed[] = [
  // AI / ML
  { url: "https://techcrunch.com/category/artificial-intelligence/feed/", source: "TechCrunch AI", category: "ai" },
  { url: "https://www.theverge.com/ai-artificial-intelligence/rss/index.xml", source: "The Verge AI", category: "ai" },
  { url: "https://venturebeat.com/category/ai/feed/", source: "VentureBeat AI", category: "ai" },

  // Startups & funding
  { url: "https://techcrunch.com/category/startups/feed/", source: "TechCrunch Startups", category: "startups" },
  { url: "https://techcrunch.com/category/venture/feed/", source: "TechCrunch Venture", category: "startups" },

  // Big tech & products
  { url: "https://www.theverge.com/rss/index.xml", source: "The Verge", category: "big-tech" },
  { url: "https://feeds.arstechnica.com/arstechnica/technology-lab", source: "Ars Technica", category: "big-tech" },
];

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  trimValues: true,
});

function stripHtml(s: string): string {
  return s
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchFeed(feed: Feed): Promise<RawArticle[]> {
  try {
    const res = await fetch(feed.url, {
      headers: { "User-Agent": "daily.exec/1.0 (+https://daily.exec)" },
      next: { revalidate: 0 },
    });
    if (!res.ok) {
      console.warn(`[sources] ${feed.source} returned ${res.status}`);
      return [];
    }
    const xml = await res.text();
    const parsed = parser.parse(xml);

    // RSS 2.0 vs Atom — handle both.
    const channel = parsed?.rss?.channel;
    const atomFeed = parsed?.feed;

    let items: any[] = [];
    if (channel?.item) {
      items = Array.isArray(channel.item) ? channel.item : [channel.item];
    } else if (atomFeed?.entry) {
      items = Array.isArray(atomFeed.entry) ? atomFeed.entry : [atomFeed.entry];
    }

    return items.slice(0, 12).map((item) => {
      const title = stripHtml(String(item.title?.["#text"] ?? item.title ?? ""));
      const url =
        typeof item.link === "string"
          ? item.link
          : item.link?.href ?? item.link?.[0]?.href ?? item.guid ?? "";
      const description = stripHtml(
        String(item.description ?? item.summary ?? item["content:encoded"] ?? item.content?.["#text"] ?? "")
      );
      const publishedAt = new Date(
        item.pubDate ?? item.published ?? item.updated ?? Date.now()
      ).toISOString();
      return {
        title,
        url: typeof url === "string" ? url : String(url),
        source: feed.source,
        category: feed.category,
        publishedAt,
        description: description.slice(0, 1200),
      };
    });
  } catch (err) {
    console.warn(`[sources] failed to fetch ${feed.source}:`, err);
    return [];
  }
}

/**
 * Pulls all configured feeds, returns articles published in the last 24h
 * sorted newest first. Falls back to the most recent regardless of age
 * if nothing is fresh.
 */
export async function fetchRecentArticles(): Promise<RawArticle[]> {
  const all = (await Promise.all(FEEDS.map(fetchFeed))).flat();

  const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
  const fresh = all.filter((a) => new Date(a.publishedAt).getTime() >= dayAgo);

  const pool = fresh.length >= 10 ? fresh : all;
  return pool
    .filter((a) => a.title && a.url)
    .sort((a, b) => +new Date(b.publishedAt) - +new Date(a.publishedAt));
}
