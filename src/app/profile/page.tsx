"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import CardPanel from "@/components/profile/CardPanel";
import CardPicker from "@/components/auth/CardPicker";
import { cleanRoles, cleanTheme, sinceLabel, type CardInfo } from "@/lib/id-card";
import { getTrackerData, type ActivityRow, type LessonRow } from "@/lib/tracker/api";
import { bakuDay } from "@/lib/tracker/classify";
import { TRACKS, TOTAL_LESSONS } from "@/lib/tracker/catalog";
import { DRILLING_SECTIONS } from "@/lib/modules/drilling";
import type { ProgressRow } from "@/lib/modules/types";

interface Profile {
  full_name: string;
  university: string;
  major: string;
  study_year: string;
  goal: string;
  bio: string;
  show_progress: boolean;
  card_theme: string;
  card_roles: string[];
}

const EMPTY: Profile = { full_name: "", university: "", major: "", study_year: "", goal: "", bio: "", show_progress: false, card_theme: "learntodig", card_roles: [] };
const YEARS = ["1-ci kurs", "2-ci kurs", "3-cü kurs", "4-cü kurs", "Magistr", "Məzun", "Mühəndis"];
const ACTIVE_DAY_SECONDS = 60;

function fmt(sec: number): string {
  const m = Math.round(sec / 60);
  if (m < 60) return `${m} dəq`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} s ${r} dəq` : `${h} s`;
}

const input =
  "w-full rounded-xl bg-[#080C18] border border-[rgba(255,255,255,0.1)] px-3.5 py-2.5 text-[14px] text-[#F0F4FF] font-['Space_Grotesk'] outline-none focus:border-[#FF6B2B] transition-colors";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-[11px] font-semibold tracking-[0.08em] uppercase text-[#6B82A0] font-['Space_Grotesk'] mb-1.5">{label}</span>
      {children}
    </label>
  );
}

export default function ProfilePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [joined, setJoined] = useState("");
  const [joinedIso, setJoinedIso] = useState("");
  const [points, setPoints] = useState<number | null>(null);
  const [profile, setProfile] = useState<Profile>(EMPTY);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Profile>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [uid, setUid] = useState("");
  const [copied, setCopied] = useState(false);
  const [activity, setActivity] = useState<ActivityRow[]>([]);
  const [lessons, setLessons] = useState<LessonRow[]>([]);
  const [modules, setModules] = useState<ProgressRow[]>([]);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      const user = data.user;
      if (!user) {
        router.push("/login?redirect=%2Fprofile");
        return;
      }
      setEmail(user.email ?? "");
      setUid(user.id);
      setJoinedIso(user.created_at ?? "");
      setJoined(user.created_at ? new Date(user.created_at).toLocaleDateString("az", { year: "numeric", month: "long", day: "numeric" }) : "");

      const [{ data: row }, tracker, cardRes] = await Promise.all([
        supabase.from("profiles").select("full_name, university, major, study_year, goal, bio, show_progress").eq("id", user.id).maybeSingle(),
        getTrackerData(120),
        supabase.rpc("get_card", { p_id: user.id }),
      ]);
      const card = (cardRes.data ?? null) as CardInfo | null;
      const meta = (user.user_metadata?.full_name as string | undefined) ?? "";
      setProfile({
        full_name: row?.full_name || meta || user.email?.split("@")[0] || "",
        university: row?.university ?? "",
        major: row?.major ?? "",
        study_year: row?.study_year ?? "",
        goal: row?.goal ?? "",
        bio: row?.bio ?? "",
        show_progress: row?.show_progress ?? false,
        // 011_card.sql işlədilməyibsə, qeydiyyatda seçilən məlumat hesab metadata-sından götürülür
        card_theme: cleanTheme(card?.card_theme ?? user.user_metadata?.card_theme),
        card_roles: cleanRoles(card?.card_roles ?? user.user_metadata?.card_roles),
      });
      setPoints(typeof card?.points === "number" ? card.points : null);
      setActivity(tracker.activity);
      setLessons(tracker.lessons);
      setModules(tracker.modules);
      setLoading(false);
    });
  }, [router]);

  const stats = useMemo(() => {
    const byDay = new Map<string, number>();
    activity.forEach((r) => byDay.set(r.day, (byDay.get(r.day) ?? 0) + r.seconds));
    const days = Array.from({ length: 120 }, (_, i) => bakuDay(new Date(Date.now() - i * 86400000))); // yeni → köhnə
    const week = days.slice(0, 7).reduce((a, d) => a + (byDay.get(d) ?? 0), 0);
    let i = (byDay.get(days[0]) ?? 0) >= ACTIVE_DAY_SECONDS ? 0 : 1;
    let streak = 0;
    while (i < days.length && (byDay.get(days[i]) ?? 0) >= ACTIVE_DAY_SECONDS) {
      streak++;
      i++;
    }
    const total = activity.reduce((a, r) => a + r.seconds, 0);
    const doneBy = new Map<string, number>();
    lessons.forEach((l) => doneBy.set(l.track, (doneBy.get(l.track) ?? 0) + 1));
    return { week, streak, total, doneBy };
  }, [activity, lessons]);

  const sectionsDone = modules.filter((m) => m.module_id === "drilling" && m.status === "completed").length;

  async function save() {
    const name = draft.full_name.trim();
    if (!name) {
      setNote("Ad boş ola bilməz.");
      return;
    }
    setSaving(true);
    setNote(null);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setSaving(false);
      return;
    }
    const clean = {
      full_name: name,
      university: draft.university.trim(),
      major: draft.major.trim(),
      study_year: draft.study_year,
      goal: draft.goal.trim(),
      bio: draft.bio.trim(),
      show_progress: draft.show_progress,
      card_theme: draft.card_theme,
      card_roles: draft.card_roles,
    };
    const { card_theme, card_roles, ...base } = clean;
    const { error } = await supabase.from("profiles").upsert({ id: user.id, ...base, updated_at: new Date().toISOString() }, { onConflict: "id" });
    if (error) {
      console.error("[profile] yazma xətası:", error.message);
      setNote("Saxlanmadı. 003_profile.sql işlədilib?");
      setSaving(false);
      return;
    }
    // Kart seçimi ayrıca yazılır ki, 011_card.sql işlədilməyibsə, profil saxlanması pozulmasın
    const cardRes = await supabase.from("profiles").update({ card_theme, card_roles }).eq("id", user.id);
    if (cardRes.error) console.error("[profile] kart yazma xətası:", cardRes.error.message);
    await supabase.auth.updateUser({ data: { full_name: name, display_name: name, card_theme, card_roles } });
    setProfile(clean);
    setEditing(false);
    setSaving(false);
    setNote(cardRes.error ? "Profil saxlanıldı, amma kart seçimi saxlanmadı (011_card.sql işlədilib?)." : "Profil saxlanıldı.");
    router.refresh();
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#080C18] flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-[#FF6B2B] border-t-transparent rounded-full animate-spin" />
      </main>
    );
  }

  const initials = profile.full_name.trim().split(" ").filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toUpperCase() || "U";
  const doneTotal = lessons.length;
  const meta = [profile.study_year, profile.major, profile.university].filter(Boolean).join(" · ");

  return (
    <main className="min-h-screen bg-[#080C18] text-[#F0F4FF]">
      <div className="max-w-[1080px] mx-auto px-6 py-10 grid gap-6 lg:grid-cols-[1fr_360px] items-start">
        <div className="min-w-0 lg:order-1 order-2">
        {/* Profil kartı */}
        <div className="rounded-2xl border border-[rgba(255,255,255,0.07)] bg-[#0D1525] p-6 mb-5">
          <div className="flex items-start gap-5 flex-wrap">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#FF6B2B] to-[#FF8F5C] flex items-center justify-center text-[1.7rem] font-bold text-[#0A0F1E] font-['Space_Grotesk'] shrink-0">
              {initials}
            </div>
            <div className="flex-1 min-w-[220px]">
              <h1 className="font-['Space_Grotesk'] text-[1.6rem] font-bold leading-tight">{profile.full_name}</h1>
              {meta && <p className="text-[14px] text-[#9DB0CC] font-['Space_Grotesk'] mt-1">{meta}</p>}
              <p className="text-[12px] text-[#6B82A0] font-['Space_Grotesk'] mt-1">{email}{joined && ` · ${joined} tarixindən üzv`}</p>
              {profile.goal && (
                <p className="text-[13px] mt-3 font-['Space_Grotesk']"><span className="text-[#FF6B2B] font-semibold">Məqsəd: </span><span className="text-[#C5D3E8]">{profile.goal}</span></p>
              )}
              {profile.bio && <p className="text-[13px] text-[#9DB0CC] font-['Space_Grotesk'] mt-2 whitespace-pre-line">{profile.bio}</p>}
            </div>
            {!editing && (
              <button
                onClick={() => {
                  setDraft(profile);
                  setNote(null);
                  setEditing(true);
                }}
                className="rounded-lg border border-[rgba(255,255,255,0.12)] px-4 py-2 text-[13px] font-semibold font-['Space_Grotesk'] text-[#C5D3E8] hover:border-[#FF6B2B] hover:text-[#FF6B2B] transition-colors"
              >
                Redaktə et
              </button>
            )}
          </div>
          {note && !editing && <p className="mt-4 text-[12px] text-[#34D399] font-['Space_Grotesk']">{note}</p>}
          {uid && !editing && (
            <div className="mt-4 flex items-center gap-4 text-[12px] font-['Space_Grotesk']">
              <Link href={`/u/${uid}`} className="text-[#FF6B2B] hover:underline">İctimai görünüşə bax →</Link>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(`${window.location.origin}/u/${uid}`).then(() => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  });
                }}
                className="text-[#9DB0CC] hover:text-white"
              >
                {copied ? "Kopyalandı ✓" : "Linki kopyala"}
              </button>
              <span className="text-[#6B82A0]">Progress: {profile.show_progress ? "görünür" : "gizli"}</span>
            </div>
          )}
        </div>

        {/* Redaktə forması */}
        {editing && (
          <div className="rounded-2xl border border-[rgba(255,107,43,0.3)] bg-[#0D1525] p-6 mb-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Ad Soyad">
                <input className={input} value={draft.full_name} maxLength={60} onChange={(e) => setDraft({ ...draft, full_name: e.target.value })} />
              </Field>
              <Field label="Universitet">
                <input className={input} value={draft.university} maxLength={80} placeholder="məs. BHOS" onChange={(e) => setDraft({ ...draft, university: e.target.value })} />
              </Field>
              <Field label="İxtisas">
                <input className={input} value={draft.major} maxLength={80} placeholder="məs. Neft mühəndisliyi" onChange={(e) => setDraft({ ...draft, major: e.target.value })} />
              </Field>
              <Field label="Səviyyə">
                <select className={input} value={draft.study_year} onChange={(e) => setDraft({ ...draft, study_year: e.target.value })}>
                  <option value="">Seçilməyib</option>
                  {YEARS.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </Field>
              <div className="sm:col-span-2">
                <Field label="Karyera məqsədi">
                  <input className={input} value={draft.goal} maxLength={100} placeholder="məs. Drilling Engineer" onChange={(e) => setDraft({ ...draft, goal: e.target.value })} />
                </Field>
              </div>
              <div className="sm:col-span-2">
                <label className="flex items-start gap-3 rounded-xl border border-[rgba(255,255,255,0.1)] bg-[#080C18] px-3.5 py-3 cursor-pointer">
                  <input type="checkbox" className="mt-1 accent-[#FF6B2B]" checked={draft.show_progress} onChange={(e) => setDraft({ ...draft, show_progress: e.target.checked })} />
                  <span className="text-[13px] text-[#C5D3E8] font-['Space_Grotesk']">
                    Progressim başqalarına görünsün
                    <span className="block text-[11px] text-[#6B82A0] mt-0.5">Yalnız tamamlanan dərs sayı, ardıcıl gün və aktiv gün göstərilir. Dəqiq vaxt və baxdığın səhifələr heç vaxt görünmür.</span>
                  </span>
                </label>
              </div>
              <div className="sm:col-span-2 rounded-xl border border-[rgba(255,255,255,0.1)] bg-[#080C18] p-4">
                <CardPicker
                  themeId={draft.card_theme}
                  roles={draft.card_roles}
                  onTheme={(id) => setDraft({ ...draft, card_theme: id })}
                  onRoles={(r) => setDraft({ ...draft, card_roles: r })}
                />
              </div>
              <div className="sm:col-span-2">
                <Field label={`Haqqında (${draft.bio.length}/280)`}>
                  <textarea className={`${input} min-h-[90px] resize-y`} value={draft.bio} maxLength={280} onChange={(e) => setDraft({ ...draft, bio: e.target.value })} />
                </Field>
              </div>
            </div>
            <div className="flex items-center gap-3 mt-5">
              <button
                onClick={save}
                disabled={saving}
                className="rounded-lg bg-[#FF6B2B] px-5 py-2.5 text-[13px] font-bold font-['Space_Grotesk'] text-white hover:bg-[#FF7D45] disabled:opacity-60 transition-colors"
              >
                {saving ? "Saxlanır..." : "Saxla"}
              </button>
              <button onClick={() => setEditing(false)} className="text-[13px] text-[#9DB0CC] hover:text-white font-['Space_Grotesk']">Ləğv et</button>
              {note && <span className="text-[12px] text-[#F87171] font-['Space_Grotesk']">{note}</span>}
            </div>
          </div>
        )}

        {/* Progress xülasəsi */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
          {[
            { k: "Bu həftə", v: fmt(stats.week), c: "#FF6B2B" },
            { k: "Ardıcıl gün", v: `${stats.streak} 🔥`, c: "#FBBF24" },
            { k: "Tamamlanan dərs", v: `${doneTotal}/${TOTAL_LESSONS}`, c: "#34D399" },
            { k: "Qazma bölməsi", v: `${sectionsDone}/${DRILLING_SECTIONS.length}`, c: "#00D4FF" },
          ].map((s) => (
            <div key={s.k} className="rounded-2xl border border-[rgba(255,255,255,0.07)] bg-[#0D1525] p-4">
              <p className="text-[11px] text-[#6B82A0] font-['Space_Grotesk'] mb-1">{s.k}</p>
              <p className="text-[1.4rem] font-bold font-['Space_Grotesk']" style={{ color: s.c }}>{s.v}</p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-[rgba(255,255,255,0.07)] bg-[#0D1525] p-5">
          <div className="flex items-center justify-between mb-4">
            <p className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#00D4FF] font-['Space_Grotesk']">Mövzular üzrə progress</p>
            <Link href="/progress" className="text-[12px] text-[#FF6B2B] hover:underline font-['Space_Grotesk']">Ətraflı progress →</Link>
          </div>
          <div className="space-y-3.5">
            {TRACKS.map((t) => {
              const done = stats.doneBy.get(t.slug) ?? 0;
              return (
                <Link key={t.slug} href={`/learn/${t.slug}`} className="block group">
                  <div className="flex justify-between text-[13px] font-['Space_Grotesk'] mb-1.5">
                    <span className="text-[#C5D3E8] group-hover:text-white">{t.icon} {t.name}</span>
                    <span style={{ color: t.color }}>{done}/{t.lessons.length}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[rgba(255,255,255,0.07)] overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${(done / t.lessons.length) * 100}%`, background: t.color }} />
                  </div>
                </Link>
              );
            })}
          </div>
          <p className="text-[11px] text-[#6B82A0] font-['Space_Grotesk'] mt-4">Ümumi öyrənmə vaxtı: {fmt(stats.total)}</p>
        </div>
        </div>

        <aside className="lg:order-2 order-1 lg:sticky lg:top-24">
          <CardPanel
            fullName={(editing ? draft : profile).full_name}
            themeId={(editing ? draft : profile).card_theme}
            roles={(editing ? draft : profile).card_roles}
            points={points}
            since={sinceLabel(joinedIso)}
            own
          />
        </aside>
      </div>
    </main>
  );
}
