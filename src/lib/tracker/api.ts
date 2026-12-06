import { createClient } from "@/utils/supabase/client";
import type { PathInfo } from "./classify";
import type { ProgressRow } from "@/lib/modules/types";

export interface ActivityRow {
  day: string;
  path: string;
  kind: string;
  track: string | null;
  item: string | null;
  seconds: number;
  visits: number;
}

export interface LessonRow {
  track: string;
  lesson: string;
  completed_at: string;
}

export async function sendActivity(path: string, info: PathInfo, seconds: number, visit: boolean): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.rpc("track_activity", {
    p_path: path,
    p_kind: info.kind,
    p_track: info.track,
    p_item: info.item,
    p_seconds: Math.round(seconds),
    p_visit: visit,
  });
  if (error) console.error("[tracker] aktivlik xətası:", error.message);
}

export async function getCompletedLessons(track?: string): Promise<LessonRow[]> {
  const supabase = createClient();
  let q = supabase.from("lesson_progress").select("track, lesson, completed_at");
  if (track) q = q.eq("track", track);
  const { data, error } = await q;
  if (error) {
    console.error("[tracker] dərs oxuma xətası:", error.message);
    return [];
  }
  return (data ?? []) as LessonRow[];
}

export async function setLessonDone(track: string, lesson: string, done: boolean): Promise<boolean> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;
  const res = done
    ? await supabase.from("lesson_progress").upsert({ user_id: user.id, track, lesson }, { onConflict: "user_id,track,lesson" })
    : await supabase.from("lesson_progress").delete().eq("user_id", user.id).eq("track", track).eq("lesson", lesson);
  if (res.error) {
    console.error("[tracker] dərs yazma xətası:", res.error.message);
    return false;
  }
  return true;
}

export async function getTrackerData(days = 120): Promise<{
  activity: ActivityRow[];
  lessons: LessonRow[];
  modules: ProgressRow[];
}> {
  const supabase = createClient();
  const since = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
  const [a, l, m] = await Promise.all([
    supabase
      .from("activity_daily")
      .select("day, path, kind, track, item, seconds, visits")
      .gte("day", since)
      .order("day", { ascending: false })
      .limit(5000),
    supabase.from("lesson_progress").select("track, lesson, completed_at"),
    supabase.from("module_progress").select("module_id, section_id, status, score, updated_at"),
  ]);
  return {
    activity: (a.data ?? []) as ActivityRow[],
    lessons: (l.data ?? []) as LessonRow[],
    modules: (m.data ?? []) as ProgressRow[],
  };
}
