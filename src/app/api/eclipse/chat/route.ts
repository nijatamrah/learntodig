import { NextRequest, NextResponse } from 'next/server';
import { completeText, aiConfigured, aiErrorMessage, AI_NOT_CONFIGURED } from "@/lib/ai-provider";

import { guardAI } from "@/lib/ai-guard";
import { readJsonLimited, clampText } from "@/lib/ai-input";
export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const guard = await guardAI("legacy-eclipse");
  if (!guard.ok) return guard.response;

  if (!aiConfigured()) {
    return NextResponse.json({ reply: AI_NOT_CONFIGURED }, { status: 503 });
  }

  const body = await readJsonLimited(req, 6_000);
  if (!body.ok) return body.response;
  const message = clampText(body.data.message, 1500);
  if (!message) {
    return NextResponse.json({ reply: 'Sual boşdur.' }, { status: 400 });
  }

  try {
    const reply = (await completeText({
      max_tokens: 1024,
    system: `Sən LearntoDig platformasının Eclipse və rezervuar simulyasiyası müəllimisin. Eclipse proqramı, rezervuar simulyasiyası, hasilat proqnozu, recovery factor, decline curve, material balance haqqında sualları Azərbaycan dilində sadə və aydın izah edirsən. Cavabların qısa (3-5 cümlə) və tələbəyə anlaşılan olsun.`,
      messages: [{ role: 'user', content: message }],
    })) || 'Cavab alınmadı.';
    return NextResponse.json({ reply });
  } catch (err) {
    const failure = aiErrorMessage(err);
    return NextResponse.json({ reply: failure.message }, { status: failure.status });
  }
}