import { NextResponse } from "next/server";
import { scanEmails } from "@/lib/gmail";
import { mergeSubscriptions } from "@/lib/storage";

export const maxDuration = 60;

export async function POST() {
  try {
    const raw = await scanEmails(200);
    const subscriptions = await mergeSubscriptions(raw);
    return NextResponse.json({ subscriptions, scannedEmails: raw.length });
  } catch (error: any) {
    console.error("Scan error:", error);
    return NextResponse.json(
      { error: error.message || "Error scanning emails" },
      { status: 500 }
    );
  }
}
