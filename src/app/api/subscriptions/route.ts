import { NextResponse } from "next/server";
import { loadSubscriptions, saveSubscriptions } from "@/lib/storage";

export async function GET() {
  const subs = await loadSubscriptions();
  return NextResponse.json({ subscriptions: subs });
}

export async function PATCH(request: Request) {
  const body = await request.json();
  const { id, ...updates } = body;
  const subs = await loadSubscriptions();
  const idx = subs.findIndex((s) => s.id === id);
  if (idx === -1) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  subs[idx] = { ...subs[idx], ...updates };
  await saveSubscriptions(subs);
  return NextResponse.json({ subscription: subs[idx] });
}
