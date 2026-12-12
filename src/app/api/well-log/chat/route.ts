import { type ChatMsg, completeText, aiConfigured, aiErrorMessage, AI_NOT_CONFIGURED } from "@/lib/ai-provider";
import { NextResponse } from "next/server";
import type { WellLogChatContext } from "@/lib/well-log-explain";
import { zoneLabel } from "@/lib/well-log-explain";

import { guardAI } from "@/lib/ai-guard";
import { readJsonLimited } from "@/lib/ai-input";
export const runtime = "nodejs";


type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type ChatRequest = {
  message: string;
  logContext: WellLogChatContext;
  history?: ChatMessage[];
};

function formatLogContext(ctx: WellLogChatContext): string {
  const zones = ctx.zoneIntervals
    .map(
      (z) =>
        `${zoneLabel(z.zone)}: ${z.depthFrom.toFixed(1)}–${z.depthTo.toFixed(1)} ${ctx.depthKey}`,
    )
    .join("\n");

  const snapshots =
    ctx.depthSnapshots.length > 0
      ? ctx.depthSnapshots
          .map(
            (s) =>
              `Dərinlik ${s.depth.toFixed(1)} ${ctx.depthKey} (zona: ${zoneLabel(s.zone)}): ${JSON.stringify(s.values)}`,
          )
          .join("\n")
      : "Yoxdur";

  return `QUYU: ${JSON.stringify(ctx.wellInfo)}
DƏRİNLİK SÜTUNU: ${ctx.depthKey}
DƏRİNLİK ARALIĞI: ${ctx.depthMin.toFixed(1)} – ${ctx.depthMax.toFixed(1)}
ƏYRİLƏR: ${ctx.curveNames.join(", ")}
ZONA SAYI: ${JSON.stringify(ctx.zonesCount)}
ZONA İNTERVALLARI:
${zones}
SEÇİLMİŞ DƏRİNLİK: ${ctx.selectedDepth ?? "yoxdur"}
DƏRİNLİK SNAPSHOT-LARI:
${snapshots}
${ctx.aiSummary ? `AVTOMATİK XÜLASƏ:\n${ctx.aiSummary}\n` : ""}
LOQ NÜMUNƏ CƏDVƏLİ (sıx):
${ctx.denseSampleTable}`;
}

export async function POST(request: Request) {
  const guard = await guardAI("well-log-chat");
  if (!guard.ok) return guard.response;

  if (!aiConfigured()) {
    return NextResponse.json({ error: AI_NOT_CONFIGURED }, { status: 503 });
  }

  const limited = await readJsonLimited(request, 400_000);
  if (!limited.ok) return limited.response;
  const body = limited.data as unknown as ChatRequest;

  const { message, logContext, history = [] } = body;
  if (!message?.trim() || !logContext?.denseSampleTable) {
    return NextResponse.json(
      { error: "Mesaj və loq konteksti tələb olunur" },
      { status: 400 },
    );
  }

  const systemPrompt = `Sən neft-qaz quyu loq analitikisən. Yalnız azərbaycan dilində cavab ver.
Sənə verilmiş LAS loq datasına əsasən dəqiq, sadə və peşəkar cavablar ver.
Konkret dərinlik suallarında həmin dərinlikdəki dəyərləri və zona təsnifatını izah et.
Ümumi suallarda bütün loq kontekstindən istifadə et.
Markdown istifadə etmə. 2–6 cümlə, lazım olsa bir az daha uzun.

LOQ KONTEXTİ:
${formatLogContext(logContext)}`;

  const messages: ChatMsg[] = [
    ...history.slice(-8).map((m) => ({
      role: m.role,
      content: m.content,
    })),
    { role: "user", content: message.trim() },
  ];

  try {
    const answer = await completeText({
      max_tokens: 1024,
      system: systemPrompt,
      messages,
    });

    if (!answer) {
      return NextResponse.json({ error: "Boş cavab alındı" }, { status: 502 });
    }

    return NextResponse.json({ answer });
  } catch (err) {
    console.error("Well-log chat error:", err);

    const failure = aiErrorMessage(err);
    return NextResponse.json({ error: failure.message }, { status: failure.status });
  }
}
