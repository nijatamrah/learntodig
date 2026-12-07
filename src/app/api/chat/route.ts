import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";

import { guardAI } from "@/lib/ai-guard";
import { readJsonLimited, clampText } from "@/lib/ai-input";
const client = new Anthropic();

export async function POST(req: NextRequest) {
  const guard = await guardAI("chat");
  if (!guard.ok) return guard.response;

  const body = await readJsonLimited(req, 6_000);
  if (!body.ok) return body.response;
  const topic = clampText(body.data.topic, 150);
  const question = clampText(body.data.question, 1500);
  if (!question) {
    return NextResponse.json({ error: "Sual boşdur." }, { status: 400 });
  }

  const message = await client.messages.create({
    model: "claude-sonnet-4-5",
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

  const answer = message.content[0].type === "text" ? message.content[0].text : "";
  return NextResponse.json({ answer });
}