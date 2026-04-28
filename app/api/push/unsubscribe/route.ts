import { NextResponse } from "next/server";
import { deleteSubscription } from "@/lib/storage";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let body: { endpoint?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }
  const endpoint = body.endpoint;
  if (!endpoint) {
    return NextResponse.json({ error: "endpoint required" }, { status: 400 });
  }
  await deleteSubscription(endpoint);
  return NextResponse.json({ ok: true });
}
