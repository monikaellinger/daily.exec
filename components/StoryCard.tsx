import type { Story } from "@/lib/types";

function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diff = Date.now() - then;
  const h = Math.round(diff / 36e5);
  if (h < 1) return "just now";
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return `${d}d ago`;
}

function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export default function StoryCard({ story, index }: { story: Story; index: number }) {
  const num = String(index + 1).padStart(2, "0");
  return (
    <article className="story">
      <div className="story-meta">
        <span className="story-num">{num}</span>
        <span>·</span>
        <span className="story-tag">{story.category}</span>
      </div>
      <h2 className="story-title">{story.title}</h2>
      <p className="story-body">{story.summary}</p>
      <div className="story-source">
        <a href={story.url} target="_blank" rel="noopener noreferrer">
          → {hostname(story.url)}
        </a>
        <span>{timeAgo(story.publishedAt)}</span>
      </div>
    </article>
  );
}
