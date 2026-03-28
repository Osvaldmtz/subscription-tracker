import { google, gmail_v1 } from "googleapis";

export interface RawSubscription {
  service: string;
  amount: number | null;
  currency: string;
  date: string;
  subject: string;
  from: string;
  account: string;
}

// Strict keywords: only real charges, receipts, invoices
const GMAIL_QUERY_TERMS = [
  '"your receipt"',
  '"payment confirmation"',
  '"invoice #"',
  '"you were charged"',
  '"billing confirmation"',
  '"payment received"',
  '"receipt for your payment"',
  '"transaction confirmation"',
  '"order confirmation"',
  '"successfully charged"',
  '"auto-renewal"',
  '"recurring payment"',
  '"se realizó un cobro"',
  '"comprobante de pago"',
  '"confirmación de pago"',
  '"cargo realizado"',
  '"tu recibo"',
  '"factura #"',
  '"pago procesado"',
  '"renovación automática"',
  '"cobro exitoso"',
];

// Patterns that confirm an email is a real charge (must match at least one)
const CHARGE_CONFIRMATION_PATTERNS = [
  /your receipt/i,
  /payment confirmation/i,
  /invoice\s*#/i,
  /you were charged/i,
  /billing confirmation/i,
  /payment received/i,
  /receipt for your payment/i,
  /transaction confirmation/i,
  /successfully charged/i,
  /has been charged/i,
  /was charged to/i,
  /auto[- ]?renewal/i,
  /recurring payment/i,
  /your \w+ plan/i,
  /subscription renew/i,
  /renewal confirmation/i,
  /payment of \$/i,
  /charged? \$/i,
  /we(?:'ve| have) charged/i,
  /thank you for your (?:payment|purchase)/i,
  /order\s*(?:#|number|confirmation)/i,
  /se realiz[óo] (?:un |el )?cobro/i,
  /comprobante de pago/i,
  /confirmaci[óo]n de (?:pago|cobro)/i,
  /cargo (?:realizado|procesado|exitoso)/i,
  /tu recibo/i,
  /factura\s*#/i,
  /pago procesado/i,
  /renovaci[óo]n autom[áa]tica/i,
  /cobro exitoso/i,
  /pago (?:recibido|confirmado)/i,
];

// If ANY of these appear, discard the email as promotional/noise
const EXCLUSION_PATTERNS = [
  /starting at \$/i,
  /up to \d+%\s*off/i,
  /\d+%\s*(?:off|descuento|de descuento)/i,
  /free trial/i,
  /prueba gratis/i,
  /periodo de prueba/i,
  /unsubscribe from this/i,
  /manage email preferences/i,
  /webinar/i,
  /new (?:feature|project|update) launched/i,
  /join us for/i,
  /limited[- ]time offer/i,
  /oferta por tiempo limitado/i,
  /don'?t miss (?:out|this)/i,
  /no te pierdas/i,
  /exclusive (?:offer|deal|discount)/i,
  /oferta exclusiva/i,
  /subscribe now/i,
  /suscr[íi]bete ahora/i,
  /upgrade (?:now|today|your plan)/i,
  /save \d+%/i,
  /ahorra \d+%/i,
  /get \d+ months? free/i,
  /newsletter/i,
  /weekly (?:digest|update|summary|recap)/i,
  /daily (?:digest|update|summary|recap)/i,
  /resumen (?:semanal|diario)/i,
  /what'?s new/i,
  /tips (?:and|&) tricks/i,
  /we(?:'re| are) excited to announce/i,
  /invitation to/i,
  /you(?:'re| are) invited/i,
  /referral/i,
  /refer a friend/i,
  /earn \$?\d+/i,
  /gift card/i,
  /tarjeta de regalo/i,
  /black friday/i,
  /cyber monday/i,
  /flash sale/i,
  /price drop/i,
  /bajó de precio/i,
];

// Amount patterns tied to charge context (line must indicate a real charge)
const AMOUNT_PATTERNS = [
  /(?:total|amount|charged?|payment|monto|cargo|cobro|pago)[:\s]*\$\s?([\d,]+\.?\d{0,2})\s?(USD|MXN|COP|ARS|EUR)?/i,
  /(?:total|amount|charged?|payment|monto|cargo|cobro|pago)[:\s]*€\s?([\d,]+\.?\d{0,2})/i,
  /(?:total|amount|charged?|payment|monto|cargo|cobro|pago)[:\s]*([\d,]+\.?\d{0,2})\s?(USD|MXN|EUR|COP|ARS)/i,
  /(?:total|amount|charged?|payment|monto|cargo|cobro|pago)[:\s]*USD\s?([\d,]+\.?\d{0,2})/i,
  /(?:total|amount|charged?|payment|monto|cargo|cobro|pago)[:\s]*MXN\s?([\d,]+\.?\d{0,2})/i,
  /\$\s?([\d,]+\.?\d{0,2})\s?(?:USD|MXN|COP|ARS|EUR)\s*(?:was|has been|will be)?\s*charged/i,
  /charged?\s+\$\s?([\d,]+\.?\d{0,2})/i,
  /you were charged \$\s?([\d,]+\.?\d{0,2})/i,
  /payment of \$\s?([\d,]+\.?\d{0,2})/i,
  // Fallback: plain $ amount, but only if the email already passed charge confirmation
  /\$\s?([\d,]+\.?\d{0,2})\s?(USD|MXN|COP|ARS|EUR)?/i,
  /€\s?([\d,]+\.?\d{0,2})/i,
  /([\d,]+\.?\d{0,2})\s?(USD|MXN|EUR|COP|ARS)/i,
];

const SERVICE_MAP: Record<string, string> = {
  netflix: "Netflix", spotify: "Spotify", apple: "Apple",
  google: "Google", amazon: "Amazon", "amazon prime": "Amazon Prime",
  disney: "Disney+", hbo: "HBO Max", youtube: "YouTube Premium",
  dropbox: "Dropbox", adobe: "Adobe", microsoft: "Microsoft 365",
  notion: "Notion", slack: "Slack", github: "GitHub",
  openai: "OpenAI", chatgpt: "ChatGPT Plus", claude: "Claude Pro",
  anthropic: "Anthropic", vercel: "Vercel", figma: "Figma",
  canva: "Canva", icloud: "iCloud", uber: "Uber One",
  rappi: "Rappi Prime", didi: "DiDi", mercadolibre: "Mercado Libre",
  playstation: "PlayStation Plus", xbox: "Xbox Game Pass",
  nintendo: "Nintendo Online", steam: "Steam", twitch: "Twitch",
  linkedin: "LinkedIn Premium", duolingo: "Duolingo Plus",
  headspace: "Headspace", calm: "Calm", grammarly: "Grammarly",
  midjourney: "Midjourney", linear: "Linear",
  stripe: "Stripe", digitalocean: "DigitalOcean", aws: "AWS",
  heroku: "Heroku", cloudflare: "Cloudflare",
};

function getGmailClients(): { client: gmail_v1.Gmail; label: string }[] {
  const tokens = [
    { env: "GMAIL_REFRESH_TOKEN_1", label: "Cuenta 1" },
    { env: "GMAIL_REFRESH_TOKEN_2", label: "Cuenta 2" },
  ];

  const clients: { client: gmail_v1.Gmail; label: string }[] = [];

  for (const t of tokens) {
    const token = process.env[t.env];
    if (!token || token.startsWith("refresh-token-")) continue;

    const auth = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      (process.env.NEXT_PUBLIC_URL || "http://localhost:3000") + "/api/auth/callback"
    );
    auth.setCredentials({ refresh_token: token });
    clients.push({
      client: google.gmail({ version: "v1", auth }),
      label: t.label,
    });
  }

  return clients;
}

function identifyService(from: string, subject: string): string {
  const combined = `${from} ${subject}`.toLowerCase();
  for (const [key, name] of Object.entries(SERVICE_MAP)) {
    if (combined.includes(key)) return name;
  }
  const domainMatch = from.match(/@([a-z0-9-]+)\./i);
  if (domainMatch) {
    const domain = domainMatch[1];
    if (!["gmail", "googlemail", "email", "mail", "e"].includes(domain)) {
      return domain.charAt(0).toUpperCase() + domain.slice(1);
    }
  }
  return "Desconocido";
}

function extractAmount(text: string): { amount: number | null; currency: string } {
  for (const pattern of AMOUNT_PATTERNS) {
    const match = text.match(pattern);
    if (match) {
      const rawAmount = match[1].replace(/,/g, "");
      const amount = parseFloat(rawAmount);
      if (amount > 0 && amount < 100000) {
        let currency = "USD";
        const fullMatch = match[0];
        if (/MXN/i.test(fullMatch) || /MXN/i.test(match[2] || "")) currency = "MXN";
        else if (/EUR/i.test(fullMatch) || /€/.test(fullMatch)) currency = "EUR";
        else if (/COP/i.test(fullMatch)) currency = "COP";
        else if (/ARS/i.test(fullMatch)) currency = "ARS";
        else if (match[2]) currency = match[2].toUpperCase();
        return { amount, currency };
      }
    }
  }
  return { amount: null, currency: "USD" };
}

function decodeBase64Url(data: string): string {
  const base64 = data.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(base64, "base64").toString("utf-8");
}

function getEmailBody(payload: any): string {
  if (payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }
  if (payload.parts) {
    for (const part of payload.parts) {
      if (part.mimeType === "text/plain" && part.body?.data) {
        return decodeBase64Url(part.body.data);
      }
    }
    for (const part of payload.parts) {
      if (part.mimeType === "text/html" && part.body?.data) {
        return decodeBase64Url(part.body.data).replace(/<[^>]*>/g, " ");
      }
      if (part.parts) {
        const nested = getEmailBody(part);
        if (nested) return nested;
      }
    }
  }
  return "";
}

function isRealCharge(text: string): boolean {
  return CHARGE_CONFIRMATION_PATTERNS.some((p) => p.test(text));
}

function isPromotional(text: string): boolean {
  return EXCLUSION_PATTERNS.some((p) => p.test(text));
}

async function scanAccount(
  gmail: gmail_v1.Gmail,
  accountLabel: string,
  maxResults: number
): Promise<RawSubscription[]> {
  const query = GMAIL_QUERY_TERMS.join(" OR ");

  const res = await gmail.users.messages.list({
    userId: "me",
    q: query,
    maxResults,
  });

  const messages = res.data.messages || [];
  const subscriptions: RawSubscription[] = [];

  const batchSize = 10;
  for (let i = 0; i < messages.length; i += batchSize) {
    const batch = messages.slice(i, i + batchSize);
    const details = await Promise.all(
      batch.map((msg) =>
        gmail.users.messages
          .get({ userId: "me", id: msg.id!, format: "full" })
          .catch(() => null)
      )
    );

    for (const detail of details) {
      if (!detail) continue;
      try {
        const headers = detail.data.payload?.headers || [];
        const subject = headers.find((h) => h.name?.toLowerCase() === "subject")?.value || "";
        const from = headers.find((h) => h.name?.toLowerCase() === "from")?.value || "";
        const dateStr = headers.find((h) => h.name?.toLowerCase() === "date")?.value || "";

        const body = getEmailBody(detail.data.payload);
        const searchText = `${subject} ${body}`;

        // Step 1: Must contain a real charge confirmation phrase
        if (!isRealCharge(searchText)) continue;

        // Step 2: Reject if it matches promotional/noise patterns
        if (isPromotional(searchText)) continue;

        const { amount, currency } = extractAmount(searchText);
        const service = identifyService(from, subject);

        // Step 3: Skip if service is unknown AND no amount found
        if (service === "Desconocido" && amount === null) continue;

        subscriptions.push({
          service,
          amount,
          currency,
          date: dateStr ? new Date(dateStr).toISOString().split("T")[0] : "",
          subject: subject.slice(0, 120),
          from,
          account: accountLabel,
        });
      } catch {
        // Skip unparseable emails
      }
    }
  }

  return subscriptions;
}

export async function scanEmails(maxResults = 200): Promise<RawSubscription[]> {
  const clients = getGmailClients();
  if (clients.length === 0) {
    throw new Error(
      "No hay refresh tokens configurados. Agrega GMAIL_REFRESH_TOKEN_1 y/o GMAIL_REFRESH_TOKEN_2 en .env.local"
    );
  }

  const results = await Promise.all(
    clients.map(({ client, label }) => scanAccount(client, label, maxResults))
  );

  return results.flat();
}
