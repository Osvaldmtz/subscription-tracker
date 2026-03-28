"use client";

import { useState, useEffect, useCallback } from "react";

interface Subscription {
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

function daysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null;
  const diff = new Date(dateStr).getTime() - new Date().getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

function formatCurrency(amount: number | null, currency: string): string {
  if (amount === null) return "\u2014";
  try {
    return new Intl.NumberFormat("es-MX", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `$${amount.toFixed(2)} ${currency}`;
  }
}

function monthlyEquivalent(sub: Subscription): number {
  if (sub.amount === null) return 0;
  if (sub.frequency === "annual") return sub.amount / 12;
  return sub.amount;
}

export default function Home() {
  const [subs, setSubs] = useState<Subscription[]>([]);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanInfo, setScanInfo] = useState<string | null>(null);
  const [showHidden, setShowHidden] = useState(false);

  const loadSubs = useCallback(async () => {
    try {
      const res = await fetch("/api/subscriptions");
      const data = await res.json();
      setSubs(data.subscriptions || []);
    } catch {
      /* no data yet */
    }
  }, []);

  useEffect(() => { loadSubs(); }, [loadSubs]);

  const scan = async () => {
    setScanning(true);
    setError(null);
    try {
      const res = await fetch("/api/scan", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSubs(data.subscriptions);
      setScanInfo(`${data.scannedEmails} emails escaneados - ${new Date().toLocaleTimeString()}`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setScanning(false);
    }
  };

  const toggleFrequency = async (sub: Subscription) => {
    const order: Array<"monthly" | "annual" | "unknown"> = ["monthly", "annual", "unknown"];
    const next = order[(order.indexOf(sub.frequency) + 1) % 3];
    await fetch("/api/subscriptions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: sub.id, frequency: next }),
    });
    loadSubs();
  };

  const toggleHidden = async (sub: Subscription) => {
    await fetch("/api/subscriptions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: sub.id, hidden: !sub.hidden }),
    });
    loadSubs();
  };

  const visible = subs.filter((s) => showHidden || !s.hidden);
  const active = subs.filter((s) => !s.hidden && s.amount !== null);
  const totalMonthly = active.reduce((sum, s) => sum + monthlyEquivalent(s), 0);
  const totalAnnual = totalMonthly * 12;

  const upcoming = visible
    .filter((s) => {
      const d = daysUntil(s.nextRenewal);
      return d !== null && d >= 0 && d <= 7;
    })
    .sort((a, b) => daysUntil(a.nextRenewal)! - daysUntil(b.nextRenewal)!);

  return (
    <main className="min-h-screen bg-gray-950 text-gray-100 p-4 sm:p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-8 gap-4">
        <div>
          <h1 className="text-2xl font-bold">Subscription Tracker</h1>
          <p className="text-sm text-gray-500">Escanea tus emails para detectar suscripciones</p>
        </div>
        <div className="flex gap-3 items-center">
          {scanInfo && <span className="text-xs text-gray-500">{scanInfo}</span>}
          <button
            onClick={scan}
            disabled={scanning}
            className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-900 disabled:cursor-wait px-5 py-2 rounded-lg text-sm font-medium transition-colors"
          >
            {scanning ? "Escaneando..." : "Escanear Gmail"}
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-900/40 border border-red-800 text-red-200 px-4 py-3 rounded-lg mb-6">
          <p className="font-medium">Error: {error}</p>
          <p className="text-sm mt-1 text-red-300">
            Verifica tus credenciales en .env.local.{" "}
            <a href="/api/auth/url" target="_blank" className="underline hover:text-white">
              Obtener refresh token
            </a>
          </p>
        </div>
      )}

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-5">
          <p className="text-gray-400 text-sm mb-1">Gasto Mensual Estimado</p>
          <p className="text-3xl font-bold text-emerald-400">{formatCurrency(totalMonthly, "USD")}</p>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-5">
          <p className="text-gray-400 text-sm mb-1">Gasto Anual Estimado</p>
          <p className="text-3xl font-bold text-emerald-400">{formatCurrency(totalAnnual, "USD")}</p>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-5">
          <p className="text-gray-400 text-sm mb-1">Suscripciones Activas</p>
          <p className="text-3xl font-bold">{active.length}</p>
          <p className="text-xs text-gray-500 mt-1">{subs.filter(s => s.hidden).length} ocultas</p>
        </div>
      </div>

      {/* Upcoming Renewals */}
      {upcoming.length > 0 && (
        <div className="bg-red-950/40 border border-red-900 rounded-lg p-4 mb-6">
          <h3 className="text-red-400 font-semibold mb-2">Renovaciones en los proximos 7 dias</h3>
          {upcoming.map((s) => (
            <div key={s.id} className="flex justify-between text-sm py-1">
              <span className="text-red-300 font-medium">{s.service}</span>
              <span className="text-red-400">
                {s.nextRenewal} — {daysUntil(s.nextRenewal) === 0 ? "HOY" : `en ${daysUntil(s.nextRenewal)} dias`}
                {s.amount !== null && ` — ${formatCurrency(s.amount, s.currency)}`}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Table */}
      <div className="flex justify-between items-center mb-3">
        <h2 className="text-lg font-semibold">Suscripciones Detectadas</h2>
        <label className="text-sm text-gray-400 flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={showHidden}
            onChange={(e) => setShowHidden(e.target.checked)}
            className="rounded border-gray-600"
          />
          Mostrar ocultas ({subs.filter(s => s.hidden).length})
        </label>
      </div>

      {visible.length === 0 ? (
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-10 text-center text-gray-500">
          <p className="text-lg">No hay suscripciones detectadas</p>
          <p className="text-sm mt-2">Haz clic en &quot;Escanear Gmail&quot; para buscar en tus emails.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-800 text-gray-400 text-left">
                <th className="pb-3 pr-3">Servicio</th>
                <th className="pb-3 pr-3">Monto</th>
                <th className="pb-3 pr-3">Frec.</th>
                <th className="pb-3 pr-3">Ultimo cobro</th>
                <th className="pb-3 pr-3">Prox. renovacion</th>
                <th className="pb-3 pr-3">Cuenta</th>
                <th className="pb-3 w-10"></th>
              </tr>
            </thead>
            <tbody>
              {visible
                .sort((a, b) => {
                  // Urgent first, then by next renewal, then by service name
                  const da = daysUntil(a.nextRenewal);
                  const db = daysUntil(b.nextRenewal);
                  if (da !== null && db !== null) return da - db;
                  if (da !== null) return -1;
                  if (db !== null) return 1;
                  return a.service.localeCompare(b.service);
                })
                .map((sub) => {
                  const days = daysUntil(sub.nextRenewal);
                  const isUrgent = days !== null && days >= 0 && days <= 7;
                  return (
                    <tr
                      key={sub.id}
                      className={`border-b border-gray-800/50 hover:bg-gray-900/50 transition-colors ${
                        sub.hidden ? "opacity-30" : ""
                      } ${isUrgent ? "bg-red-950/20" : ""}`}
                    >
                      <td className="py-3 pr-3">
                        <div className="font-medium">{sub.service}</div>
                        <div className="text-xs text-gray-600 truncate max-w-[220px]" title={sub.subject}>
                          {sub.subject}
                        </div>
                      </td>
                      <td className="py-3 pr-3 font-mono">
                        {sub.amount !== null ? (
                          <>
                            {formatCurrency(sub.amount, sub.currency)}
                            <span className="text-gray-600 text-xs ml-1">{sub.currency}</span>
                          </>
                        ) : (
                          <span className="text-gray-600">&mdash;</span>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        <button
                          onClick={() => toggleFrequency(sub)}
                          className="text-xs px-2 py-1 rounded bg-gray-800 hover:bg-gray-700 transition-colors"
                          title="Click para cambiar"
                        >
                          {sub.frequency === "monthly" ? "Mensual" : sub.frequency === "annual" ? "Anual" : "?"}
                        </button>
                      </td>
                      <td className="py-3 pr-3 text-gray-400">{sub.lastSeen || "\u2014"}</td>
                      <td className="py-3 pr-3">
                        {sub.nextRenewal ? (
                          <span className={isUrgent ? "text-red-400 font-bold" : "text-gray-300"}>
                            {sub.nextRenewal}
                            {days !== null && (
                              <span className={`text-xs ml-1 ${isUrgent ? "text-red-500" : "text-gray-500"}`}>
                                ({days}d)
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="text-gray-600">&mdash;</span>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        <span className={`text-xs px-2 py-0.5 rounded ${
                          sub.account === "Cuenta 1"
                            ? "bg-blue-900/40 text-blue-400"
                            : "bg-purple-900/40 text-purple-400"
                        }`}>
                          {sub.account}
                        </span>
                      </td>
                      <td className="py-3 text-center">
                        <button
                          onClick={() => toggleHidden(sub)}
                          className="text-gray-600 hover:text-gray-300 text-xs transition-colors"
                          title={sub.hidden ? "Mostrar" : "Ocultar"}
                        >
                          {sub.hidden ? "mostrar" : "ocultar"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      )}

      <footer className="mt-12 pt-4 border-t border-gray-900 text-center text-xs text-gray-600">
        Datos guardados localmente en data/subscriptions.json &mdash; Solo uso personal en localhost
      </footer>
    </main>
  );
}
