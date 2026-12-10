import { createClient } from "@/utils/supabase/client";

export interface ScoreRow {
  full_name: string | null;
  score: number;
  completed_at: string | null;
}

export type SubmitResult =
  | { ok: true; improved: boolean; best: number }
  | { ok: false; reason: "auth" | "error" };

/** Oyun üzrə ən yaxşı nəticələr. */
export async function fetchTop(moduleName: string, limit = 10): Promise<ScoreRow[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("game_scores")
    .select("full_name, score, completed_at")
    .eq("module_name", moduleName)
    .order("score", { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  return data as ScoreRow[];
}

/** İstifadəçinin hər oyun üzrə ən yaxşı balı: { module_name: score } */
export async function fetchMyBests(): Promise<Record<string, number>> {
  const supabase = createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return {};
  const { data, error } = await supabase
    .from("game_scores")
    .select("module_name, score")
    .eq("user_id", auth.user.id);
  if (error || !data) return {};
  const out: Record<string, number> = {};
  for (const r of data as { module_name: string; score: number }[]) out[r.module_name] = r.score;
  return out;
}

/** Yalnız əvvəlkindən yaxşıdırsa yazır. Hər oyun üçün ayrı sətir. */
export async function submitBest(moduleName: string, score: number, path = ""): Promise<SubmitResult> {
  const supabase = createClient();
  try {
    const { data: auth } = await supabase.auth.getUser();
    const user = auth.user;
    if (!user) return { ok: false, reason: "auth" };

    const { data: prev } = await supabase
      .from("game_scores")
      .select("score")
      .eq("user_id", user.id)
      .eq("module_name", moduleName)
      .maybeSingle();
    if (prev && typeof prev.score === "number" && prev.score >= score) {
      return { ok: true, improved: false, best: prev.score };
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle();

    const { error } = await supabase.from("game_scores").upsert(
      {
        user_id: user.id,
        module_name: moduleName,
        score,
        full_name: profile?.full_name ?? "Anonymous",
        scenario_path: path,
        completed_at: new Date().toISOString(),
      },
      { onConflict: "user_id,module_name" },
    );
    if (error) return { ok: false, reason: "error" };
    return { ok: true, improved: true, best: score };
  } catch {
    return { ok: false, reason: "error" };
  }
}
