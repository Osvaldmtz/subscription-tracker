import { NextRequest, NextResponse } from "next/server";
import { scanEmails } from "@/lib/gmail";
import { mergeSubscriptions } from "@/lib/storage";

export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const raw = await scanEmails(200);
    const subscriptions = await mergeSubscriptions(raw);
    return NextResponse.json({
      ok: true,
      subscriptions: subscriptions.length,
      scannedEmails: raw.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error("Cron scan error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
