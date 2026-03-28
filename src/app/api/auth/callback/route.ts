import { NextRequest, NextResponse } from "next/server";
import { google } from "googleapis";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");

  if (!code) {
    return NextResponse.json({ error: "No code provided" }, { status: 400 });
  }

  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    (process.env.NEXT_PUBLIC_URL || "http://localhost:3000") + "/api/auth/callback"
  );

  try {
    const { tokens } = await oauth2Client.getToken(code);

    const html = `<!DOCTYPE html>
<html><body style="font-family:system-ui;max-width:600px;margin:40px auto;padding:20px;background:#0a0a0a;color:#e5e5e5">
  <h2>Token obtenido</h2>
  <p>Copia este <strong>refresh_token</strong> y pegalo en <code>.env.local</code> como
  <code>GMAIL_REFRESH_TOKEN_1</code> o <code>GMAIL_REFRESH_TOKEN_2</code>:</p>
  <pre style="background:#1a1a2e;padding:16px;border-radius:8px;word-break:break-all;color:#22c55e">${
    tokens.refresh_token || "No refresh token — asegurate de haber configurado prompt=consent y access_type=offline"
  }</pre>
  <p style="color:#888">Luego reinicia el servidor con <code>npm run dev</code>.</p>
  <p>Repite el proceso con otra cuenta de Gmail para obtener el segundo token.</p>
</body></html>`;

    return new NextResponse(html, { headers: { "Content-Type": "text/html" } });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
