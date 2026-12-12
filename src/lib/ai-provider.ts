import Anthropic from "@anthropic-ai/sdk";

// Bütün AI endpoint-lər bu faylla işləyir. Provayderi Vercel env ilə dəyişirsən, kodu yox:
//   AI_PROVIDER = gemini | groq | anthropic   (boşdursa: açarı olan ilk provayder, bu sıra ilə)
//   GEMINI_API_KEY  (pulsuz: Google AI Studio)      model: gemini-3.8-flash (404/429 olsa gemini-3.5-flash-lite)
//   GROQ_API_KEY    (pulsuz: console.groq.com)      model: llama-3.3-70b-versatile
//   ANTHROPIC_API_KEY (pullu)                       model: claude-sonnet-4-5
//   AI_MODEL (istəyə bağlı) seçilmiş provayderin modelini əvəz edir.

export type ChatMsg = { role: "user" | "assistant"; content: string };
export type AIParams = { max_tokens: number; system?: string; messages: ChatMsg[] };
export type AIProvider = "gemini" | "groq" | "anthropic";

export class AIError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const OPENAI_COMPAT: Record<"gemini" | "groq", { url: string; model: string }> = {
  gemini: {
    url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    model: "gemini-3.8-flash",
  },
  groq: {
    url: "https://api.groq.com/openai/v1/chat/completions",
    model: "llama-3.3-70b-versatile",
  },
};

export function aiConfig(): { provider: AIProvider; key: string; model: string } | null {
  const keys: Record<AIProvider, string> = {
    gemini: process.env.GEMINI_API_KEY?.trim() ?? "",
    groq: process.env.GROQ_API_KEY?.trim() ?? "",
    anthropic: process.env.ANTHROPIC_API_KEY?.trim() ?? "",
  };
  const wanted = (process.env.AI_PROVIDER ?? "").trim().toLowerCase();
  const provider = (["gemini", "groq", "anthropic"] as AIProvider[]).find((p) =>
    wanted ? p === wanted : keys[p]
  );
  if (!provider || !keys[provider]) return null;
  const override = process.env.AI_MODEL?.trim() || (provider === "anthropic" ? process.env.ANTHROPIC_MODEL?.trim() : "");
  const model = override || (provider === "anthropic" ? "claude-sonnet-4-5" : OPENAI_COMPAT[provider].model);
  return { provider, key: keys[provider], model };
}

// Provayderlər söhbətin "user" ilə başlamasını və rolların növbələşməsini tələb edə bilər
function normalize(messages: ChatMsg[]): ChatMsg[] {
  const out: ChatMsg[] = [];
  for (const m of messages) {
    const content = m.content?.trim();
    if (!content) continue;
    if (!out.length && m.role !== "user") continue;
    const last = out[out.length - 1];
    if (last && last.role === m.role) last.content += "\n\n" + content;
    else out.push({ role: m.role, content });
  }
  return out;
}

export function aiConfigured(): boolean {
  return aiConfig() !== null;
}

export const AI_NOT_CONFIGURED = "AI müəllim hələ aktiv edilməyib. Bir az sonra yenidən cəhd edin.";
export const AI_BUSY = "AI müəllim hazırda çox məşğuldur. Bir neçə dəqiqə sonra yenidən cəhd edin.";

// Provayderin xətasını istifadəçi üçün anlaşılan mətnə çevirir
export function aiErrorMessage(err: unknown): { message: string; status: number } {
  const status = err && typeof err === "object" && "status" in err ? Number((err as { status: unknown }).status) : 0;
  if (status === 429 || status === 503 || status === 529) return { message: AI_BUSY, status: 429 };
  if (status === 401 || status === 403) return { message: AI_NOT_CONFIGURED, status: 503 };
  return { message: `Server xətası — yenidən cəhd edin${status ? ` (AI ${status})` : ""}`, status: 500 };
}

const GEMINI_FALLBACKS = ["gemini-3.5-flash-lite"];

function oaBody(model: string, provider: "gemini" | "groq", p: AIParams, stream: boolean, withReasoning = true) {
  const messages = [...(p.system ? [{ role: "system", content: p.system }] : []), ...p.messages];
  const g3 = provider === "gemini" && /gemini-3/.test(model);
  const g25 = provider === "gemini" && /gemini-2\.5/.test(model);
  return {
    model,
    messages,
    // Gemini-nin "düşünmə" tokenləri limitdən sayıla bilər, ona görə ehtiyat əlavə edirik
    max_tokens: p.max_tokens + (g3 ? 1500 : 0),
    stream,
    ...(withReasoning && g25 ? { reasoning_effort: "none" } : {}),
    ...(withReasoning && g3 ? { reasoning_effort: "low" } : {}),
  };
}

async function oaFetch(cfg: { provider: "gemini" | "groq"; key: string; model: string }, p: AIParams, stream: boolean) {
  const custom = !!process.env.AI_MODEL?.trim();
  const models = cfg.provider === "gemini" && !custom ? [cfg.model, ...GEMINI_FALLBACKS] : [cfg.model];
  let last: AIError | null = null;
  for (const model of models) {
    for (const withReasoning of [true, false]) {
      const res = await fetch(OPENAI_COMPAT[cfg.provider].url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.key}` },
        body: JSON.stringify(oaBody(model, cfg.provider, p, stream, withReasoning)),
        signal: AbortSignal.timeout(55_000),
      });
      if (res.ok) return res;
      const txt = await res.text().catch(() => "");
      console.error(`[ai] ${cfg.provider}/${model} ${res.status}:`, txt.slice(0, 300));
      last = new AIError(`${cfg.provider} ${res.status}`, res.status);
      if (res.status === 400 && withReasoning) continue; // reasoning_effort dəstəklənməyə bilər, onsuz yenidən cəhd
      break;
    }
    if (last && last.status !== 404 && last.status !== 429 && last.status !== 503) break; // növbəti modelə yalnız bu hallarda keç
  }
  throw last ?? new AIError("AI cavab vermədi", 500);
}

// Tam cavab (stream olmadan)
export async function completeText(p0: AIParams): Promise<string> {
  const p = { ...p0, messages: normalize(p0.messages) };
  const cfg = aiConfig();
  if (!cfg) throw new AIError("AI konfiqurasiya olunmayıb", 503);
  if (cfg.provider === "anthropic") {
    const r = await new Anthropic({ apiKey: cfg.key }).messages.create({
      model: cfg.model,
      max_tokens: p.max_tokens,
      ...(p.system ? { system: p.system } : {}),
      messages: p.messages,
    });
    return r.content
      .filter((b) => b.type === "text")
      .map((b) => (b as { text: string }).text)
      .join("\n")
      .trim();
  }
  const res = await oaFetch({ ...cfg, provider: cfg.provider }, p, false);
  const j = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return (j.choices?.[0]?.message?.content ?? "").trim();
}

// Hissə-hissə cavab (söhbət pəncərəsi üçün)
export async function* streamText(p0: AIParams): AsyncGenerator<string> {
  const p = { ...p0, messages: normalize(p0.messages) };
  const cfg = aiConfig();
  if (!cfg) throw new AIError("AI konfiqurasiya olunmayıb", 503);
  if (cfg.provider === "anthropic") {
    const s = new Anthropic({ apiKey: cfg.key }).messages.stream({
      model: cfg.model,
      max_tokens: p.max_tokens,
      ...(p.system ? { system: p.system } : {}),
      messages: p.messages,
    });
    for await (const ev of s) {
      if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") yield ev.delta.text;
    }
    return;
  }
  const res = await oaFetch({ ...cfg, provider: cfg.provider }, p, true);
  if (!res.body) return;
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") return;
      try {
        const t = (JSON.parse(data) as { choices?: { delta?: { content?: string } }[] }).choices?.[0]?.delta?.content;
        if (t) yield t;
      } catch {
        /* natamam sətir, keç */
      }
    }
  }
}
