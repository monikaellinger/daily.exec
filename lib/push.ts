import webpush from "web-push";
import type { Digest, StoredSubscription } from "./types";

let configured = false;
function ensureConfigured() {
  if (configured) return;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT ?? "mailto:admin@daily.exec";
  if (!publicKey || !privateKey) {
    throw new Error(
      "VAPID keys missing. Run `npm run generate-vapid` and set NEXT_PUBLIC_VAPID_PUBLIC_KEY + VAPID_PRIVATE_KEY."
    );
  }
  webpush.setVapidDetails(subject, publicKey, privateKey);
  configured = true;
}

export type PushPayload = {
  title: string;
  body: string;
  url?: string;
  date: string;
};

export function buildPayload(digest: Digest): PushPayload {
  const top = digest.stories[0];
  return {
    title: `daily.exec — ${digest.stories.length} stories ready`,
    body: top ? `1. ${top.title}` : "Your morning tech briefing is ready.",
    url: "/",
    date: digest.date,
  };
}

/**
 * Send a single notification. Returns true if delivered, false if the
 * subscription is invalid (and should be cleaned up by the caller).
 */
export async function sendNotification(
  sub: StoredSubscription,
  payload: PushPayload
): Promise<{ ok: boolean; statusCode?: number; expired: boolean }> {
  ensureConfigured();
  try {
    await webpush.sendNotification(
      {
        endpoint: sub.endpoint,
        keys: sub.keys,
      },
      JSON.stringify(payload),
      { TTL: 60 * 60 * 6 } // 6h
    );
    return { ok: true, expired: false };
  } catch (err: any) {
    // 404/410 = subscription is dead.
    const statusCode = err?.statusCode;
    const expired = statusCode === 404 || statusCode === 410;
    return { ok: false, statusCode, expired };
  }
}

/**
 * Returns the current hour (0-23) for a given IANA timezone.
 * Used to decide whether to fire a notification for a given subscriber.
 */
export function currentHourInTz(tz: string): number {
  try {
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hour: "numeric",
      hour12: false,
    });
    const parts = fmt.formatToParts(new Date());
    const hourPart = parts.find((p) => p.type === "hour");
    return hourPart ? parseInt(hourPart.value, 10) % 24 : new Date().getUTCHours();
  } catch {
    return new Date().getUTCHours();
  }
}

export function todayInTz(tz: string): string {
  try {
    const fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    return fmt.format(new Date()); // YYYY-MM-DD
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}
