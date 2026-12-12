import { completeText, aiConfigured, aiErrorMessage, AI_NOT_CONFIGURED } from "@/lib/ai-provider";
import { NextResponse } from "next/server";
import type { WellLogExplainPayload } from "@/lib/well-log-explain";
import { zoneLabel } from "@/lib/well-log-explain";

import { guardAI } from "@/lib/ai-guard";
import { readJsonLimited } from "@/lib/ai-input";
export const runtime = "nodejs";


function formatZoneIntervals(payload: WellLogExplainPayload): string {
  return payload.zoneIntervals
    .map(
      (z) =>
        `${zoneLabel(z.zone)}: ${z.depthFrom.toFixed(1)}–${z.depthTo.toFixed(1)} ${payload.depthKey} (${z.sampleCount} nöqtə)`,
    )
    .join("\n");
}

export async function POST(request: Request) {
  const guard = await guardAI("well-log-explain");
  if (!guard.ok) return guard.response;

  if (!aiConfigured()) {
    return NextResponse.json({ error: AI_NOT_CONFIGURED }, { status: 503 });
  }

  const limited = await readJsonLimited(request, 400_000);
  if (!limited.ok) return limited.response;
  const payload = limited.data as unknown as WellLogExplainPayload;

  if (!payload.sampleTable || !payload.depthKey) {
    return NextResponse.json(
      { error: "Loq analizi məlumatları tələb olunur" },
      { status: 400 },
    );
  }

  const selectedDepthNote =
    payload.selectedDepth != null
      ? `\nİstifadəçinin seçdiyi dərinlik: ${payload.selectedDepth} ${payload.depthKey}`
      : "";

  const existingSummaryNote = payload.aiSummary
    ? `\nƏvvəlki avtomatik xülasə (istinad üçün):\n${payload.aiSummary}`
    : "";

  const prompt = `Sən neft-qaz geofiziki loq analiticisən və tələbəyə sadə azərbaycan dilində izah edirsən.

Aşağıdakı LAS quyu loq analizi verilmişdir. İzah et:
- Loq datası ümumilikdə nə göstərir?
- Hansı dərinlik intervalları neft, qaz, su və ya şist kimi qiymətləndirilir və NİYƏ (GR, resistivlik və digər əyri məntiqi ilə)?
- Ən perspektivli (neft/qaz) zonalar hansılardır?
- Su zonaları harada görünür və nə deməkdir?

QUYU:
${JSON.stringify(payload.wellInfo, null, 2)}

DƏRİNLİK ARALIĞI: ${payload.depthMin.toFixed(1)} – ${payload.depthMax.toFixed(1)} ${payload.depthKey}

ƏYRİLƏR: ${payload.curveNames.join(", ")}

ZONA SAYI (nöqtə üzrə):
${JSON.stringify(payload.zonesCount, null, 2)}

ZONA İNTERVALLARI:
${formatZoneIntervals(payload)}
${selectedDepthNote}
${existingSummaryNote}

LOQ NÜMUNƏ CƏDVƏLİ (seçmə):
${payload.sampleTable}

Qaydalar:
- 4–6 qısa abzas, sadə terminologiya
- Konkret dərinlik aralıqlarından istifadə et
- Yalnız azərbaycan dilində cavab ver
- Markdown istifadə etmə, sadə mətn`;

  try {
    const explanation = await completeText({
      max_tokens: 1200,
      messages: [{ role: "user", content: prompt }],
    });

    if (!explanation) {
      return NextResponse.json({ error: "Boş cavab alındı" }, { status: 502 });
    }

    return NextResponse.json({ explanation });
  } catch (err) {
    console.error("Well-log explain error:", err);

    const failure = aiErrorMessage(err);
    return NextResponse.json({ error: failure.message }, { status: failure.status });
  }
}
