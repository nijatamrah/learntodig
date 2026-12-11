import { createClient } from "@/utils/supabase/client";

// Yüngül istifadə statistikası: yalnız giriş etmiş istifadəçi, yalnız ümumi hadisələr
// (səhifə ziyarəti, oyun başlandı/bitdi). Heç bir şəxsi məzmun göndərilmir.
// Xəta olarsa səssizcə keçilir ki, oyun və ya sayt pozulmasın.
export type TrackEvent = "visit" | "game_start" | "game_finish";

export function track(event: TrackEvent, game?: string, scenario?: string, props?: Record<string, number | string | boolean>) {
  try {
    const supabase = createClient();
    void supabase
      .rpc("log_event", { p_event: event, p_game: game ?? null, p_scenario: scenario ?? null, p_props: props ?? {} })
      .then(() => undefined, () => undefined);
  } catch {
    /* statistika vacib deyil */
  }
}
