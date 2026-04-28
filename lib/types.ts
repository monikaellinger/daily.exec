export type Category = "ai" | "startups" | "big-tech";

export type Story = {
  id: string;
  title: string;
  summary: string;        // ~150-word mini-article from Claude
  url: string;
  source: string;
  category: Category;
  publishedAt: string;    // ISO 8601
};

export type Digest = {
  date: string;           // YYYY-MM-DD
  generatedAt: string;    // ISO 8601
  stories: Story[];
};

export type StoredSubscription = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  hour: number;           // 0-23, user's local hour to receive notifications
  timezone: string;       // IANA timezone
  createdAt: string;
  lastSentDate?: string;  // YYYY-MM-DD — last digest date we delivered to this sub
};

// What the RSS layer hands to the summarizer.
export type RawArticle = {
  title: string;
  url: string;
  source: string;
  category: Category;
  publishedAt: string;
  description: string;    // raw RSS description / content
};
