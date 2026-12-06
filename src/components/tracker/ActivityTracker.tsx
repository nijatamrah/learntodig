"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { classifyPath, type PathInfo } from "@/lib/tracker/classify";
import { getCompletedLessons, sendActivity, setLessonDone } from "@/lib/tracker/api";

const IDLE_MS = 60_000; // 60 saniyə heç nə toxunulmasa, vaxt sayılmır
const FLUSH_AT = 30; // hər 30 aktiv saniyədən bir serverə yaz

/**
 * layout.tsx-də bir dəfə qoyulur. İstifadəçi giriş edibsə:
 *  - baxdığı öyrənmə səhifələrində aktiv vaxtı sayır (tab görünür + son 60 san-də hərəkət)
 *  - dərs səhifələrində "Dərsi tamamla" düyməsini göstərir
 */
export default function ActivityTracker() {
  const pathname = usePathname();
  const [loggedIn, setLoggedIn] = useState(false);
  const [lessonDone, setLessonDoneState] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  const pending = useRef<{ path: string; info: PathInfo | null; seconds: number }>({ path: "", info: null, seconds: 0 });
  const lastActive = useRef<number>(Date.now());

  const info = classifyPath(pathname);

  const flush = useCallback(() => {
    const p = pending.current;
    if (p.info && p.seconds > 0) {
      const s = p.seconds;
      p.seconds = 0;
      void sendActivity(p.path, p.info, s, false);
    }
  }, []);

  // Giriş vəziyyəti
  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => setLoggedIn(!!data.user));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => setLoggedIn(!!session?.user));
    return () => sub.subscription.unsubscribe();
  }, []);

  // İstifadəçi aktivliyi
  useEffect(() => {
    const mark = () => {
      lastActive.current = Date.now();
    };
    const events = ["mousemove", "keydown", "scroll", "touchstart", "click"] as const;
    events.forEach((e) => window.addEventListener(e, mark, { passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, mark));
  }, []);

  // Səhifə dəyişəndə: əvvəlkini yaz, yenisinə giriş say
  useEffect(() => {
    flush();
    const next = classifyPath(pathname);
    pending.current = { path: pathname, info: next, seconds: 0 };
    if (loggedIn && next) void sendActivity(pathname, next, 0, true);
  }, [pathname, loggedIn, flush]);

  // Saniyə sayğacı
  useEffect(() => {
    if (!loggedIn) return;
    const timer = setInterval(() => {
      const p = pending.current;
      if (!p.info) return;
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastActive.current > IDLE_MS) return;
      p.seconds += 1;
      if (p.seconds >= FLUSH_AT) flush();
    }, 1000);
    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [loggedIn, flush]);

  // Dərs səhifəsində tamamlama vəziyyəti
  const track = info?.kind === "lesson" ? info.track : null;
  const lesson = info?.kind === "lesson" ? info.item : null;
  useEffect(() => {
    setLessonDoneState(null);
    if (!loggedIn || !track || !lesson) return;
    let alive = true;
    getCompletedLessons(track).then((rows) => {
      if (alive) setLessonDoneState(rows.some((r) => r.lesson === lesson));
    });
    return () => {
      alive = false;
    };
  }, [loggedIn, track, lesson]);

  async function toggle() {
    if (!track || !lesson || lessonDone === null || busy) return;
    setBusy(true);
    const target = !lessonDone;
    const ok = await setLessonDone(track, lesson, target);
    if (ok) setLessonDoneState(target);
    setBusy(false);
  }

  if (!loggedIn || !track || !lesson || lessonDone === null) return null;

  return (
    <button
      onClick={toggle}
      disabled={busy}
      aria-pressed={lessonDone}
      className="fixed bottom-5 right-5 z-30 rounded-full px-4 py-2.5 text-[13px] font-semibold font-['Space_Grotesk'] transition-all hover:-translate-y-0.5 disabled:opacity-60"
      style={{
        background: lessonDone ? "#34D39922" : "#0D1525",
        border: `1px solid ${lessonDone ? "#34D399" : "rgba(255,107,43,0.6)"}`,
        color: lessonDone ? "#34D399" : "#FF6B2B",
        boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
      }}
    >
      {lessonDone ? "✓ Tamamlandı (geri al)" : "Dərsi tamamla ✓"}
    </button>
  );
}
