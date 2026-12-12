import Anthropic from "@anthropic-ai/sdk";

// Bütün AI endpoint-lər bu faylla işləyir. Bir neçə provayder eyni anda qoşula bilər:
// açarı olan hər provayder zəncirə düşür; biri xəta verəndə (kvota dolub, açar pozuq, model yoxdur)
// avtomatik növbətiyə keçilir. Sıra: gemini, groq, mistral, openrouter, anthropic.
//   GEMINI_API_KEY      (pulsuz: Google AI Studio)    standart model: gemini-3.8-flash (ehtiyat: gemini-3.5-flash-lite)
//   GROQ_API_KEY        (pulsuz: console.groq.com)    standart model: llama-3.3-70b-versatile
//   MISTRAL_API_KEY     (pulsuz: console.mistral.ai)  standart model: mistral-small-latest
//   OPENROUTER_API_KEY  (pulsuz modellər: openrouter.ai) standart model: meta-llama/llama-3.3-70b-instruct:free
//   ANTHROPIC_API_KEY   (pullu)                       standart model: claude-sonnet-4-5
//   AI_PROVIDER (istəyə bağlı) bu provayderi zəncirin əvvəlinə çəkir.
//   <AD>_MODEL (məs. GEMINI_MODEL, GROQ_MODEL) həmin provayderin modelini əvəz edir.

export type ChatMsg = { role: "user" | "assistant"; content: string };
export type AIParams = { max_tokens: number; system?: string; messages: ChatMsg[] };
export type AIProvider = "gemini" | "groq" | "mistral" | "openrouter" | "anthropic";
type Cfg = { provider: AIProvider; key: string; model: string };
type CompatId = Exclude<AIProvider, "anthropic">;

export class AIError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const OPENAI_COMPAT: Record<CompatId, { url: string; model: string }> = {
  gemini: {
    url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    model: "gemini-3.8-flash",
  },
  groq: { url: "https://api.groq.com/openai/v1/chat/completions", model: "llama-3.3-70b-versatile" },
  mistral: { url: "https://api.mistral.ai/v1/chat/completions", model: "mistral-small-latest" },
  openrouter: { url: "https://openrouter.ai/api/v1/chat/completions", model: "meta-llama/llama-3.3-70b-instruct:free" },
};

const ORDER: AIProvider[] = ["gemini", "groq", "mistral", "openrouter", "anthropic"];

// Açarı olan bütün provayderlər, cəhd sırası ilə
export function aiChain(): Cfg[] {
  const wanted = (process.env.AI_PROVIDER ?? "").trim().toLowerCase();
  const order = [...ORDER].sort((x, y) => (x === wanted ? -1 : y === wanted ? 1 : 0));
  const chain: Cfg[] = [];
  for (const provider of order) {
    const env = provider.toUpperCase();
    const key = process.env[`${env}_API_KEY`]?.trim();
    if (!key) continue;
    const model =
      process.env[`${env}_MODEL`]?.trim() ||
      (provider === "anthropic" ? "claude-sonnet-4-5" : OPENAI_COMPAT[provider].model);
    chain.push({ provider, key, model });
  }
  return chain;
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
  return aiChain().length > 0;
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

function oaBody(model: string, provider: CompatId, p: AIParams, stream: boolean, withReasoning = true) {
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

async function oaFetch(cfg: { provider: CompatId; key: string; model: string }, p: AIParams, stream: boolean) {
  const custom = !!process.env.GEMINI_MODEL?.trim();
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

async function completeOne(cfg: Cfg, p: AIParams): Promise<string> {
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
  const text = (j.choices?.[0]?.message?.content ?? "").trim();
  if (!text) throw new AIError(`${cfg.provider} boş cavab`, 502);
  return text;
}

async function* streamOne(cfg: Cfg, p: AIParams): AsyncGenerator<string> {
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

function errStatus(e: unknown): number {
  return e && typeof e === "object" && "status" in e ? Number((e as { status: unknown }).status) || 0 : 0;
}

// Tam cavab: zəncirdəki provayderləri növbə ilə yoxlayır
export async function completeText(p0: AIParams): Promise<string> {
  const p = { ...p0, messages: normalize(p0.messages) };
  const chain = aiChain();
  if (!chain.length) throw new AIError("AI konfiqurasiya olunmayıb", 503);
  let last: unknown;
  for (const cfg of chain) {
    try {
      return await completeOne(cfg, p);
    } catch (e) {
      console.error(`[ai] ${cfg.provider} alınmadı (${errStatus(e) || "şəbəkə"}), növbətiyə keçilir`);
      if (errStatus(last) !== 429) last = e;
    }
  }
  throw last;
}

// Hissə-hissə cavab: ilk mətn parçası gəlməmiş xəta olsa növbəti provayderə keçir
export async function* streamText(p0: AIParams): AsyncGenerator<string> {
  const p = { ...p0, messages: normalize(p0.messages) };
  const chain = aiChain();
  if (!chain.length) throw new AIError("AI konfiqurasiya olunmayıb", 503);
  let last: unknown;
  for (const cfg of chain) {
    let started = false;
    try {
      for await (const t of streamOne(cfg, p)) {
        started = true;
        yield t;
      }
      if (started) return;
      last = new AIError(`${cfg.provider} boş cavab`, 502);
    } catch (e) {
      if (started) throw e;
      console.error(`[ai] ${cfg.provider} alınmadı (${errStatus(e) || "şəbəkə"}), növbətiyə keçilir`);
      if (errStatus(last) !== 429) last = e;
    }
  }
  throw last;
}
