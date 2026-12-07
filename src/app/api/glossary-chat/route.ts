import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";

import { guardAI } from "@/lib/ai-guard";
import { readJsonLimited, clampText } from "@/lib/ai-input";
const client = new Anthropic();

export async function POST(req: NextRequest) {
  const guard = await guardAI("glossary");
  if (!guard.ok) return guard.response;

  try {
    const body = await readJsonLimited(req, 30_000);
    if (!body.ok) return body.response;
    const rawMessages = Array.isArray(body.data.messages) ? body.data.messages : [];
    const messages: { role: "user" | "assistant"; content: string }[] = rawMessages
      .filter((m): m is { role: string; content: unknown } => !!m && typeof m === "object")
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({ role: m.role as "user" | "assistant", content: clampText(m.content, 1500) }))
      .filter((m) => m.content.length > 0)
      .slice(-10);
    if (messages.length === 0 || messages[messages.length - 1].role !== "user") {
      return NextResponse.json({ content: "Sual boşdur." }, { status: 400 });
    }

    const response = await client.messages.create({
      model: "claude-sonnet-4-5",
      max_tokens: 600,
      system: `Sən LearntoDig platformasının neft-qaz mühəndisliyi AI köməkçisisən.
Yalnız Azərbaycan dilində cavab ver.
Texniki terminləri aydın, sadə dildə izah et.
Cavablar qısa və məzmunlu olsun (3–6 cümlə).
Lazım olduqda düsturları sadə şəkildə göstər.
Əgər sual neft-qaz mühəndisliyi ilə əlaqəlidirsə — tam cavab ver.
Əgər sual mövzu xaricidir — nəzakətlə bildir ki, yalnız neft-qaz mövzularında kömək edə bilərsən.`,
      messages,
    });

    const content = response.content[0]?.type === "text" ? response.content[0].text : "";
    return NextResponse.json({ content });
  } catch (error) {
    console.error("Glossary chat error:", error);
    return NextResponse.json({ content: "Xəta baş verdi." }, { status: 500 });
  }
}