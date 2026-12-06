"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { getTrackerData, type ActivityRow, type LessonRow } from "@/lib/tracker/api";
import { bakuDay } from "@/lib/tracker/classify";
import { TRACKS, TOTAL_LESSONS, lessonTitle } from "@/lib/tracker/catalog";
import { DRILLING_SECTIONS } from "@/lib/modules/drilling";
import { getModule } from "@/lib/modules/registry";
import type { ProgressRow } from "@/lib/modules/types";

const ACTIVE_DAY_SECONDS = 60; // gün "aktiv" sayılmaq üçün minimum
const GOAL_KEY = "ld_weekly_goal_hours";

function fmt(sec: number): string {
  const m = Math.round(sec / 60);
  if (m < 60) return `${m} dəq`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} s ${r} dəq` : `${h} s`;
}

function lastDays(n: number): string[] {
  // köhnədən yeniyə, sonuncu = bu gün (Bakı)
  return Array.from({ length: n }, (_, i) => bakuDay(new Date(Date.now() - (n - 1 - i) * 86400000)));
}

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-[rgba(255,255,255,0.07)] bg-[#0D1525] p-5 ${className}`}>{children}</div>
  );
}

function Label({ children, color = "#FF6B2B" }: { children: React.ReactNode; color?: string }) {
  return (
    <p className="text-[11px] font-semibold tracking-[0.12em] uppercase font-['Space_Grotesk'] mb-3" style={{ color }}>
      {children}
    </p>
  );
}

function Bar({ pct, color }: { pct: number; color: string }) {
  return (
    <div className="h-1.5 rounded-full bg-[rgba(255,255,255,0.07)] overflow-hidden">
      <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, pct)}%`, background: color }} />
    </div>
  );
}

function titleFor(a: { kind: string; track: string | null; item: string | null }): string {
  if (a.kind === "lesson" && a.track && a.item) return lessonTitle(a.track, a.item);
  if (a.kind === "module-section" && a.track === "drilling") {
    return DRILLING_SECTIONS.find((s) => s.id === a.item)?.title ?? a.item ?? "Bölmə";
  }
  if (a.kind === "module-section" || a.kind === "module") return getModule(a.track ?? "")?.title ?? a.track ?? "Modul";
  if (a.kind === "track") return TRACKS.find((t) => t.slug === a.track)?.name ?? "Mövzu";
  if (a.kind === "equipment") return `Avadanlıq${a.item ? `: ${a.item}` : ""}`;
  if (a.kind === "game") return "Bilik oyunu";
  if (a.kind === "fields") return `Yataqlar${a.item ? `: ${a.item}` : ""}`;
  return "Digər";
}

export default function ProgressPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [activity, setActivity] = useState<ActivityRow[]>([]);
  const [lessons, setLessons] = useState<LessonRow[]>([]);
  const [modules, setModules] = useState<ProgressRow[]>([]);
  const [goalHours, setGoalHours] = useState(5);

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(GOAL_KEY));
      if (saved >= 1 && saved <= 60) setGoalHours(saved);
    } catch {}
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) {
        router.push("/login?redirect=%2Fprogress");
        return;
      }
      const d = await getTrackerData(120);
      setActivity(d.activity);
      setLessons(d.lessons);
      setModules(d.modules);
      setLoading(false);
    });
  }, [router]);

  function changeGoal(delta: number) {
    const next = Math.max(1, Math.min(60, goalHours + delta));
    setGoalHours(next);
    try {
      localStorage.setItem(GOAL_KEY, String(next));
    } catch {}
  }

  const stats = useMemo(() => {
    const byDay = new Map<string, number>();
    activity.forEach((r) => byDay.set(r.day, (byDay.get(r.day) ?? 0) + r.seconds));

    const days7 = lastDays(7);
    const week = days7.map((d) => byDay.get(d) ?? 0);
    const weekTotal = week.reduce((a, b) => a + b, 0);
    const total = activity.reduce((a, r) => a + r.seconds, 0);

    // streak: bu gün aktivdirsə bu gündən, yoxsa dünəndən geriyə
    const all = lastDays(120).reverse(); // yeni → köhnə
    let i = (byDay.get(all[0]) ?? 0) >= ACTIVE_DAY_SECONDS ? 0 : 1;
    let streak = 0;
    while (i < all.length && (byDay.get(all[i]) ?? 0) >= ACTIVE_DAY_SECONDS) {
      streak++;
      i++;
    }
    const activeDays = [...byDay.values()].filter((s) => s >= ACTIVE_DAY_SECONDS).length;

    const doneByTrack = new Map<string, number>();
    lessons.forEach((l) => doneByTrack.set(l.track, (doneByTrack.get(l.track) ?? 0) + 1));

    const secByTrack = new Map<string, number>();
    activity.forEach((r) => {
      if ((r.kind === "lesson" || r.kind === "track") && r.track) {
        secByTrack.set(r.track, (secByTrack.get(r.track) ?? 0) + r.seconds);
      }
    });

    const paths = new Map<string, { a: ActivityRow; seconds: number; last: string }>();
    activity.forEach((r) => {
      const cur = paths.get(r.path);
      if (!cur) paths.set(r.path, { a: r, seconds: r.seconds, last: r.day });
      else {
        cur.seconds += r.seconds;
        if (r.day > cur.last) cur.last = r.day;
      }
    });
    const recent = [...paths.values()].sort((x, y) => (x.last < y.last ? 1 : x.last > y.last ? -1 : y.seconds - x.seconds)).slice(0, 8);

    return { byDay, days7, week, weekTotal, total, streak, activeDays, doneByTrack, secByTrack, recent };
  }, [activity, lessons]);

  const doneTotal = lessons.length;
  const drilling = modules.filter((m) => m.module_id === "drilling");
  const drillingDone = drilling.filter((m) => m.status === "completed").length;
  const goalPct = (stats.weekTotal / (goalHours * 3600)) * 100;
  const weekMax = Math.max(...stats.week, 600);
  const heat = lastDays(84);

  if (loading) {
    return (
      <main className="min-h-screen bg-[#080C18] flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-[#FF6B2B] border-t-transparent rounded-full animate-spin" />
      </main>
    );
  }

  const heatColor = (s: number) =>
    s >= 3600 ? "#FF6B2B" : s >= 1800 ? "#FF6B2BAA" : s >= 600 ? "#FF6B2B66" : s >= ACTIVE_DAY_SECONDS ? "#FF6B2B33" : "rgba(255,255,255,0.05)";

  return (
    <main className="min-h-screen bg-[#080C18] text-[#F0F4FF]">
      <div className="max-w-[1100px] mx-auto px-6 py-10">
        <p className="text-[10px] font-semibold tracking-[0.18em] uppercase font-mono mb-2 text-[#FF6B2B]">{`// progressim`}</p>
        <h1 className="font-['Space_Grotesk'] text-[clamp(1.8rem,4vw,2.4rem)] font-bold leading-tight mb-1">Öyrənmə izləyicisi</h1>
        <p className="text-[14px] text-[#6B82A0] font-['Space_Grotesk'] mb-8">Nə qədər vaxt keçirmisən, nələri tamamlamısan, hara davam etməlisən.</p>

        {/* Əsas rəqəmlər */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          {[
            { k: "Bu həftə", v: fmt(stats.weekTotal), c: "#FF6B2B" },
            { k: "Ardıcıl gün", v: `${stats.streak} 🔥`, c: "#FBBF24" },
            { k: "Tamamlanan dərs", v: `${doneTotal}/${TOTAL_LESSONS}`, c: "#34D399" },
            { k: "Ümumi vaxt", v: fmt(stats.total), c: "#00D4FF" },
          ].map((s) => (
            <Card key={s.k}>
              <p className="text-[11px] text-[#6B82A0] font-['Space_Grotesk'] mb-1">{s.k}</p>
              <p className="text-[1.5rem] font-bold font-['Space_Grotesk']" style={{ color: s.c }}>
                {s.v}
              </p>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
          {/* Həftəlik məqsəd + 7 gün */}
          <Card className="lg:col-span-2">
            <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
              <Label>Həftəlik məqsəd</Label>
              <div className="flex items-center gap-2 -mt-3">
                <button onClick={() => changeGoal(-1)} className="w-7 h-7 rounded-lg border border-[rgba(255,255,255,0.1)] text-[#9DB0CC] hover:text-white" aria-label="Azalt">−</button>
                <span className="text-[13px] font-['Space_Grotesk'] w-16 text-center">{goalHours} saat</span>
                <button onClick={() => changeGoal(1)} className="w-7 h-7 rounded-lg border border-[rgba(255,255,255,0.1)] text-[#9DB0CC] hover:text-white" aria-label="Artır">+</button>
              </div>
            </div>
            <div className="flex justify-between text-[12px] font-['Space_Grotesk'] mb-1.5 text-[#9DB0CC]">
              <span>{fmt(stats.weekTotal)}</span>
              <span>{Math.min(100, Math.round(goalPct))}%</span>
            </div>
            <Bar pct={goalPct} color={goalPct >= 100 ? "#34D399" : "#FF6B2B"} />

            <div className="flex items-end gap-2 h-28 mt-6">
              {stats.days7.map((d, i) => {
                const s = stats.week[i];
                const label = new Date(`${d}T12:00:00+04:00`).toLocaleDateString("az", { weekday: "short", timeZone: "Asia/Baku" });
                return (
                  <div key={d} className="flex-1 flex flex-col items-center justify-end h-full gap-1.5" title={`${d}: ${fmt(s)}`}>
                    <div className="w-full rounded-md" style={{ height: `${Math.max(4, (s / weekMax) * 100)}%`, background: s >= ACTIVE_DAY_SECONDS ? "#FF6B2B" : "rgba(255,255,255,0.08)" }} />
                    <span className="text-[10px] text-[#6B82A0] font-['Space_Grotesk']">{label}</span>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Aktivlik xəritəsi */}
          <Card>
            <Label>Son 12 həftə</Label>
            <div className="grid grid-rows-7 grid-flow-col gap-[3px]">
              {heat.map((d) => (
                <div key={d} className="aspect-square rounded-[3px]" style={{ background: heatColor(stats.byDay.get(d) ?? 0) }} title={`${d}: ${fmt(stats.byDay.get(d) ?? 0)}`} />
              ))}
            </div>
            <p className="text-[11px] text-[#6B82A0] font-['Space_Grotesk'] mt-3">{stats.activeDays} aktiv gün (son 120 gün)</p>
          </Card>
        </div>

        {/* Mövzular */}
        <Label color="#00D4FF">Dərs mövzuları</Label>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
          {TRACKS.map((t) => {
            const done = stats.doneByTrack.get(t.slug) ?? 0;
            const pct = (done / t.lessons.length) * 100;
            return (
              <Link key={t.slug} href={`/learn/${t.slug}`}>
                <Card className="h-full hover:border-[rgba(255,255,255,0.16)] transition-colors">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[14px] font-semibold font-['Space_Grotesk']">{t.icon} {t.name}</span>
                    <span className="text-[12px] font-['Space_Grotesk']" style={{ color: t.color }}>{done}/{t.lessons.length}</span>
                  </div>
                  <Bar pct={pct} color={t.color} />
                  <p className="text-[11px] text-[#6B82A0] font-['Space_Grotesk'] mt-2">{fmt(stats.secByTrack.get(t.slug) ?? 0)} vaxt</p>
                </Card>
              </Link>
            );
          })}
        </div>

        {/* Qazma modulu */}
        <Label color="#FBBF24">Qazma modulu · {drillingDone}/{DRILLING_SECTIONS.length} bölmə</Label>
        <Card className="mb-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
            {DRILLING_SECTIONS.map((s) => {
              const row = drilling.find((m) => m.section_id === s.id);
              const st = row?.status;
              return (
                <Link key={s.id} href={`/modules/drilling/${s.id}`} className="flex items-center justify-between gap-3 text-[13px] font-['Space_Grotesk'] hover:text-white text-[#9DB0CC]">
                  <span className="truncate">{String(s.order).padStart(2, "0")} · {s.title}</span>
                  <span className="shrink-0 text-[11px]" style={{ color: st === "completed" ? "#34D399" : st === "in_progress" ? "#FBBF24" : "#4A6A8A" }}>
                    {st === "completed" ? `✓ ${row?.score != null ? Math.round(row.score) + "%" : ""}` : st === "in_progress" ? `davam edir${row?.score != null ? ` · ${Math.round(row.score)}%` : ""}` : "başlanmayıb"}
                  </span>
                </Link>
              );
            })}
          </div>
        </Card>

        {/* Son aktivlik */}
        <Label color="#34D399">Son aktivlik</Label>
        <Card>
          {stats.recent.length === 0 ? (
            <p className="text-[13px] text-[#6B82A0] font-['Space_Grotesk']">Hələ aktivlik yoxdur. Bir dərsə və ya modula gir, vaxt avtomatik sayılacaq.</p>
          ) : (
            <ul className="divide-y divide-[rgba(255,255,255,0.06)]">
              {stats.recent.map((r) => (
                <li key={r.a.path}>
                  <Link href={r.a.path} className="flex items-center justify-between gap-3 py-2.5 text-[13px] font-['Space_Grotesk'] hover:text-white text-[#9DB0CC]">
                    <span className="truncate">{titleFor(r.a)}</span>
                    <span className="shrink-0 text-[11px] text-[#6B82A0]">{r.last} · {fmt(r.seconds)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </main>
  );
}
