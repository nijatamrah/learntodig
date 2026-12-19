"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, ClipboardCopy, Lock, RefreshCw, Search } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { formatDate } from "@/lib/format-date";

interface DayN { d: string; n: number }
interface GameRow { game: string; scenario: string; starts: number; finishes: number; players: number; avg_score: number | null; repeat_players: number }
interface Stats {
  generated_at: string;
  days: number;
  totals: { users: number; new_7d: number; new_prev_7d: number; dau: number; wau: number; mau: number; returning: number; with_university: number };
  signups_by_day: DayN[];
  active_by_day: DayN[];
  games: GameRow[];
  universities: { name: string; n: number }[];
  majors: { name: string; n: number }[];
}

const GAME_NAMES: Record<string, string> = { drilling: "Qazma Ustası", reservoir: "Rezervuar Mühəndisi", production: "Hasilat Komandiri", geology: "Kəşfiyyatçı", "black-gold": "FETP" };
const SCEN_NAMES: Record<string, string> = {
  shallow: "Dayaz quyu", standard: "Standart", narrow: "Dar pəncərə", deep: "Dərin quyu",
  intro: "Təlim yatağı", channel: "Kanallı yataq", faults: "Bloklu yataq", heavy: "Özlü neft",
  training: "Sakit növbə", gaslimit: "Qaz qıtlığı", oldfield: "Qocalmış yataq", "-": "-",
};
interface UserRow { id: string; name: string; university: string | null; major: string | null; study_year: string | null; created_at: string; last_active: string | null; visits: number; game_starts: number; scored_runs: number }

function ago(iso: string | null) {
  if (!iso) return "-";
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 2) return "indi";
  if (m < 60) return `${m} dəq əvvəl`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} saat əvvəl`;
  const d = Math.floor(h / 24);
  return d < 30 ? `${d} gün əvvəl` : formatDate(iso);
}

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

export default function AdminStatsPage() {
  const supabase = useMemo(() => createClient(), []);
  const [days, setDays] = useState(30);
  const [data, setData] = useState<Stats | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "forbidden" | "error">("loading");
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setState("loading");
    const { data: d, error } = await supabase.rpc("admin_stats", { p_days: days });
    if (error) {
      setState(error.code === "42501" || /forbidden/i.test(error.message) ? "forbidden" : "error");
      return;
    }
    setData(d as Stats);
    setState("ok");
  }, [supabase, days]);
  useEffect(() => { load(); }, [load]);

  if (state === "forbidden") {
    return (
      <main className="ld-page flex min-h-[calc(100dvh-4rem)] items-center justify-center px-5">
        <div className="ld-card max-w-[460px] rounded-3xl p-8 text-center">
          <Lock className="mx-auto mb-3 text-white/40" size={28} />
          <h1 className="text-[1.2rem] font-bold">İcazə yoxdur</h1>
          <p className="mt-2 text-[13.5px] leading-relaxed text-white/50">Bu səhifə yalnız adminlər üçündür. Özünü admin etmək üçün 004_analytics.sql faylının sonundakı sətri Supabase SQL Editor-da işlət.</p>
          <Link href="/" className="ld-btn ld-btn-ghost mt-5 inline-flex px-5 py-2.5 text-[13px] !font-semibold">Ana səhifə</Link>
        </div>
      </main>
    );
  }

  const t = data?.totals;
  const growth = t ? t.new_7d - t.new_prev_7d : 0;

  const report = () => {
    if (!data || !t) return "";
    const lines = [
      `LearntoDig, statistika (${data.days} gün, ${formatDate(data.generated_at)})`,
      `Qeydiyyatlı istifadəçi: ${t.users} (son 7 gündə +${t.new_7d})`,
      `Aktiv istifadəçi: gündəlik ${t.dau}, həftəlik ${t.wau}, aylıq ${t.mau}`,
      `Dövr ərzində ən azı 2 fərqli gün qayıdanlar: ${t.returning}`,
      `Universitet göstərənlər: ${t.with_university}`,
      "",
      "Oyunlar:",
      ...data.games.map((g) => `- ${GAME_NAMES[g.game] ?? g.game} / ${SCEN_NAMES[g.scenario] ?? g.scenario}: ${g.starts} başlama, ${g.players} oyunçu, təkrar oynayan ${pct(g.repeat_players, g.players)}%, orta xal ${g.avg_score ?? "-"}`),
    ];
    if (data.universities.length) lines.push("", "Universitetlər: " + data.universities.map((u) => `${u.name} (${u.n})`).join(", "));
    return lines.join("\n");
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(report()); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* icazə yoxdur */ }
  };

  return (
    <main className="ld-page relative min-h-[calc(100dvh-4rem)] pb-20">
      <div className="mx-auto max-w-[1100px] px-5 pt-8">
        <Link href="/dashboard" className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-white/45 transition hover:text-white"><ArrowLeft size={15} /> Panel</Link>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <p className="ld-eyebrow mb-2">Admin</p>
            <h1 className="text-[1.8rem] font-bold">İstifadə statistikası</h1>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/admin/feedback" className="rounded-xl border border-white/10 px-3.5 py-2 text-[12.5px] font-bold text-white/60 transition hover:text-white">Rəylər</Link>
            <Link href="/admin/moderation" className="rounded-xl border border-white/10 px-3.5 py-2 text-[12.5px] font-bold text-white/60 transition hover:text-white">Moderasiya</Link>
            <div className="flex overflow-hidden rounded-xl border border-white/10" role="group" aria-label="Dövr">
              {[7, 30, 90].map((d) => <button key={d} onClick={() => setDays(d)} aria-pressed={days === d} className={`px-3.5 py-2 text-[12.5px] font-bold transition ${days === d ? "bg-white/15 text-white" : "text-white/40 hover:text-white"}`}>{d} gün</button>)}
            </div>
            <button onClick={load} aria-label="Yenilə" className="ld-btn ld-btn-ghost px-3 py-2"><RefreshCw size={15} className={state === "loading" ? "animate-spin" : ""} /></button>
            <button onClick={copy} disabled={!data} className="ld-btn ld-btn-primary flex items-center gap-1.5 px-4 py-2 text-[12.5px] disabled:opacity-40">{copied ? <><Check size={14} /> Kopyalandı</> : <><ClipboardCopy size={14} /> Xülasəni kopyala</>}</button>
          </div>
        </div>
        <p className="mt-2 max-w-[640px] text-[12.5px] leading-relaxed text-white/40">Aktivlik yalnız giriş etmiş istifadəçilər üzrədir. Hadisə izləmə kodu deploy olunandan sonra başlayır, əvvəlki dövr üçün yalnız qeydiyyat məlumatı var.</p>

        {state === "error" && <p className="mt-6 rounded-xl border border-[#F87171]/40 bg-[#F87171]/10 px-4 py-3 text-[13px] text-[#F87171]">Statistika yüklənmədi. 004_analytics.sql işlədilib?</p>}

        {data && t && (
          <>
            <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
              <Kpi label="Qeydiyyat (cəmi)" value={t.users} sub={`son 7 gün: +${t.new_7d} (${growth >= 0 ? "+" : ""}${growth} əvvəlki həftəyə görə)`} color="#FF6B2B" />
              <Kpi label="Həftəlik aktiv (WAU)" value={t.wau} sub={`gündəlik ${t.dau} · aylıq ${t.mau}`} color="#00D4FF" />
              <Kpi label="Qayıdanlar" value={t.returning} sub={`${data.days} gündə ≥2 fərqli gün gələnlər`} color="#34D399" />
              <Kpi label="Universitet göstərən" value={t.with_university} sub={`${pct(t.with_university, t.users)}% istifadəçi`} color="#FBBF24" />
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <Bars title="Yeni qeydiyyat (gündəlik)" data={data.signups_by_day} color="#FF6B2B" />
              <Bars title="Aktiv istifadəçi (gündəlik)" data={data.active_by_day} color="#00D4FF" />
            </div>

            <div className="ld-card mt-4 overflow-x-auto rounded-3xl p-5">
              <p className="mb-3 text-[13px] font-bold text-white/70">Oyunlar və ssenarilər</p>
              {data.games.length === 0 ? <p className="py-4 text-[13px] text-white/35">Hələ oyun hadisəsi yoxdur.</p> : (
                <table className="w-full min-w-[640px] text-left text-[12.5px]">
                  <thead><tr className="text-white/35"><th className="py-1.5 font-medium">Oyun</th><th className="font-medium">Ssenari</th><th className="text-right font-medium">Başlama</th><th className="text-right font-medium">Bitirmə</th><th className="text-right font-medium">Oyunçu</th><th className="text-right font-medium">Təkrar edən</th><th className="text-right font-medium">Orta xal</th></tr></thead>
                  <tbody className="[&_td]:py-2">
                    {data.games.map((g) => (
                      <tr key={g.game + g.scenario} className="border-t border-white/[0.06]">
                        <td className="font-semibold">{GAME_NAMES[g.game] ?? g.game}</td>
                        <td className="text-white/60">{SCEN_NAMES[g.scenario] ?? g.scenario}</td>
                        <td className="text-right tabular-nums">{g.starts}</td>
                        <td className="text-right tabular-nums text-white/60">{g.finishes} <span className="text-white/30">({pct(g.finishes, g.starts)}%)</span></td>
                        <td className="text-right tabular-nums">{g.players}</td>
                        <td className="text-right tabular-nums text-white/60">{g.repeat_players} <span className="text-white/30">({pct(g.repeat_players, g.players)}%)</span></td>
                        <td className="text-right tabular-nums text-[#FF6B2B]">{g.avg_score ?? "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <Ranked title="Universitetlər" rows={data.universities} color="#FBBF24" />
              <Ranked title="İxtisaslar" rows={data.majors} color="#34D399" />
            </div>
            <AiUsage days={days} />
            <Users />
          </>
        )}
      </div>
    </main>
  );
}

const AI_SCOPES: Record<string, string> = {
  "module-chat": "Dərs/modul müəllimi", glossary: "Lüğət köməkçisi", "prosper-explain": "Prosper izahı",
  "well-log-chat": "Well Log söhbət", "well-log-explain": "Well Log izah", "legacy-petrel": "Petrel", "legacy-eclipse": "Eclipse",
  "legacy-drilling": "Drilling (köhnə)", "legacy-geology": "Geologiya (köhnə)", chat: "Ümumi söhbət",
};
type AiStats = { today: number; week: number; period: number; users_period: number; users_today: number; max_user_today: number; near_limit_users: number; by_day: DayN[]; by_scope: { name: string; n: number }[] };

function AiUsage({ days }: { days: number }) {
  const supabase = useMemo(() => createClient(), []);
  const [d, setD] = useState<AiStats | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let alive = true;
    supabase.rpc("admin_ai_stats", { p_days: days }).then(({ data, error }) => {
      if (!alive) return;
      if (error || !data) { setMissing(true); return; }
      setMissing(false);
      setD(data as AiStats);
    });
    return () => { alive = false; };
  }, [supabase, days]);

  if (missing) return <p className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-[12.5px] text-white/45">AI istifadə qrafiki üçün 010_ai_usage.sql işlədilməlidir.</p>;
  if (!d) return null;
  return (
    <div className="mt-4">
      <p className="mb-2 mt-2 text-[13px] font-bold text-white/70">AI istifadəsi</p>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Son 24 saat" value={d.today} sub={`${d.users_today} istifadəçi`} color="#FF6B2B" />
        <Kpi label="Son 7 gün" value={d.week} sub="AI sorğusu" color="#00D4FF" />
        <Kpi label={`Son ${days} gün`} value={d.period} sub={`${d.users_period} fərqli istifadəçi`} color="#34D399" />
        <Kpi label="Limitə yaxın" value={d.near_limit_users} sub={`bu gün ≥120 sorğu verən; ən çox: ${d.max_user_today}`} color="#FBBF24" />
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Bars title="AI sorğusu (gündəlik)" data={d.by_day} color="#FF6B2B" />
        <Ranked title="Hansı funksiya" rows={d.by_scope.map((r) => ({ name: AI_SCOPES[r.name] ?? r.name, n: r.n }))} color="#00D4FF" />
      </div>
      <p className="mt-2 text-[11.5px] text-white/35">Pullu API-yə keçid siqnalı: "Limitə yaxın" sayı artırsa və ya pulsuz kvota gündüz tez dolursa.</p>
    </div>
  );
}

function Kpi({ label, value, sub, color }: { label: string; value: number; sub: string; color: string }) {
  return (
    <div className="ld-card rounded-2xl px-4 py-3.5">
      <p className="text-[10.5px] font-semibold uppercase tracking-wider text-white/35">{label}</p>
      <p className="ld-heading mt-1.5 text-[1.9rem] font-bold leading-none" style={{ color }}>{value.toLocaleString("en-US")}</p>
      <p className="mt-2 text-[11px] leading-snug text-white/35">{sub}</p>
    </div>
  );
}

function Bars({ title, data, color }: { title: string; data: DayN[]; color: string }) {
  const W = 480, H = 120, pad = 6;
  const max = Math.max(1, ...data.map((d) => d.n));
  const bw = (W - pad * 2) / Math.max(1, data.length);
  return (
    <div className="ld-card rounded-3xl p-5">
      <div className="mb-2 flex items-center justify-between text-[12.5px]"><span className="font-bold text-white/70">{title}</span><span className="text-white/35">maks. {max}</span></div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={title}>
        {data.map((d, i) => {
          const h = (d.n / max) * (H - 18);
          return <rect key={d.d} x={pad + i * bw + 1} y={H - 14 - h} width={Math.max(1, bw - 2)} height={Math.max(h, d.n > 0 ? 1.5 : 0)} rx="1.5" fill={color} opacity={0.85}><title>{d.d}: {d.n}</title></rect>;
        })}
        <text x={pad} y={H - 2} fontSize="9" fill="rgba(255,255,255,0.35)">{data[0]?.d.slice(5)}</text>
        <text x={W - pad} y={H - 2} fontSize="9" textAnchor="end" fill="rgba(255,255,255,0.35)">{data[data.length - 1]?.d.slice(5)}</text>
      </svg>
    </div>
  );
}

function Ranked({ title, rows, color }: { title: string; rows: { name: string; n: number }[]; color: string }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <div className="ld-card rounded-3xl p-5">
      <p className="mb-3 text-[13px] font-bold text-white/70">{title}</p>
      {rows.length === 0 ? <p className="text-[12.5px] text-white/35">Hələ məlumat yoxdur.</p> : (
        <ul className="space-y-2.5">
          {rows.map((r) => (
            <li key={r.name}>
              <div className="mb-1 flex justify-between gap-2 text-[12.5px]"><span className="truncate text-white/70">{r.name}</span><span className="tabular-nums text-white/45">{r.n}</span></div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.07]"><div className="h-full rounded-full" style={{ width: `${(r.n / max) * 100}%`, background: color }} /></div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}


function Users() {
  const supabase = useMemo(() => createClient(), []);
  const [rows, setRows] = useState<UserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"joined" | "active">("joined");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (offset: number, search: string, srt: string) => {
    setBusy(true);
    const { data, error } = await supabase.rpc("admin_users", { p_search: search || null, p_sort: srt, p_limit: 50, p_offset: offset });
    setBusy(false);
    if (error || !data) return;
    const d = data as { total: number; rows: UserRow[] };
    setTotal(d.total);
    setRows((prev) => (offset === 0 ? d.rows : [...prev, ...d.rows]));
  }, [supabase]);

  useEffect(() => {
    const t = setTimeout(() => load(0, q.trim(), sort), 250);
    return () => clearTimeout(t);
  }, [q, sort, load]);

  const isNew = (iso: string) => Date.now() - new Date(iso).getTime() < 7 * 864e5;

  return (
    <div className="ld-card mt-4 rounded-3xl p-5">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <p className="text-[13px] font-bold text-white/70">İstifadəçilər <span className="font-normal text-white/35">({total})</span></p>
        <div className="relative ml-auto">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/35" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ad, universitet və ya ixtisas" aria-label="İstifadəçi axtarışı" className="ld-input w-[240px] !py-2 !pl-9 text-[12.5px]" />
        </div>
        <div className="flex overflow-hidden rounded-xl border border-white/10" role="group" aria-label="Sıralama">
          {([["joined", "Yeni qoşulan"], ["active", "Son aktiv"]] as const).map(([k, l]) => <button key={k} onClick={() => setSort(k)} aria-pressed={sort === k} className={`px-3 py-2 text-[12px] font-bold transition ${sort === k ? "bg-white/15 text-white" : "text-white/40 hover:text-white"}`}>{l}</button>)}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-[12.5px]">
          <thead><tr className="text-white/35"><th className="py-1.5 font-medium">Ad</th><th className="font-medium">Universitet</th><th className="font-medium">İxtisas</th><th className="font-medium">Qoşulub</th><th className="font-medium">Son aktivlik</th><th className="text-right font-medium">Ziyarət</th><th className="text-right font-medium">Oyun</th></tr></thead>
          <tbody className="[&_td]:py-2">
            {rows.map((u) => (
              <tr key={u.id} className="border-t border-white/[0.06]">
                <td className="font-semibold">{u.name || "-"} {isNew(u.created_at) && <span className="ml-1.5 rounded-full bg-[#34D3991f] px-1.5 py-0.5 text-[10px] font-bold text-[#34D399]">Yeni</span>}</td>
                <td className="text-white/60">{u.university || "-"}</td>
                <td className="text-white/60">{u.major || "-"}{u.study_year ? ` · ${u.study_year}` : ""}</td>
                <td className="text-white/50">{ago(u.created_at)}</td>
                <td className="text-white/50">{ago(u.last_active)}</td>
                <td className="text-right tabular-nums">{u.visits}</td>
                <td className="text-right tabular-nums text-white/60">{u.game_starts}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && !busy && <p className="py-4 text-center text-[13px] text-white/35">İstifadəçi tapılmadı.</p>}
      </div>
      {rows.length < total && <button onClick={() => load(rows.length, q.trim(), sort)} disabled={busy} className="ld-btn ld-btn-ghost mt-3 px-5 py-2 text-[12.5px] !font-semibold disabled:opacity-50">{busy ? "Yüklənir..." : `Daha çox göstər (${total - rows.length})`}</button>}
    </div>
  );
}
