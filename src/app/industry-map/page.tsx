"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight, BarChart3, Check, ChevronRight, Compass, Link2, RotateCcw, Scale, Search, Sparkles, Star, X,
} from "lucide-react";
import { isModuleAvailable } from "@/lib/modules/registry";

/* ───────────── məlumat ───────────── */

type Department = "Subsurface" | "Operations" | "Exploration" | "Safety";

interface Role {
  id: string;
  icon: string;
  title: string;
  minK: number;
  maxK: number;
  dept: Department;
  description: string;
  skills: string[];
  software: string[];
  career: string[];
}

const roles: Role[] = [
  {
    id: "reservoir", icon: "⬡", title: "Reservoir Engineer", minK: 80, maxK: 160, dept: "Subsurface",
    description: "Rezervuar davranışını modelləşdirir, hasilat strategiyası işləyir",
    skills: ["Reservoir simulation", "Material balance", "Decline curve analysis", "Pressure transient analysis"],
    software: ["Eclipse", "CMG", "Petrel", "OFM"],
    career: ["Junior Res. Engineer → 2 il", "Res. Engineer → 4 il", "Senior Res. Engineer → 6 il", "Principal / Lead"],
  },
  {
    id: "drilling", icon: "▽", title: "Drilling Engineer", minK: 85, maxK: 170, dept: "Operations",
    description: "Quyu dizaynı, qazma proqramı və məlumat analizi aparır",
    skills: ["Well design", "Hydraulics", "Casing design", "Directional drilling"],
    software: ["WellPlan", "DrillWorks", "Landmark EDM"],
    career: ["Junior Drilling Eng. → 2 il", "Drilling Engineer → 4 il", "Senior / Lead → 6 il", "Drilling Manager"],
  },
  {
    id: "production", icon: "↗", title: "Production Engineer", minK: 75, maxK: 150, dept: "Operations",
    description: "Hasilat optimizasiyası, artificial lift sistemlərini idarə edir",
    skills: ["Nodal analysis", "IPR/VLP", "ESP design", "DCA"],
    software: ["Prosper", "GAP", "Pipesim"],
    career: ["Junior Prod. Eng. → 2 il", "Production Engineer → 4 il", "Senior → 6 il", "Ops Manager"],
  },
  {
    id: "petrophysicist", icon: "∿", title: "Petrophysicist", minK: 85, maxK: 165, dept: "Subsurface",
    description: "Quyu loq məlumatlarını analiz edib rezervuar xassələrini təyin edir",
    skills: ["Log interpretation", "Core analysis", "Formation evaluation", "Rock typing"],
    software: ["Techlog", "IP", "Petrel (petro)"],
    career: ["Log Analyst → 2 il", "Petrophysicist → 4 il", "Senior → 6 il", "Principal Petrophys."],
  },
  {
    id: "geologist", icon: "◈", title: "Geologist", minK: 70, maxK: 145, dept: "Exploration",
    description: "Geoloji model qurur, kəşfiyyat hədəfləri müəyyən edir",
    skills: ["Stratigraphy", "Structural geology", "Seismic interpretation", "Facies modeling"],
    software: ["Petrel", "Kingdom", "OpendTect"],
    career: ["Junior Geologist → 2 il", "Geologist → 4 il", "Senior Geologist → 6 il", "Chief Geologist"],
  },
  {
    id: "completion", icon: "⊕", title: "Completion Engineer", minK: 80, maxK: 160, dept: "Operations",
    description: "Quyu tamamlama dizaynı, hidravlik çatlatma proqramı hazırlayır",
    skills: ["Completions design", "Perforating", "Fracturing", "Well testing"],
    software: ["FracPro", "Kinetix", "Landmark"],
    career: ["Completions Eng. → 2 il", "Senior Completions → 4 il", "Lead → 6 il", "Manager"],
  },
  {
    id: "hse", icon: "⊛", title: "HSE Engineer", minK: 65, maxK: 130, dept: "Safety",
    description: "Əməliyyat təhlükəsizliyi, mühit standartlarına uyğunluq təmin edir",
    skills: ["Risk assessment", "HAZOP", "Incident investigation", "Environmental compliance"],
    software: ["SAP", "PHAST", "Sphera"],
    career: ["HSE Officer → 2 il", "HSE Engineer → 4 il", "Sr. HSE Engineer → 6 il", "HSE Manager"],
  },
];

const DEPT: Record<Department, { label: string; color: string }> = {
  Subsurface: { label: "Subsurface", color: "#00D4FF" },
  Operations: { label: "Operations", color: "#FF6B2B" },
  Exploration: { label: "Exploration", color: "#34D399" },
  Safety: { label: "Safety", color: "#F87171" },
};

/** Platformadakı real dərs/modul keçidləri */
const LEARN: Record<string, { href: string; label: string }[]> = {
  reservoir: [
    { href: "/learn/reservoir", label: "Rezervuar dərsləri" },
    { href: "/learn/reservoir/material-balance-equation", label: "Material balance" },
    { href: "/learn/reservoir/decline-curve-analysis", label: "Decline curve" },
  ],
  drilling: [
    { href: "/learn/drilling", label: "Drilling dərsləri" },
    { href: "/learn/drilling/drilling-hydraulics", label: "Hidravlika" },
    { href: "/learn/drilling/casing-design", label: "Casing dizaynı" },
  ],
  production: [
    { href: "/learn/production", label: "Hasilat dərsləri" },
    { href: "/learn/production/nodal-analysis", label: "Nodal analiz" },
    { href: "/learn/production/gas-lift", label: "Gas lift" },
  ],
  petrophysicist: [
    { href: "/learn/well-log", label: "Well Log dərsləri" },
    { href: "/learn/well-log/water-saturation-archie", label: "Archie tənliyi" },
  ],
  geologist: [
    { href: "/learn/geology", label: "Geologiya dərsləri" },
    { href: "/learn/geology/seismic-survey", label: "Seysmik kəşfiyyat" },
  ],
  completion: [
    { href: "/learn/production/completion-design", label: "Completion dizaynı" },
    { href: "/learn/production/perforation", label: "Perforation" },
    { href: "/learn/production/sand-control", label: "Sand control" },
  ],
  hse: [
    { href: "/learn/drilling/well-control", label: "Well control" },
    { href: "/learn/drilling/wellhead-bop", label: "Wellhead və BOP" },
  ],
};

const MODULES: Record<string, { id: string; href: string; label: string }[]> = {
  reservoir: [{ id: "eclipse", href: "/modules/eclipse", label: "Eclipse" }, { id: "petrel", href: "/modules/petrel", label: "Petrel" }],
  drilling: [{ id: "drilling", href: "/modules/drilling", label: "Drilling modulu" }],
  production: [{ id: "prosper", href: "/modules/prosper", label: "Prosper" }],
  petrophysicist: [{ id: "well-log", href: "/modules/well-log", label: "Well Log AI" }],
  geologist: [{ id: "petrel", href: "/modules/petrel", label: "Petrel" }],
};

const GLOBAL_MIN = 60;
const GLOBAL_MAX = 175;
const pctOf = (k: number) => ((k - GLOBAL_MIN) / (GLOBAL_MAX - GLOBAL_MIN)) * 100;

/* ───────────── test ───────────── */

type Weights = Partial<Record<string, number>>;
const QUIZ: { q: string; opts: { t: string; w: Weights }[] }[] = [
  {
    q: "Hansı iş sənə daha maraqlı gəlir?",
    opts: [
      { t: "Məlumatı analiz edib model qurmaq", w: { reservoir: 3, petrophysicist: 3, geologist: 1 } },
      { t: "Quyunu dizayn edib qazma planı hazırlamaq", w: { drilling: 3, completion: 2 } },
      { t: "Mövcud quyuların hasilatını artırmaq", w: { production: 3, completion: 2, reservoir: 1 } },
      { t: "Təhlükəsizliyi və riskləri idarə etmək", w: { hse: 4 } },
    ],
  },
  {
    q: "Hansı fənn sənə daha yaxındır?",
    opts: [
      { t: "Geologiya və yerin quruluşu", w: { geologist: 4, petrophysicist: 1, reservoir: 1 } },
      { t: "Fizika və riyaziyyat", w: { reservoir: 3, petrophysicist: 3 } },
      { t: "Mexanika və hidravlika", w: { drilling: 3, production: 2, completion: 2 } },
      { t: "Ekologiya, qaydalar və proseslər", w: { hse: 4 } },
    ],
  },
  {
    q: "İş mühiti necə olsun?",
    opts: [
      { t: "Əsasən ofis, kompüter və proqramlar", w: { reservoir: 3, petrophysicist: 3, geologist: 2 } },
      { t: "Ofis və sahə qarışıq", w: { production: 3, completion: 2, hse: 2, geologist: 1 } },
      { t: "Mümkün qədər sahədə, əməliyyatın içində", w: { drilling: 3, completion: 2, hse: 1 } },
    ],
  },
  {
    q: "Hansı nəticəni görmək səni daha çox sevindirər?",
    opts: [
      { t: "Quyunun uğurla qazılması", w: { drilling: 4 } },
      { t: "Hasilatın artması", w: { production: 3, completion: 2, reservoir: 1 } },
      { t: "Rezervuarın dəqiq modeli", w: { reservoir: 3, geologist: 2, petrophysicist: 1 } },
      { t: "Süxurun “sirrinin” log və nümunədən açılması", w: { petrophysicist: 4, geologist: 1 } },
      { t: "Qəzasız və təmiz əməliyyat", w: { hse: 4 } },
    ],
  },
  {
    q: "Qərar vermə tərzin necədir?",
    opts: [
      { t: "Dərin analiz, vaxt ala bilərəm", w: { reservoir: 2, petrophysicist: 2, geologist: 2 } },
      { t: "Sürətli qərar, real vaxtda", w: { drilling: 3, hse: 1, production: 1 } },
      { t: "Prosedur və standartlara əsaslanıram", w: { hse: 3, completion: 1 } },
      { t: "Hesablamalarla optimal variantı seçirəm", w: { production: 2, completion: 2, drilling: 1 } },
    ],
  },
];

/* ───────────── localStorage (səssiz xətalarla) ───────────── */

function readLS<T>(key: string, fallback: T): T {
  try {
    const v = window.localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch { return fallback; }
}
function writeLS(key: string, value: unknown) {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* bloklanıb */ }
}

type Tab = "overview" | "skills" | "career" | "learn";
type SortKey = "default" | "salary" | "az";

/* ───────────── səhifə ───────────── */

export default function IndustryMap() {
  const [activeId, setActiveId] = useState("reservoir");
  const [tab, setTab] = useState<Tab>("overview");
  const [query, setQuery] = useState("");
  const [dept, setDept] = useState<Department | null>(null);
  const [sort, setSort] = useState<SortKey>("default");
  const [onlyFav, setOnlyFav] = useState(false);
  const [favs, setFavs] = useState<string[]>([]);
  const [mySkills, setMySkills] = useState<Record<string, string[]>>({});
  const [compare, setCompare] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [quizOpen, setQuizOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setFavs(readLS<string[]>("ld-career-fav", []));
    setMySkills(readLS<Record<string, string[]>>("ld-career-skills", {}));
    const h = window.location.hash.replace("#", "");
    if (roles.some((r) => r.id === h)) setActiveId(h);
    setReady(true);
  }, []);

  useEffect(() => { if (ready) writeLS("ld-career-fav", favs); }, [favs, ready]);
  useEffect(() => { if (ready) writeLS("ld-career-skills", mySkills); }, [mySkills, ready]);

  const select = useCallback((id: string) => {
    setActiveId(id);
    setTab("overview");
    try { window.history.replaceState(null, "", `#${id}`); } catch { /* ignore */ }
  }, []);

  const matchOf = useCallback(
    (r: Role) => {
      const have = mySkills[r.id]?.length ?? 0;
      return Math.round((have / r.skills.length) * 100);
    },
    [mySkills]
  );
  const anySkill = Object.values(mySkills).some((a) => a.length > 0);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    let out = roles.filter((r) => {
      if (dept && r.dept !== dept) return false;
      if (onlyFav && !favs.includes(r.id)) return false;
      if (!q) return true;
      return [r.title, r.description, ...r.skills, ...r.software].some((s) => s.toLowerCase().includes(q));
    });
    if (sort === "salary") out = [...out].sort((a, b) => b.maxK + b.minK - (a.maxK + a.minK));
    if (sort === "az") out = [...out].sort((a, b) => a.title.localeCompare(b.title));
    return out;
  }, [query, dept, onlyFav, favs, sort]);

  const active = roles.find((r) => r.id === activeId)!;
  const activeColor = DEPT[active.dept].color;
  const toggleFav = (id: string) => setFavs((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));
  const togglePick = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 3 ? [...p.slice(1), id] : [...p, id]));
  const toggleSkill = (roleId: string, skill: string) =>
    setMySkills((m) => {
      const cur = m[roleId] ?? [];
      return { ...m, [roleId]: cur.includes(skill) ? cur.filter((s) => s !== skill) : [...cur, skill] };
    });

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/industry-map#${active.id}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch { /* clipboard bloklanıb */ }
  }

  const sortedBySalary = useMemo(() => [...roles].sort((a, b) => b.maxK - a.maxK), []);
  const pickedRoles = picked.map((id) => roles.find((r) => r.id === id)!).filter(Boolean);

  return (
    <main className="ld-page relative min-h-[calc(100dvh-4rem)] overflow-hidden pb-24">
      <div className="ld-aurora pointer-events-none absolute inset-x-0 top-0 h-[480px] opacity-70" />
      <div className="relative mx-auto max-w-[1120px] px-5 pt-10">
        {/* Başlıq */}
        <div className="ld-fade-up mb-8 flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="ld-eyebrow mb-3" style={{ ["--ld-accent" as string]: "#A78BFA" }}>Karyera xəritəsi</p>
            <h1 className="text-[clamp(1.9rem,4.4vw,2.8rem)] font-bold leading-[1.08]">Hansı peşə sənə uyğundur?</h1>
            <p className="mt-3 max-w-[560px] text-[14.5px] leading-relaxed text-white/50">
              Neft-qaz sahəsinin əsas peşələri: maaş aralıqları, bacarıqlar, proqramlar və karyera yolları. Axtar, müqayisə et, bacarıqlarını işarələ və uyğunluğunu gör.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button onClick={() => setQuizOpen(true)} className="ld-btn ld-btn-primary px-5 py-3 text-[14px]">
              <Compass size={17} /> Mənə uyğun peşəni tap
            </button>
            <button
              onClick={() => { setCompare((v) => !v); setPicked([]); }}
              className={`ld-btn px-5 py-3 text-[14px] ${compare ? "border border-[#00D4FF]/60 bg-[#00D4FF]/12 text-[#00D4FF]" : "ld-btn-ghost !font-semibold"}`}
              aria-pressed={compare}
            >
              <Scale size={16} /> {compare ? "Müqayisə: açıq" : "Müqayisə et"}
            </button>
          </div>
        </div>

        {/* Alətlər paneli */}
        <div className="ld-fade-up mb-5 space-y-3" style={{ animationDelay: "60ms" }}>
          <div className="flex flex-wrap gap-3">
            <div className="relative min-w-[220px] flex-1">
              <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/35" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Peşə, bacarıq və ya proqram axtar (məs. Petrel)" className="ld-input !pl-10" aria-label="Axtar" />
            </div>
            <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="ld-input !w-auto cursor-pointer pr-8" aria-label="Sırala">
              <option value="default">Standart sıra</option>
              <option value="salary">Maaşa görə (yüksək → aşağı)</option>
              <option value="az">A–Z</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <FilterChip active={!dept && !onlyFav} onClick={() => { setDept(null); setOnlyFav(false); }}>Hamısı</FilterChip>
            {(Object.keys(DEPT) as Department[]).map((d) => (
              <FilterChip key={d} active={dept === d} color={DEPT[d].color} onClick={() => setDept(dept === d ? null : d)}>{DEPT[d].label}</FilterChip>
            ))}
            <FilterChip active={onlyFav} color="#FBBF24" onClick={() => setOnlyFav((v) => !v)}>
              <Star size={12} className="mr-1 inline -mt-0.5" fill={onlyFav ? "currentColor" : "none"} />Seçilmişlər · {favs.length}
            </FilterChip>
            {anySkill && (
              <button
                onClick={() => { if (confirm("Bütün bacarıq işarələri silinsin?")) setMySkills({}); }}
                className="ml-auto flex items-center gap-1.5 text-[12px] text-white/35 transition hover:text-[#F87171]"
              >
                <RotateCcw size={12} /> Bacarıqları sıfırla
              </button>
            )}
          </div>
        </div>

        {/* Peşə kartları */}
        {list.length === 0 ? (
          <div className="ld-glass rounded-2xl px-6 py-14 text-center">
            <p className="text-white/55">Uyğun peşə tapılmadı.</p>
            <button onClick={() => { setQuery(""); setDept(null); setOnlyFav(false); }} className="ld-btn ld-btn-ghost mt-4 px-4 py-2 text-[13px] !font-semibold">Filtrləri təmizlə</button>
          </div>
        ) : (
          <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {list.map((r, i) => {
              const c = DEPT[r.dept].color;
              const isActive = r.id === activeId;
              const isPicked = picked.includes(r.id);
              const m = matchOf(r);
              return (
                <div
                  key={r.id}
                  className="ld-fade-up relative"
                  style={{ animationDelay: `${Math.min(i, 8) * 40 + 100}ms` }}
                >
                  <button
                    onClick={() => (compare ? togglePick(r.id) : select(r.id))}
                    className={`ld-card ld-card-hover ld-focus group relative h-full w-full overflow-hidden rounded-2xl p-4 text-left ${isActive && !compare ? "!border-[var(--ld-accent)] bg-white/[0.045]" : ""} ${isPicked ? "!border-[#00D4FF] bg-[#00D4FF]/[0.06]" : ""}`}
                    style={{ ["--ld-accent" as string]: c }}
                    aria-pressed={compare ? isPicked : isActive}
                  >
                    <div className="mb-3 flex items-start justify-between">
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl font-mono text-[1.35rem]" style={{ background: `${c}16`, color: c }}>{r.icon}</span>
                      {compare && (
                        <span className={`flex h-5 w-5 items-center justify-center rounded-md border ${isPicked ? "border-[#00D4FF] bg-[#00D4FF] text-[#06232C]" : "border-white/25"}`}>
                          {isPicked && <Check size={13} strokeWidth={3} />}
                        </span>
                      )}
                    </div>
                    <p className="text-[14px] font-semibold leading-tight">{r.title}</p>
                    <p className="mt-1 text-[11.5px]" style={{ color: c }}>{DEPT[r.dept].label}</p>
                    <div className="relative mt-3 h-1.5 rounded-full bg-white/[0.07]">
                      <div className="absolute h-full rounded-full" style={{ left: `${pctOf(r.minK)}%`, width: `${pctOf(r.maxK) - pctOf(r.minK)}%`, background: c }} />
                    </div>
                    <p className="mt-2 text-[12px] text-white/45">${r.minK}–{r.maxK}k / il</p>
                    {anySkill && m > 0 && (
                      <span className="absolute bottom-3 right-3 rounded-full px-2 py-0.5 text-[10.5px] font-bold" style={{ background: `${c}20`, color: c }}>{m}% uyğun</span>
                    )}
                  </button>
                  {!compare && (
                    <button
                      onClick={() => toggleFav(r.id)}
                      className={`absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full transition hover:bg-white/10 ${favs.includes(r.id) ? "text-[#FBBF24]" : "text-white/25 hover:text-white/70"}`}
                      aria-label={favs.includes(r.id) ? "Seçilmişlərdən çıxar" : "Seçilmişlərə əlavə et"}
                      aria-pressed={favs.includes(r.id)}
                    >
                      <Star size={15} fill={favs.includes(r.id) ? "currentColor" : "none"} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Müqayisə cədvəli */}
        {compare && (
          <section className="ld-glass ld-pop mb-8 overflow-hidden rounded-3xl">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <Scale size={17} className="text-[#00D4FF]" />
                <h2 className="text-[15px] font-bold">Peşə müqayisəsi</h2>
              </div>
              <span className="text-[12px] text-white/40">{pickedRoles.length}/3 seçilib</span>
            </div>
            {pickedRoles.length < 2 ? (
              <p className="px-5 py-10 text-center text-[13.5px] text-white/45">Müqayisə üçün yuxarıdan ən azı 2 peşə seç (maksimum 3).</p>
            ) : (
              <div className="ld-scroll overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-white/[0.06] text-white/40">
                      <th className="w-[130px] px-5 py-3 font-medium" />
                      {pickedRoles.map((r) => (
                        <th key={r.id} className="px-4 py-3 font-semibold" style={{ color: DEPT[r.dept].color }}>{r.icon} {r.title}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="[&_td]:px-4 [&_td]:py-3.5 [&_td]:align-top [&_th]:px-5 [&_th]:py-3.5 [&_th]:align-top [&_tr]:border-b [&_tr]:border-white/[0.05] last:[&_tr]:border-0">
                    <tr><th className="font-medium text-white/40">İstiqamət</th>{pickedRoles.map((r) => <td key={r.id}>{r.dept}</td>)}</tr>
                    <tr><th className="font-medium text-white/40">Maaş (USD/il)</th>{pickedRoles.map((r) => <td key={r.id} className="font-semibold">${r.minK}k – ${r.maxK}k</td>)}</tr>
                    <tr><th className="font-medium text-white/40">Bacarıqlar</th>{pickedRoles.map((r) => (
                      <td key={r.id}><div className="flex flex-wrap gap-1.5">{r.skills.map((s) => <span key={s} className="rounded-full border border-white/[0.1] px-2 py-0.5 text-[11.5px] text-white/70">{s}</span>)}</div></td>
                    ))}</tr>
                    <tr><th className="font-medium text-white/40">Proqramlar</th>{pickedRoles.map((r) => (
                      <td key={r.id}>{r.software.join(", ")}</td>
                    ))}</tr>
                    <tr><th className="font-medium text-white/40">Karyera pilləsi</th>{pickedRoles.map((r) => (
                      <td key={r.id} className="text-white/70">{r.career[0].split(" → ")[0]} → {r.career[r.career.length - 1].split(" → ")[0]}</td>
                    ))}</tr>
                    <tr><th className="font-medium text-white/40" /> {pickedRoles.map((r) => (
                      <td key={r.id}><button onClick={() => { setCompare(false); select(r.id); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="flex items-center gap-1 text-[12.5px] font-semibold text-[#00D4FF] hover:underline">Ətraflı <ArrowRight size={13} /></button></td>
                    ))}</tr>
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Detal paneli */}
        {!compare && (
          <section className="ld-glass relative overflow-hidden rounded-3xl" key={active.id}>
            <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full blur-3xl" style={{ background: `${activeColor}18` }} />
            <div className="relative flex flex-wrap items-start gap-4 border-b border-white/[0.06] p-6 sm:p-7">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl font-mono text-[1.9rem]" style={{ background: `${activeColor}16`, color: activeColor }}>{active.icon}</span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-[1.45rem] font-bold">{active.title}</h2>
                  <span className="rounded-full px-2.5 py-1 text-[11px] font-semibold" style={{ background: `${activeColor}18`, color: activeColor }}>{DEPT[active.dept].label}</span>
                </div>
                <p className="mt-1.5 text-[14px] leading-relaxed text-white/55">{active.description}</p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => toggleFav(active.id)} className={`flex h-10 items-center gap-1.5 rounded-xl border px-3 text-[12.5px] font-semibold transition ${favs.includes(active.id) ? "border-[#FBBF24]/50 bg-[#FBBF24]/10 text-[#FBBF24]" : "border-white/[0.1] text-white/60 hover:text-white"}`}>
                  <Star size={14} fill={favs.includes(active.id) ? "currentColor" : "none"} /> {favs.includes(active.id) ? "Seçilib" : "Seç"}
                </button>
                <button onClick={copyLink} className="flex h-10 items-center gap-1.5 rounded-xl border border-white/[0.1] px-3 text-[12.5px] font-semibold text-white/60 transition hover:text-white">
                  {copied ? <><Check size={14} className="text-[#34D399]" /> Kopyalandı</> : <><Link2 size={14} /> Link</>}
                </button>
              </div>
            </div>

            {/* tablar */}
            <div className="relative flex gap-1 overflow-x-auto border-b border-white/[0.06] px-4 ld-scroll" role="tablist">
              {([["overview", "Baxış"], ["skills", "Bacarıqlar"], ["career", "Karyera yolu"], ["learn", "Öyrən"]] as [Tab, string][]).map(([k, label]) => (
                <button
                  key={k}
                  role="tab"
                  aria-selected={tab === k}
                  onClick={() => setTab(k)}
                  className={`relative shrink-0 px-4 py-3.5 text-[13.5px] font-semibold transition-colors ${tab === k ? "text-white" : "text-white/45 hover:text-white/80"}`}
                >
                  {label}
                  {tab === k && <span className="absolute inset-x-3 bottom-0 h-[2.5px] rounded-t" style={{ background: activeColor }} />}
                </button>
              ))}
            </div>

            <div className="relative p-6 sm:p-7">
              {tab === "overview" && (
                <div className="grid gap-8 md:grid-cols-2">
                  <div>
                    <p className="ld-eyebrow mb-3" style={{ ["--ld-accent" as string]: activeColor }}>Maaş (USD / il)</p>
                    <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-5">
                      <p className="ld-heading text-[1.9rem] font-bold">${active.minK},000 – ${active.maxK},000</p>
                      <div className="relative mt-5 h-2.5 rounded-full bg-white/[0.07]">
                        <div className="absolute h-full rounded-full" style={{ left: `${pctOf(active.minK)}%`, width: `${pctOf(active.maxK) - pctOf(active.minK)}%`, background: `linear-gradient(90deg, ${activeColor}80, ${activeColor})` }} />
                      </div>
                      <div className="mt-1.5 flex justify-between text-[10.5px] text-white/30"><span>${GLOBAL_MIN}k</span><span>bütün peşələrin aralığı</span><span>${GLOBAL_MAX}k</span></div>
                      <p className="mt-3 text-[12px] text-white/40">Beynəlxalq ortalama · təcrübəyə görə dəyişir</p>
                    </div>
                  </div>
                  <div className="space-y-6">
                    <div>
                      <p className="ld-eyebrow mb-3" style={{ ["--ld-accent" as string]: "#FBBF24" }}>Proqramlar</p>
                      <div className="flex flex-wrap gap-2">
                        {active.software.map((s) => (
                          <button key={s} onClick={() => setQuery(s)} className="rounded-full border border-[#FBBF24]/30 bg-[#FBBF24]/[0.06] px-3 py-1.5 text-[12.5px] font-medium text-[#FBBF24] transition hover:bg-[#FBBF24]/15" title={`“${s}” işlədən peşələri göstər`}>{s}</button>
                        ))}
                      </div>
                      <p className="mt-2 text-[11.5px] text-white/30">Proqrama toxun, onu işlədən bütün peşələri filtrlə.</p>
                    </div>
                    <div>
                      <p className="ld-eyebrow mb-3" style={{ ["--ld-accent" as string]: activeColor }}>Əsas bacarıqlar</p>
                      <div className="flex flex-wrap gap-2">
                        {active.skills.map((s) => <span key={s} className="rounded-full border border-white/[0.1] px-3 py-1.5 text-[12.5px] text-white/75">{s}</span>)}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {tab === "skills" && (
                <div className="grid gap-8 md:grid-cols-[1.2fr_0.8fr]">
                  <div>
                    <p className="ld-eyebrow mb-1" style={{ ["--ld-accent" as string]: activeColor }}>Bacarıq yoxlaması</p>
                    <p className="mb-4 text-[13px] text-white/45">Bildiyin bacarıqları işarələ. Seçimin bu cihazda saxlanır.</p>
                    <div className="space-y-2">
                      {active.skills.map((s) => {
                        const on = (mySkills[active.id] ?? []).includes(s);
                        return (
                          <button
                            key={s}
                            onClick={() => toggleSkill(active.id, s)}
                            aria-pressed={on}
                            className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-[14px] transition ${on ? "border-[var(--c)] bg-[var(--c)]/10" : "border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05]"}`}
                            style={{ ["--c" as string]: activeColor }}
                          >
                            <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${on ? "border-transparent text-[#06101C]" : "border-white/25"}`} style={on ? { background: activeColor } : undefined}>
                              {on && <Check size={13} strokeWidth={3} />}
                            </span>
                            <span className={on ? "font-semibold" : "text-white/75"}>{s}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.07] bg-white/[0.03] p-6 text-center">
                    <Ring value={matchOf(active)} color={activeColor} />
                    <p className="mt-4 text-[14px] font-semibold">
                      {matchOf(active) === 100 ? "Bütün əsas bacarıqlar səndədir" : matchOf(active) >= 50 ? "Yaxşı başlanğıc" : "Öyrənməyə yer var"}
                    </p>
                    <p className="mt-1 text-[12.5px] text-white/40">{(mySkills[active.id] ?? []).length}/{active.skills.length} bacarıq</p>
                    <button onClick={() => setTab("learn")} className="ld-btn ld-btn-ghost mt-5 px-4 py-2.5 text-[13px] !font-semibold">Çatışmayanı öyrən <ArrowRight size={14} /></button>
                  </div>
                </div>
              )}

              {tab === "career" && (
                <div className="max-w-[560px]">
                  <p className="ld-eyebrow mb-5" style={{ ["--ld-accent" as string]: activeColor }}>Karyera pillələri</p>
                  <ol>
                    {active.career.map((step, i) => {
                      const [name, dur] = step.split(" → ");
                      const last = i === active.career.length - 1;
                      return (
                        <li key={step} className="flex gap-4">
                          <div className="flex flex-col items-center">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[12px] font-bold" style={{ borderColor: `${activeColor}80`, background: last ? activeColor : `${activeColor}14`, color: last ? "#06101C" : activeColor }}>{i + 1}</span>
                            {!last && <span className="my-1 w-px flex-1" style={{ background: `linear-gradient(${activeColor}60, transparent)` }} />}
                          </div>
                          <div className={`flex-1 pb-6 ${last ? "!pb-0" : ""}`}>
                            <p className={`text-[15px] ${last ? "font-bold" : "font-semibold"}`} style={last ? { color: activeColor } : undefined}>{name}</p>
                            {dur && <p className="mt-0.5 text-[12.5px] text-white/40">{dur}</p>}
                            {last && <p className="mt-0.5 text-[12.5px] text-white/40">Rəhbər və ya ekspert səviyyəsi</p>}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}

              {tab === "learn" && (
                <div className="grid gap-8 md:grid-cols-2">
                  <div>
                    <p className="ld-eyebrow mb-3" style={{ ["--ld-accent" as string]: activeColor }}>Dərslər</p>
                    <div className="space-y-2">
                      {(LEARN[active.id] ?? []).map((l) => (
                        <Link key={l.href} href={l.href} className="group flex items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-3 text-[14px] transition hover:border-white/[0.18] hover:bg-white/[0.05]">
                          {l.label} <ChevronRight size={16} className="text-white/30 transition group-hover:translate-x-0.5 group-hover:text-white/70" />
                        </Link>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="ld-eyebrow mb-3" style={{ ["--ld-accent" as string]: "#00D4FF" }}>Praktika modulları</p>
                    {(MODULES[active.id] ?? []).length === 0 ? (
                      <p className="rounded-xl border border-dashed border-white/[0.12] px-4 py-5 text-[13px] text-white/40">Bu peşə üçün ayrıca simulyator modulu hələ yoxdur. Dərslərlə başla.</p>
                    ) : (
                      <div className="space-y-2">
                        {MODULES[active.id].map((m) => {
                          const soon = !isModuleAvailable(m.id);
                          return soon ? (
                            <div key={m.href} className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-[14px] text-white/40">
                              {m.label} <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[11px]">Tezliklə</span>
                            </div>
                          ) : (
                            <Link key={m.href} href={m.href} className="group flex items-center justify-between rounded-xl border border-[#00D4FF]/25 bg-[#00D4FF]/[0.05] px-4 py-3 text-[14px] font-medium text-[#00D4FF] transition hover:bg-[#00D4FF]/10">
                              {m.label} <ArrowRight size={16} className="transition group-hover:translate-x-0.5" />
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Maaş müqayisə qrafiki */}
        <section className="ld-card mt-8 rounded-3xl p-6 sm:p-7">
          <div className="mb-5 flex items-center gap-2.5">
            <BarChart3 size={17} className="text-[#A78BFA]" />
            <h2 className="text-[15px] font-bold">Maaş aralıqlarının müqayisəsi</h2>
            <span className="ml-auto text-[11.5px] text-white/30">Peşəyə toxun</span>
          </div>
          <div className="space-y-3">
            {sortedBySalary.map((r) => {
              const c = DEPT[r.dept].color;
              return (
                <button key={r.id} onClick={() => { setCompare(false); select(r.id); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="group grid w-full grid-cols-[110px_1fr_88px] items-center gap-3 text-left sm:grid-cols-[170px_1fr_100px]">
                  <span className={`truncate text-[12.5px] sm:text-[13px] ${r.id === activeId ? "font-bold text-white" : "text-white/60 group-hover:text-white"}`}>{r.title}</span>
                  <span className="relative h-3 rounded-full bg-white/[0.06]">
                    <span className="absolute h-full rounded-full transition-all group-hover:brightness-125" style={{ left: `${pctOf(r.minK)}%`, width: `${pctOf(r.maxK) - pctOf(r.minK)}%`, background: `linear-gradient(90deg, ${c}70, ${c})` }} />
                  </span>
                  <span className="text-right text-[11.5px] text-white/45 sm:text-[12px]">${r.minK}–{r.maxK}k</span>
                </button>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-[11.5px] text-white/40">
            {(Object.keys(DEPT) as Department[]).map((d) => (
              <span key={d} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: DEPT[d].color }} />{DEPT[d].label}</span>
            ))}
          </div>
        </section>

        <p className="mt-6 text-center text-[11.5px] text-white/30">
          Maaş məlumatları Glassdoor, LinkedIn Salary (2024) əsasında · SOCAR maaşları fərqli ola bilər
        </p>
      </div>

      {quizOpen && <Quiz onClose={() => setQuizOpen(false)} onOpenRole={(id) => { setQuizOpen(false); setCompare(false); select(id); window.scrollTo({ top: 0, behavior: "smooth" }); }} />}
    </main>
  );
}

/* ───────────── köməkçi komponentlər ───────────── */

function FilterChip({ active, onClick, children, color = "#FF6B2B" }: { active: boolean; onClick: () => void; children: React.ReactNode; color?: string }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className="rounded-full border px-3.5 py-1.5 text-[12.5px] font-semibold transition-all hover:-translate-y-px"
      style={active ? { background: `${color}20`, borderColor: `${color}80`, color } : { background: "rgba(255,255,255,0.03)", borderColor: "rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.6)" }}
    >
      {children}
    </button>
  );
}

function Ring({ value, color }: { value: number; color: string }) {
  const r = 46;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative h-[116px] w-[116px]" role="img" aria-label={`${value}% uyğunluq`}>
      <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90">
        <circle cx="55" cy="55" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="8" />
        <circle cx="55" cy="55" r={r} fill="none" stroke={color} strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} style={{ transition: "stroke-dashoffset .6s ease" }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="ld-heading text-[1.7rem] font-bold leading-none">{value}<span className="text-[0.9rem] text-white/40">%</span></span>
        <span className="mt-0.5 text-[10px] uppercase tracking-wider text-white/35">uyğunluq</span>
      </div>
    </div>
  );
}

function Quiz({ onClose, onOpenRole }: { onClose: () => void; onOpenRole: (id: string) => void }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  const done = step >= QUIZ.length;

  const results = useMemo(() => {
    if (!done) return [];
    const score: Record<string, number> = {};
    answers.forEach((a, qi) => {
      const w = QUIZ[qi].opts[a]?.w ?? {};
      for (const [id, v] of Object.entries(w)) score[id] = (score[id] ?? 0) + (v ?? 0);
    });
    const max = Math.max(1, ...Object.values(score));
    return roles
      .map((r) => ({ role: r, pct: Math.round(((score[r.id] ?? 0) / max) * 100) }))
      .sort((a, b) => b.pct - a.pct)
      .slice(0, 3);
  }, [done, answers]);

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm ld-pop" onClick={onClose}>
      <div className="ld-glass relative w-full max-w-[520px] rounded-3xl bg-[#0D1220] p-6 sm:p-8" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Peşə seçimi testi">
        <button onClick={onClose} className="absolute right-4 top-4 rounded-full p-2 text-white/40 transition hover:bg-white/10 hover:text-white" aria-label="Bağla"><X size={18} /></button>
        {!done ? (
          <>
            <div className="mb-6 flex items-center gap-3">
              <Sparkles size={17} className="text-[#FF6B2B]" />
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.08]"><div className="h-full rounded-full bg-[#FF6B2B] transition-all duration-300" style={{ width: `${(step / QUIZ.length) * 100}%` }} /></div>
              <span className="text-[12px] text-white/40">{step + 1}/{QUIZ.length}</span>
            </div>
            <h2 className="mb-5 pr-6 text-[1.2rem] font-bold leading-snug">{QUIZ[step].q}</h2>
            <div className="space-y-2.5">
              {QUIZ[step].opts.map((o, i) => (
                <button key={o.t} onClick={() => { setAnswers((a) => [...a, i]); setStep((s) => s + 1); }} className="group flex w-full items-center justify-between rounded-xl border border-white/[0.09] bg-white/[0.03] px-4 py-3.5 text-left text-[14px] transition hover:border-[#FF6B2B]/50 hover:bg-[#FF6B2B]/[0.07]">
                  {o.t} <ChevronRight size={16} className="shrink-0 text-white/25 transition group-hover:translate-x-0.5 group-hover:text-[#FF6B2B]" />
                </button>
              ))}
            </div>
            {step > 0 && <button onClick={() => { setStep((s) => s - 1); setAnswers((a) => a.slice(0, -1)); }} className="mt-5 text-[12.5px] text-white/40 transition hover:text-white">← Geri</button>}
          </>
        ) : (
          <>
            <p className="ld-eyebrow mb-2">Nəticə</p>
            <h2 className="mb-1 pr-6 text-[1.3rem] font-bold">Sənə ən uyğun peşələr</h2>
            <p className="mb-5 text-[13px] text-white/45">Bu, sadə marağ testidir və yalnız istiqamət göstərir.</p>
            <div className="space-y-2.5">
              {results.map(({ role, pct }, i) => {
                const c = DEPT[role.dept].color;
                return (
                  <button key={role.id} onClick={() => onOpenRole(role.id)} className="group flex w-full items-center gap-4 rounded-2xl border border-white/[0.09] bg-white/[0.03] p-4 text-left transition hover:border-white/[0.22] hover:bg-white/[0.06]">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl font-mono text-[1.4rem]" style={{ background: `${c}18`, color: c }}>{role.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2"><span className="text-[15px] font-semibold">{role.title}</span>{i === 0 && <span className="rounded-md bg-[#FF6B2B] px-1.5 py-0.5 text-[10px] font-bold text-white">Ən yaxşı</span>}</span>
                      <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-white/[0.08]"><span className="block h-full rounded-full" style={{ width: `${pct}%`, background: c }} /></span>
                    </span>
                    <span className="ld-heading text-[1.05rem] font-bold" style={{ color: c }}>{pct}%</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-6 flex justify-between">
              <button onClick={() => { setStep(0); setAnswers([]); }} className="flex items-center gap-1.5 text-[13px] text-white/45 transition hover:text-white"><RotateCcw size={13} /> Yenidən</button>
              <button onClick={onClose} className="ld-btn ld-btn-ghost px-4 py-2 text-[13px] !font-semibold">Bağla</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
