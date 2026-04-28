import StoryCard from "@/components/StoryCard";
import ThemeToggle from "@/components/ThemeToggle";
import NotifyButton from "@/components/NotifyButton";
import { getLatestDigest } from "@/lib/storage";
import type { Digest } from "@/lib/types";

// Refresh server-rendered HTML at most every 10 minutes.
export const revalidate = 600;

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d
    .toLocaleDateString("en-US", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "2-digit",
    })
    .toLowerCase();
}

export default async function HomePage() {
  const digest: Digest | null = await getLatestDigest();

  return (
    <main className="container">
      <header className="site-header">
        <div className="site-title">
          daily<span className="blink">.</span>exec
        </div>
        <div className="header-actions">
          <ThemeToggle />
        </div>
      </header>

      <div className="subtitle">
        {digest ? formatDate(digest.date) : "loading"}
        <span className="sep">·</span>
        top 5 in tech
        <span className="sep">·</span>
        summarized by claude
      </div>

      <hr className="rule rule-thick" />

      {digest && digest.stories.length > 0 ? (
        digest.stories.map((story, i) => (
          <div key={story.id}>
            <StoryCard story={story} index={i} />
            {i < digest.stories.length - 1 && <hr className="rule" />}
          </div>
        ))
      ) : (
        <div className="state">
          waiting for today's digest<span className="cursor" />
          <div style={{ marginTop: 12, fontSize: 12 }}>
            the cron job runs at 05:00 UTC. check back shortly.
          </div>
        </div>
      )}

      <NotifyButton />

      <footer className="footer">
        <span>daily.exec — ai · startups · big tech</span>
        <span>
          <a href="https://github.com" target="_blank" rel="noopener noreferrer">
            source
          </a>
        </span>
      </footer>
    </main>
  );
}
