import { kv } from "@vercel/kv";
import type { Digest, StoredSubscription } from "./types";

// Keys
const LATEST_KEY = "digest:latest";
const digestKey = (date: string) => `digest:${date}`;
const SUBS_SET_KEY = "subs:endpoints";
const subKey = (endpoint: string) => `sub:${endpoint}`;

/**
 * In-memory fallback so the app runs without Vercel KV configured
 * (useful for `next dev` before connecting a KV store).
 */
const memory = {
  digests: new Map<string, Digest>(),
  latest: null as Digest | null,
  subs: new Map<string, StoredSubscription>(),
};

function kvAvailable(): boolean {
  return Boolean(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN);
}

// ─── Digests ─────────────────────────────────────────────────────────────

export async function saveDigest(digest: Digest): Promise<void> {
  if (kvAvailable()) {
    await Promise.all([
      kv.set(digestKey(digest.date), digest),
      kv.set(LATEST_KEY, digest),
    ]);
  } else {
    memory.digests.set(digest.date, digest);
    memory.latest = digest;
  }
}

export async function getLatestDigest(): Promise<Digest | null> {
  if (kvAvailable()) {
    return (await kv.get<Digest>(LATEST_KEY)) ?? null;
  }
  return memory.latest;
}

export async function getDigestByDate(date: string): Promise<Digest | null> {
  if (kvAvailable()) {
    return (await kv.get<Digest>(digestKey(date))) ?? null;
  }
  return memory.digests.get(date) ?? null;
}

// ─── Push subscriptions ──────────────────────────────────────────────────

export async function saveSubscription(sub: StoredSubscription): Promise<void> {
  if (kvAvailable()) {
    await Promise.all([
      kv.set(subKey(sub.endpoint), sub),
      kv.sadd(SUBS_SET_KEY, sub.endpoint),
    ]);
  } else {
    memory.subs.set(sub.endpoint, sub);
  }
}

export async function deleteSubscription(endpoint: string): Promise<void> {
  if (kvAvailable()) {
    await Promise.all([
      kv.del(subKey(endpoint)),
      kv.srem(SUBS_SET_KEY, endpoint),
    ]);
  } else {
    memory.subs.delete(endpoint);
  }
}

export async function listSubscriptions(): Promise<StoredSubscription[]> {
  if (kvAvailable()) {
    const endpoints = (await kv.smembers(SUBS_SET_KEY)) ?? [];
    if (endpoints.length === 0) return [];
    const subs = await Promise.all(
      endpoints.map((e) => kv.get<StoredSubscription>(subKey(e)))
    );
    return subs.filter((s): s is StoredSubscription => s !== null);
  }
  return Array.from(memory.subs.values());
}

export async function updateSubscriptionLastSent(
  endpoint: string,
  date: string
): Promise<void> {
  if (kvAvailable()) {
    const sub = await kv.get<StoredSubscription>(subKey(endpoint));
    if (sub) {
      sub.lastSentDate = date;
      await kv.set(subKey(endpoint), sub);
    }
  } else {
    const sub = memory.subs.get(endpoint);
    if (sub) sub.lastSentDate = date;
  }
}
