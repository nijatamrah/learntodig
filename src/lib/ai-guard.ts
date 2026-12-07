import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";

// Bütün AI endpoint-lərin girişində çağırılır:
//  1) login tələb edir (anonim istifadəçi Anthropic xərcini artıra bilməz)
//  2) saatlıq və gündəlik limit tətbiq edir (ai_usage cədvəli)
// Cədvəl hələ yaradılmayıbsa limit buraxılır (fail-open), amma xəta log-a yazılır.
// Login tələbi isə həmişə qalır.

type GuardResult = { ok: true; user: User } | { ok: false; response: NextResponse };

const DEFAULT_PER_DAY = 150;

export async function requireUser(): Promise<GuardResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const msg = "Bu funksiyadan istifadə üçün daxil olun.";
    return { ok: false, response: NextResponse.json({ error: msg, reply: msg }, { status: 401 }) };
  }
  return { ok: true, user };
}

export async function guardAI(scope: string, perHour = 40, perDay = DEFAULT_PER_DAY): Promise<GuardResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const msg = "AI müəllimdən istifadə üçün daxil olun.";
    return { ok: false, response: NextResponse.json({ error: msg, reply: msg }, { status: 401 }) };
  }

  try {
    const now = Date.now();
    const sinceHour = new Date(now - 60 * 60 * 1000).toISOString();
    const sinceDay = new Date(now - 24 * 60 * 60 * 1000).toISOString();

    const [hourRes, dayRes] = await Promise.all([
      supabase
        .from("ai_usage")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .gte("created_at", sinceHour),
      supabase
        .from("ai_usage")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .gte("created_at", sinceDay),
    ]);

    if (hourRes.error || dayRes.error) {
      // Cədvəl yoxdur / RLS səhvdir — istifadəçini bloklamırıq, amma görünən olsun
      console.error("[ai-guard] ai_usage oxuna bilmədi:", hourRes.error?.message ?? dayRes.error?.message);
    } else {
      if ((hourRes.count ?? 0) >= perHour) {
        const msg = `Saatlıq AI limiti (${perHour} sorğu) dolub. Bir az sonra yenidən cəhd edin.`;
        return { ok: false, response: NextResponse.json({ error: msg, reply: msg }, { status: 429 }) };
      }
      if ((dayRes.count ?? 0) >= perDay) {
        const msg = `Gündəlik AI limiti (${perDay} sorğu) dolub. Sabah yenidən cəhd edin.`;
        return { ok: false, response: NextResponse.json({ error: msg, reply: msg }, { status: 429 }) };
      }
      const { error: insertError } = await supabase.from("ai_usage").insert({ user_id: user.id, scope });
      if (insertError) console.error("[ai-guard] ai_usage yazıla bilmədi:", insertError.message);
    }
  } catch (err) {
    // limit mexanizmi işləməsə də istifadəçini bloklamırıq
    console.error("[ai-guard] limit yoxlaması xətası:", err);
  }

  return { ok: true, user };
}
