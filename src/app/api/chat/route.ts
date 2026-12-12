import { NextRequest, NextResponse } from "next/server";
import { completeText, aiConfigured, aiErrorMessage, AI_NOT_CONFIGURED } from "@/lib/ai-provider";

import { guardAI } from "@/lib/ai-guard";
import { readJsonLimited, clampText } from "@/lib/ai-input";

export async function POST(req: NextRequest) {
  const guard = await guardAI("chat");
  if (!guard.ok) return guard.response;

  if (!aiConfigured()) return NextResponse.json({ error: AI_NOT_CONFIGURED }, { status: 503 });

  const body = await readJsonLimited(req, 6_000);
  if (!body.ok) return body.response;
  const topic = clampText(body.data.topic, 150);
  const question = clampText(body.data.question, 1500);
  if (!question) {
    return NextResponse.json({ error: "Sual boşdur." }, { status: 400 });
  }

  try {
    const answer = await completeText({
      max_tokens: 1024,
      messages: [
        {
          role: "user",
          content: `Sən neft-qaz mühəndisliyi üzrə ekspert müəllimsən. Mövzu: "${topic}". 
Tələbənin sualı: "${question}"
Azərbaycan dilində, sadə və aydın izahat ver. Maksimum 3-4 cümlə.`,
        },
      ],
    });
    return NextResponse.json({ answer });
  } catch (err) {
    const failure = aiErrorMessage(err);
    return NextResponse.json({ error: failure.message }, { status: failure.status });
  }
}