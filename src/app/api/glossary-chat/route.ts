import { NextRequest, NextResponse } from "next/server";
import { completeText, aiConfigured, aiErrorMessage, AI_NOT_CONFIGURED } from "@/lib/ai-provider";

import { guardAI } from "@/lib/ai-guard";
import { readJsonLimited, clampText } from "@/lib/ai-input";

export async function POST(req: NextRequest) {
  const guard = await guardAI("glossary");
  if (!guard.ok) return guard.response;

  if (!aiConfigured()) return NextResponse.json({ content: AI_NOT_CONFIGURED }, { status: 503 });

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

    const content = await completeText({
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

    return NextResponse.json({ content });
  } catch (error) {
    console.error("Glossary chat error:", error);
    const failure = aiErrorMessage(error);
    return NextResponse.json({ content: failure.message }, { status: failure.status });
  }
}