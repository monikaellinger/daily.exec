import { NextResponse } from "next/server";
import {
  deleteSubscription,
  getLatestDigest,
  listSubscriptions,
  updateSubscriptionLastSent,
} from "@/lib/storage";
import {
  buildPayload,
  currentHourInTz,
  sendNotification,
  todayInTz,
} from "@/lib/push";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Hourly cron — runs at the top of every UTC hour (configured in vercel.json).
 *
 * For each subscriber, fires their daily push if:
 *   - it's currently their preferred local hour, AND
 *   - they haven't already received today's digest.
 *
 * This lets us honor per-user timezones and notification times with a
 * single global hourly job — no per-user scheduling state needed.
 */
export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  const expected = `Bearer ${process.env.CRON_SECRET}`;
  if (process.env.CRON_SECRET && authHeader !== expected) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const digest = await getLatestDigest();
  if (!digest) {
    return NextResponse.json({ ok: true, sent: 0, reason: "no digest yet" });
  }

  const payload = buildPayload(digest);
  const subs = await listSubscriptions();

  let sent = 0;
  let skipped = 0;
  let expired = 0;

  await Promise.all(
    subs.map(async (sub) => {
      const localHour = currentHourInTz(sub.timezone);
      const localToday = todayInTz(sub.timezone);

      const isTime = localHour === sub.hour;
      const alreadySent = sub.lastSentDate === localToday;

      if (!isTime || alreadySent) {
        skipped++;
        return;
      }

      const result = await sendNotification(sub, payload);
      if (result.ok) {
        sent++;
        await updateSubscriptionLastSent(sub.endpoint, localToday);
      } else if (result.expired) {
        expired++;
        await deleteSubscription(sub.endpoint);
      }
    })
  );

  return NextResponse.json({
    ok: true,
    digestDate: digest.date,
    subscribers: subs.length,
    sent,
    skipped,
    expired,
  });
}
