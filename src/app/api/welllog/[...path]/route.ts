import { NextResponse } from "next/server";
import { guardAI, requireUser } from "@/lib/ai-guard";

// Well Log FastAPI (Render) üçün təhlükəsiz proxy.
// Brauzer birbaşa Render-ə getmir: əvvəl login yoxlanır, limit tətbiq olunur,
// sonra gizli açarla (X-API-Secret) backend-ə ötürülür.
//
// Vercel env:  WELLLOG_API_URL, WELLLOG_API_SECRET
// Render env:  WELLLOG_API_SECRET (eyni dəyər)

export const runtime = "nodejs";
export const maxDuration = 60;

const ROUTES: Record<string, { maxBytes: number; ai: boolean }> = {
  summary: { maxBytes: 400_000, ai: true },
  upload: { maxBytes: 4_000_000, ai: false }, // Vercel funksiya limiti ~4.5 MB
};

export async function POST(request: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const key = path.join("/");
  const rule = ROUTES[key];
  if (!rule) {
    return NextResponse.json({ detail: "Tapılmadı" }, { status: 404 });
  }

  const guard = rule.ai ? await guardAI(`welllog-${key}`, 40) : await requireUser();
  if (!guard.ok) {
    const msg = await guard.response.clone().json().catch(() => ({}) as Record<string, unknown>);
    return NextResponse.json({ detail: msg.error ?? "Giriş tələb olunur" }, { status: guard.response.status });
  }

  const apiUrl = process.env.WELLLOG_API_URL;
  const secret = process.env.WELLLOG_API_SECRET;
  if (!apiUrl || !secret) {
    console.error("[welllog-proxy] WELLLOG_API_URL və ya WELLLOG_API_SECRET təyin olunmayıb");
    return NextResponse.json({ detail: "Server konfiqurasiyası tamamlanmayıb." }, { status: 500 });
  }

  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > rule.maxBytes) {
    return NextResponse.json({ detail: "Fayl/sorğu çox böyükdür." }, { status: 413 });
  }
  const body = await request.arrayBuffer();
  if (body.byteLength > rule.maxBytes) {
    return NextResponse.json({ detail: "Fayl/sorğu çox böyükdür." }, { status: 413 });
  }

  try {
    const upstream = await fetch(`${apiUrl.replace(/\/$/, "")}/${key}`, {
      method: "POST",
      headers: {
        "Content-Type": request.headers.get("content-type") ?? "application/octet-stream",
        "X-API-Secret": secret,
      },
      body,
      signal: AbortSignal.timeout(55_000),
    });

    const text = await upstream.text();
    return new NextResponse(text, {
      status: upstream.status,
      headers: { "Content-Type": upstream.headers.get("content-type") ?? "application/json" },
    });
  } catch (err) {
    console.error("[welllog-proxy] backend xətası:", err instanceof Error ? err.message : err);
    return NextResponse.json({ detail: "Well Log servisi hazırda əlçatan deyil." }, { status: 502 });
  }
}

// GET /api/welllog/health — Render (free tier) yatandırsa oyatmaq üçün.
// WellLogModule açılanda avtomatik çağırılır; giriş tələb etmir və heç bir məlumat qaytarmır.
export async function GET(_request: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  if (path.join("/") !== "health") {
    return NextResponse.json({ detail: "Tapılmadı" }, { status: 404 });
  }

  const apiUrl = process.env.WELLLOG_API_URL;
  if (!apiUrl) return NextResponse.json({ status: "unconfigured" });

  try {
    const upstream = await fetch(`${apiUrl.replace(/\/$/, "")}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(55_000),
    });
    return NextResponse.json({ status: upstream.ok ? "ok" : "down" });
  } catch {
    return NextResponse.json({ status: "waking" });
  }
}
