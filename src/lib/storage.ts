import { kv } from "@vercel/kv";
import type { RawSubscription } from "./gmail";

export interface Subscription {
  id: string;
  service: string;
  amount: number | null;
  currency: string;
  lastSeen: string;
  frequency: "monthly" | "annual" | "unknown";
  nextRenewal: string | null;
  subject: string;
  from: string;
  account: string;
  hidden: boolean;
}

const KV_KEY = "subscriptions";

export async function loadSubscriptions(): Promise<Subscription[]> {
  const data = await kv.get<Subscription[]>(KV_KEY);
  return data || [];
}

export async function saveSubscriptions(subs: Subscription[]): Promise<void> {
  await kv.set(KV_KEY, subs);
}

function estimateNextRenewal(date: string, frequency: "monthly" | "annual" | "unknown"): string | null {
  if (!date || frequency === "unknown") return null;
  const d = new Date(date);
  if (isNaN(d.getTime())) return null;
  const now = new Date();

  if (frequency === "monthly") {
    while (d < now) d.setMonth(d.getMonth() + 1);
  } else {
    while (d < now) d.setFullYear(d.getFullYear() + 1);
  }
  return d.toISOString().split("T")[0];
}

function guessFrequency(amount: number | null): "monthly" | "annual" | "unknown" {
  if (amount === null) return "unknown";
  if (amount > 80) return "annual";
  return "monthly";
}

export async function mergeSubscriptions(raw: RawSubscription[]): Promise<Subscription[]> {
  const existing = await loadSubscriptions();
  const existingMap = new Map<string, Subscription>();
  for (const s of existing) existingMap.set(s.id, s);

  const serviceMap = new Map<string, RawSubscription>();
  for (const r of raw) {
    const key = `${r.service.toLowerCase()}__${r.account}`;
    const current = serviceMap.get(key);
    if (!current || (r.date && (!current.date || r.date > current.date))) {
      serviceMap.set(key, r);
    }
  }

  const merged: Subscription[] = [];

  for (const entry of Array.from(serviceMap.entries())) {
    const r = entry[1];
    const id = `${r.service.toLowerCase().replace(/\s+/g, "-")}__${r.account.toLowerCase().replace(/\s+/g, "-")}`;
    const prev = existingMap.get(id);
    const frequency = prev?.frequency || guessFrequency(r.amount);
    const nextRenewal = estimateNextRenewal(r.date, frequency);

    merged.push({
      id,
      service: r.service,
      amount: r.amount ?? prev?.amount ?? null,
      currency: r.currency || prev?.currency || "USD",
      lastSeen: r.date || prev?.lastSeen || "",
      frequency,
      nextRenewal,
      subject: r.subject,
      from: r.from,
      account: r.account,
      hidden: prev?.hidden ?? false,
    });
  }

  for (const entry of Array.from(existingMap.entries())) {
    const id = entry[0];
    const sub = entry[1];
    if (!merged.find((m) => m.id === id)) {
      merged.push(sub);
    }
  }

  await saveSubscriptions(merged);
  return merged;
}
