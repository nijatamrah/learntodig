import { NextResponse } from "next/server";

// Gələn sorğunun ölçüsünü məhdudlaşdırır (AI xərcini və sui-istifadəni azaltmaq üçün).
// İstifadə:
//   const body = await readJsonLimited(req, 8_000);
//   if (!body.ok) return body.response;
//   const data = body.data as { message?: unknown };

type LimitedJson =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; response: NextResponse };

export async function readJsonLimited(req: Request, maxBytes: number): Promise<LimitedJson> {
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > maxBytes) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Sorğu çox böyükdür.", reply: "Sorğu çox böyükdür." }, { status: 413 }),
    };
  }

  let text: string;
  try {
    text = await req.text();
  } catch {
    return { ok: false, response: NextResponse.json({ error: "Yanlış sorğu formatı." }, { status: 400 }) };
  }

  // Content-Length yalan ola bilər — real ölçünü də yoxlayırıq
  if (text.length > maxBytes) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Sorğu çox böyükdür.", reply: "Sorğu çox böyükdür." }, { status: 413 }),
    };
  }

  try {
    const parsed = JSON.parse(text);
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("not an object");
    }
    return { ok: true, data: parsed as Record<string, unknown> };
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: "Yanlış sorğu formatı.", reply: "Yanlış sorğu formatı." }, { status: 400 }),
    };
  }
}

// Dəyəri mətnə çevirir, kənar boşluqları atır və maksimum uzunluğa kəsir.
export function clampText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}
