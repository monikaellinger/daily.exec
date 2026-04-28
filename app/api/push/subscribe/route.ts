import { NextResponse } from "next/server";
import { saveSubscription } from "@/lib/storage";
import type { StoredSubscription } from "@/lib/types";

export const runtime = "nodejs";

type Body = {
  subscription: {
    endpoint: string;
    keys: { p256dh: string; auth: string };
  };
  hour: number;
  timezone: string;
};

export async function POST(req: Request) {
  let body: Body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const { subscription, hour, timezone } = body;
  if (!subscription?.endpoint || !subscription.keys?.p256dh || !subscription.keys?.auth) {
    return NextResponse.json({ error: "invalid subscription" }, { status: 400 });
  }
  if (typeof hour !== "number" || hour < 0 || hour > 23) {
    return NextResponse.json({ error: "hour must be 0-23" }, { status: 400 });
  }
  if (typeof timezone !== "string" || timezone.length === 0) {
    return NextResponse.json({ error: "timezone required" }, { status: 400 });
  }

  const stored: StoredSubscription = {
    endpoint: subscription.endpoint,
    keys: subscription.keys,
    hour,
    timezone,
    createdAt: new Date().toISOString(),
  };
  await saveSubscription(stored);

  return NextResponse.json({ ok: true });
}
