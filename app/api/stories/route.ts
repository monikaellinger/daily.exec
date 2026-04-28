import { NextResponse } from "next/server";
import { getLatestDigest, getDigestByDate } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const date = url.searchParams.get("date");
  const digest = date ? await getDigestByDate(date) : await getLatestDigest();
  if (!digest) {
    return NextResponse.json({ error: "no digest available" }, { status: 404 });
  }
  return NextResponse.json(digest, {
    headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" },
  });
}
