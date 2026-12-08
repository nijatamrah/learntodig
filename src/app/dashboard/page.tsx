"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight, ArrowUpRight, BookOpen, BookText, Briefcase, Gamepad2, LayoutGrid, MapPin,
  MessageCircle, MessagesSquare, Play, TrendingDown, TrendingUp, Wrench, Newspaper,
} from "lucide-react";
import { moduleCounts } from "@/lib/modules/registry";
import { createClient } from "@/utils/supabase/client";
import DailyDrill from "@/app/components/DailyDrill";
import { getCompletedLessons, type LessonRow } from "@/lib/tracker/api";
import { TOTAL_LESSONS, TRACKS } from "@/lib/tracker/catalog";
import { useUnreadTotal } from "@/lib/chat/hooks";

type Price = { name: string; price: number; change: number; changePct: number };
type NewsItem = { title: string; link: string; pubDate: string; source: string };

const SAFE_LINK = /^https?:\/\//i;

function timeAgo(pubDate: string): string {
  const t = new Date(pubDate).getTime();
  if (!t) return "";
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (m < 60) return `${Math.max(1, m)} dəq əvvəl`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} saat əvvəl`;
  return `${Math.round(h / 24)} gün əvvəl`;
}

export default function DashboardPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [user, setUser] = useState<{ id: string; name: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [prices, setPrices] = useState<Price[] | null>(null);
  const [news, setNews] = useState<NewsItem[] | null>(null);
  const [lessons, setLessons] = useState<LessonRow[] | null>(null);

  const unread = useUnreadTotal(supabase, user?.id ?? null);
  const mods = moduleCounts();

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push("/login"); return; }
      const name = user.user_metadata?.display_name || user.user_metadata?.full_name || user.email?.split("@")[0] || "İstifadəçi";
      setUser({ id: user.id, name });
      setLoading(false);
    })();
  }, [supabase, router]);

  // Real məlumatlar (yüklənməsə bölmə gizlədilir, saxta rəqəm göstərilmir)
  useEffect(() => {
    if (!user) return;
    let alive = true;
    fetch("/api/prices").then((r) => r.json()).then((d) => alive && setPrices(d.prices ?? [])).catch(() => alive && setPrices([]));
    fetch("/api/news").then((r) => r.json()).then((d) => alive && setNews((d.items ?? []).slice(0, 4))).catch(() => alive && setNews([]));
    getCompletedLessons().then((l) => alive && setLessons(l)).catch(() => alive && setLessons([]));
    return () => { alive = false; };
  }, [user]);

  const progress = useMemo(() => {
    const done = new Set((lessons ?? []).map((l) => `${l.track}/${l.lesson}`));
    const perTrack = TRACKS.map((t) => {
      const completed = t.lessons.filter((l) => done.has(`${t.slug}/${l.slug}`)).length;
      return { track: t, completed, next: t.lessons.find((l) => !done.has(`${t.slug}/${l.slug}`)) };
    });
    const total = perTrack.reduce((a, p) => a + p.completed, 0);
    // Ən çox irəliləyiş olan, bitməmiş mövzudan davam et; heç nə yoxdursa ilk mövzu
    const resume = [...perTrack].filter((p) => p.next).sort((a, b) => b.completed - a.completed)[0];
    return { perTrack, total, resume };
  }, [lessons]);

  if (loading) {
    return (
      <div className="ld-page flex min-h-[calc(100dvh-4rem)] items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#FF6B2B] border-t-transparent" />
      </div>
    );
  }

  const hour = new Date().getHours();
  const greeting = hour < 5 ? "Salam" : hour < 12 ? "Sabahın xeyir" : hour < 18 ? "Günün xeyir" : "Axşamın xeyir";
  const firstName = user?.name.split(" ")[0] || "";
  const pct = TOTAL_LESSONS ? Math.round((progress.total / TOTAL_LESSONS) * 100) : 0;

  const quick = [
    { t: "Dərslər", d: "5 mövzu, quiz və AI chat", i: BookOpen, c: "#FF6B2B", href: "/learn", tag: `${TOTAL_LESSONS} dərs` },
    { t: "Modullar", d: "LAS, IPR, Eclipse simulyatorları", i: LayoutGrid, c: "#00D4FF", href: "/modules", tag: `${mods.available} aktiv` },
    { t: "Yataqlar", d: "Günəşli, ACG, Çıraq: xəritə və tarix", i: MapPin, c: "#34D399", href: "/azerbaijan-fields", tag: "İnteraktiv" },
    { t: "Karyera xəritəsi", d: "Vəzifələr, bacarıqlar, maaşlar", i: Briefcase, c: "#A78BFA", href: "/industry-map", tag: "Xəritə" },
    { t: "Avadanlıqlar", d: "BOP, derrick, mud sistemi", i: Wrench, c: "#FBBF24", href: "/equipment", tag: "Kataloq" },
    { t: "Bilik oyunu", d: "Quiz ilə özünü yoxla", i: Gamepad2, c: "#F87171", href: "/game", tag: "Oyna" },
  ];

  return (
    <main className="ld-page relative min-h-[calc(100dvh-4rem)] overflow-hidden pb-20">
      <div className="ld-aurora pointer-events-none absolute inset-x-0 top-0 h-[520px] opacity-80" />

      {/* Bazar zolağı (yalnız real data gələndə) */}
      {prices && prices.length > 0 && (
        <div className="relative border-b border-white/[0.05] bg-[#060A14]/80 backdrop-blur">
          <div className="mx-auto flex max-w-[1120px] items-center gap-6 overflow-x-auto px-5 py-2.5 ld-scroll">
            <span className="flex shrink-0 items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-white/35">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#34D399]" /> Bazar
            </span>
            {prices.map((p) => {
              const up = p.change >= 0;
              return (
                <div key={p.name} className="flex shrink-0 items-center gap-2 text-[12.5px]">
                  <span className="text-white/50">{p.name}</span>
                  <span className="ld-heading font-bold">${p.price.toFixed(2)}</span>
                  <span className={`flex items-center gap-0.5 font-semibold ${up ? "text-[#34D399]" : "text-[#F87171]"}`}>
                    {up ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                    {up ? "+" : ""}{p.changePct.toFixed(2)}%
                  </span>
                </div>
              );
            })}
            <Link href="/news" className="ml-auto shrink-0 text-[11.5px] text-white/35 transition-colors hover:text-[#00D4FF]">Xəbərlər →</Link>
          </div>
        </div>
      )}

      <div className="relative mx-auto max-w-[1120px] px-5 pt-10">
        {/* Salamlama */}
        <div className="ld-fade-up mb-9 flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="text-[13.5px] text-white/45">{greeting},</p>
            <h1 className="mt-1 text-[clamp(2rem,4.5vw,3rem)] font-bold leading-[1.05]">
              {firstName} <span className="ld-gradient-text">⛏</span>
            </h1>
            <p className="mt-2 text-[14px] text-white/45">Bu gün nə öyrənəcəksən?</p>
          </div>
        </div>

        {/* Davam et + Progress */}
        <section className="ld-fade-up mb-6 grid gap-4 lg:grid-cols-[1.4fr_1fr]" style={{ animationDelay: "70ms" }}>
          <div className="ld-glass relative overflow-hidden rounded-3xl p-6 sm:p-7">
            <div className="pointer-events-none absolute -right-12 -top-12 h-52 w-52 rounded-full bg-[#FF6B2B]/12 blur-3xl" />
            <p className="ld-eyebrow mb-3">{progress.total > 0 ? "Davam et" : "Başla"}</p>
            {lessons === null ? (
              <div className="space-y-3"><div className="h-6 w-2/3 animate-pulse rounded bg-white/10" /><div className="h-4 w-1/3 animate-pulse rounded bg-white/10" /></div>
            ) : progress.resume?.next ? (
              <>
                <p className="text-[12.5px] text-white/45">{progress.resume.track.icon} {progress.resume.track.name} · {progress.resume.completed}/{progress.resume.track.lessons.length} dərs</p>
                <h2 className="mt-1.5 text-[clamp(1.2rem,2.6vw,1.6rem)] font-bold leading-snug">{progress.resume.next.title}</h2>
                <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                  <div className="h-full rounded-full transition-all duration-700" style={{ width: `${(progress.resume.completed / progress.resume.track.lessons.length) * 100}%`, background: progress.resume.track.color }} />
                </div>
                <Link href={`/learn/${progress.resume.track.slug}/${progress.resume.next.slug}`} className="ld-btn ld-btn-primary mt-6 px-6 py-3 text-[14px]">
                  <Play size={15} fill="currentColor" /> {progress.total > 0 ? "Dərsə davam et" : "İlk dərsə başla"}
                </Link>
              </>
            ) : (
              <>
                <h2 className="text-[1.5rem] font-bold">Bütün dərsləri bitirmisən 🎉</h2>
                <p className="mt-2 text-[14px] text-white/50">Simulyatorlarda öyrəndiklərini tətbiq et.</p>
                <Link href="/modules" className="ld-btn ld-btn-primary mt-6 px-6 py-3 text-[14px]">Modullara keç <ArrowRight size={16} /></Link>
              </>
            )}
          </div>

          <Link href="/progress" className="ld-card ld-card-hover ld-focus group rounded-3xl p-6 sm:p-7" style={{ ["--ld-accent" as string]: "#34D399" }}>
            <div className="mb-5 flex items-center justify-between">
              <p className="ld-eyebrow" style={{ ["--ld-accent" as string]: "#34D399" }}>Progressim</p>
              <ArrowUpRight size={17} className="text-white/25 transition-all group-hover:text-[#34D399]" />
            </div>
            <div className="flex items-end gap-2">
              <span className="ld-heading text-[2.6rem] font-bold leading-none">{lessons === null ? "–" : pct}</span>
              <span className="mb-1 text-[1.1rem] text-white/35">%</span>
              <span className="mb-1.5 ml-auto text-[12.5px] text-white/40">{progress.total}/{TOTAL_LESSONS} dərs</span>
            </div>
            <div className="mt-5 space-y-2.5">
              {progress.perTrack.map((p) => (
                <div key={p.track.slug} className="flex items-center gap-3">
                  <span className="w-[96px] shrink-0 truncate text-[11.5px] text-white/45">{p.track.name}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.07]">
                    <div className="h-full rounded-full transition-all duration-700" style={{ width: `${(p.completed / p.track.lessons.length) * 100}%`, background: p.track.color }} />
                  </div>
                </div>
              ))}
            </div>
          </Link>
        </section>

        {/* Gündəlik + sürətli keçid */}
        <section className="ld-fade-up mb-6 grid gap-6 lg:grid-cols-3" style={{ animationDelay: "130ms" }}>
          <div className="lg:col-span-1"><DailyDrill /></div>
          <div className="lg:col-span-2">
            <p className="ld-eyebrow mb-4">Sürətli keçid</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {quick.map((q) => (
                <Link key={q.t} href={q.href} className="ld-card ld-card-hover ld-focus group h-full rounded-2xl p-4" style={{ ["--ld-accent" as string]: q.c }}>
                  <div className="mb-3 flex items-start justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: `${q.c}15`, color: q.c }}><q.i size={19} /></div>
                    <span className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold" style={{ background: `${q.c}15`, color: q.c }}>{q.tag}</span>
                  </div>
                  <h3 className="text-[0.92rem] font-semibold">{q.t}</h3>
                  <p className="mt-1 text-[0.78rem] leading-relaxed text-white/40">{q.d}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Xəbərlər + icma + lüğət */}
        <section className="ld-fade-up grid gap-6 lg:grid-cols-3" style={{ animationDelay: "190ms" }}>
          <div className="ld-card self-start rounded-3xl p-6 lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Newspaper size={15} className="text-[#00D4FF]" />
                <span className="ld-eyebrow" style={{ ["--ld-accent" as string]: "#00D4FF" }}>Son xəbərlər</span>
              </div>
              <Link href="/news" className="text-[12px] text-white/35 transition-colors hover:text-[#00D4FF]">Hamısı →</Link>
            </div>
            {news === null ? (
              <div className="space-y-4">{[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-lg bg-white/[0.05]" />)}</div>
            ) : news.length === 0 ? (
              <p className="py-8 text-center text-[13px] text-white/35">Xəbərlər hazırda yüklənmir. <Link href="/news" className="text-[#00D4FF] underline-offset-2 hover:underline">Xəbərlər səhifəsinə bax</Link>.</p>
            ) : (
              <ul>
                {news.map((n, i) => (
                  <li key={i} className="border-b border-white/[0.05] last:border-0">
                    <a
                      href={SAFE_LINK.test(n.link) ? n.link : "/news"}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="group flex items-start gap-3 py-3.5"
                    >
                      <span className="mt-0.5 shrink-0 rounded-md bg-[#00D4FF]/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#00D4FF]">{n.source}</span>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-[13.5px] leading-snug text-white/80 transition-colors group-hover:text-white">{n.title}</p>
                        <p className="mt-1 text-[11.5px] text-white/30">{timeAgo(n.pubDate)}</p>
                      </div>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-4">
            <Link href="/messages" className="ld-card ld-card-hover ld-focus group block rounded-3xl p-5" style={{ ["--ld-accent" as string]: "#00D4FF" }}>
              <div className="mb-3 flex items-start justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00D4FF]/12 text-[#00D4FF]"><MessageCircle size={19} /></div>
                {unread > 0 && <span className="rounded-full bg-[#FF6B2B] px-2 py-0.5 text-[11px] font-bold text-white">{unread} yeni</span>}
              </div>
              <h3 className="text-[0.95rem] font-semibold">Mesajlar</h3>
              <p className="mt-1 text-[0.8rem] text-white/40">{unread > 0 ? "Cavab gözləyən mesajların var" : "Həmkarlarla yaz, şəkil və sxem paylaş"}</p>
            </Link>
            <Link href="/debates" className="ld-card ld-card-hover ld-focus group block rounded-3xl p-5" style={{ ["--ld-accent" as string]: "#A78BFA" }}>
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#A78BFA]/12 text-[#A78BFA]"><MessagesSquare size={19} /></div>
              <h3 className="text-[0.95rem] font-semibold">Debat otaqları</h3>
              <p className="mt-1 text-[0.8rem] text-white/40">Mövzu seç, qoşul, fikrini bölüş</p>
            </Link>
            <button
              onClick={() => window.dispatchEvent(new CustomEvent("open-glossary"))}
              className="ld-card ld-card-hover ld-focus group block w-full rounded-3xl p-5 text-left"
              style={{ ["--ld-accent" as string]: "#FF6B2B" }}
            >
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF6B2B]/12 text-[#FF6B2B]"><BookText size={19} /></div>
              <h3 className="text-[0.95rem] font-semibold">Terminoloji lüğət</h3>
              <p className="mt-1 text-[0.8rem] text-white/40">400+ neft-qaz termini, Azərbaycan dilində</p>
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
