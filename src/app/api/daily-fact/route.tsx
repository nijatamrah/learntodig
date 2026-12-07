import { NextResponse } from "next/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { createClient as createSessionClient } from "@/utils/supabase/server";

export const revalidate = 0;

const FALLBACK_FACT =
  "Azərbaycan 1846-cı ildə dünyada ilk sənaye neft quyusunu qazmışdır.";

// Service-role açarı RLS-i keçir — yalnız server tərəfində, yalnız lazım olan yerdə istifadə olunur.
function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase server konfiqurasiyası tamamlanmayıb");
  return createAdminClient(url, key, { auth: { persistSession: false } });
}

async function generateFact(dateStr: string): Promise<string> {
  const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
  if (!ANTHROPIC_API_KEY) throw new Error("No API key");

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 300,
      messages: [
        {
          role: "user",
          content: `Tarix: ${dateStr}. Neft-qaz muhendisligi haqqinda 1 maraqli fakt yaz. Azerbaycan dilinde, 2-3 cumle, texniki amma maraqli olsun. Drilling, well log, reservoir, production, geology movzularindan birini sec. Hec bir bashliq yazma, birdasha faktle basla.`,
        },
      ],
    }),
    signal: AbortSignal.timeout(20000),
  });

  if (!res.ok) throw new Error(`Anthropic error: ${res.status}`);
  const data = await res.json();
  const text = data.content?.[0]?.text?.trim();
  if (!text) throw new Error("Empty response from AI");
  return text;
}

export async function GET() {
  const today = new Date().toISOString().split("T")[0];
  const admin = adminClient();

  // 1) Bugünkü fakt (hamı üçün eynidir, login tələb olunmur)
  const { data: existing } = await admin
    .from("daily_facts")
    .select("fact_text")
    .eq("fact_date", today)
    .not("fact_text", "eq", "")
    .limit(1)
    .maybeSingle();

  let factText: string | undefined = existing?.fact_text;

  if (!factText) {
    try {
      factText = await generateFact(today);
      await admin
        .from("daily_facts")
        .upsert(
          { fact_date: today, fact_text: factText, category: "general" },
          { onConflict: "fact_date" }
        );
    } catch (err) {
      console.error("[daily-fact] fakt yaradıla bilmədi:", err instanceof Error ? err.message : err);
      factText = FALLBACK_FACT;
    }
  }

  // 2) Streak — istifadəçi YALNIZ sessiyadan müəyyən edilir (URL-dən userId qəbul edilmir)
  let streak = 1;

  const session = await createSessionClient();
  const {
    data: { user },
  } = await session.auth.getUser();

  if (user) {
    const userId = user.id;
    const { data: userStreak } = await admin
      .from("user_streaks")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    if (!userStreak) {
      await admin.from("user_streaks").insert({
        user_id: userId,
        last_visit: today,
        streak_count: 1,
        total_visits: 1,
      });
      streak = 1;
    } else {
      const diffDays = Math.floor(
        (new Date(today).getTime() - new Date(userStreak.last_visit).getTime()) /
          (1000 * 60 * 60 * 24)
      );

      if (diffDays <= 0) {
        // Eyni gün — streak dəyişmir
        streak = userStreak.streak_count;
      } else {
        // Ardıcıl gün — artır; fasilə varsa — sıfırla
        streak = diffDays === 1 ? userStreak.streak_count + 1 : 1;
        const { error: updateError } = await admin
          .from("user_streaks")
          .update({
            last_visit: today,
            streak_count: streak,
            total_visits: userStreak.total_visits + 1,
            updated_at: new Date().toISOString(),
          })
          .eq("user_id", userId);
        if (updateError) console.error("[daily-fact] streak yenilənmədi:", updateError.message);
      }
    }
  }

  return NextResponse.json({ fact: factText, date: today, streak });
}
