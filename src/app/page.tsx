"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight, Bot, BookOpen, Briefcase, CheckCheck, Gamepad2, Layers, Map as MapIcon,
  MessagesSquare, Newspaper, Sparkles, Wrench, BookText, Menu, X, ImageIcon, Users,
} from "lucide-react";
import { moduleCounts } from "@/lib/modules/registry";
import { createClient } from "@/utils/supabase/client";

/* ───────────── kiçik köməkçilər ───────────── */

function Reveal({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") { setShown(true); return; }
    const io = new IntersectionObserver(
      (entries) => { if (entries[0].isIntersecting) { setShown(true); io.disconnect(); } },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      className={`transition-all duration-700 ease-out motion-reduce:translate-y-0 motion-reduce:opacity-100 motion-reduce:transition-none ${shown ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width={size} height={size} aria-hidden="true">
      <defs>
        <linearGradient id="lpGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FF6B2B" />
          <stop offset="100%" stopColor="#FF8F5C" />
        </linearGradient>
      </defs>
      <polygon points="100,18 68,105 132,105" fill="url(#lpGrad)" opacity="0.95" />
      <polygon points="68,105 28,175 100,128" fill="url(#lpGrad)" opacity="0.8" />
      <polygon points="132,105 100,128 172,175" fill="url(#lpGrad)" opacity="0.8" />
      <polygon points="100,128 68,105 100,92 132,105" fill="#0A0F1E" />
      <text x="96" y="90" fontFamily="'Arial Black', Arial, sans-serif" fontWeight="900" fontSize="36" fill="#FFFFFF" textAnchor="middle" dominantBaseline="middle">L</text>
      <text x="100" y="150" fontFamily="'Arial Black', Arial, sans-serif" fontWeight="900" fontSize="28" fill="#FF6B2B" textAnchor="middle" dominantBaseline="middle">D</text>
    </svg>
  );
}

/** Well-log qrafiki üçün deterministik əyrilər (SSR/CSR eyni nəticə verir). */
function curvePath(fn: (d: number) => number, x0: number, w: number, steps = 90, h = 300, top = 14): string {
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = x0 + Math.min(1, Math.max(0, fn(t))) * w;
    const y = top + t * h;
    d += `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)} `;
  }
  return d;
}
const shaleness = (t: number) => 0.5 + 0.28 * Math.sin(t * 17) + 0.16 * Math.sin(t * 41 + 1) + (t > 0.42 && t < 0.62 ? -0.3 : 0) + (t > 0.78 && t < 0.88 ? -0.22 : 0);

function WellLogMock() {
  const gr = curvePath(shaleness, 14, 70);
  const res = curvePath((t) => 0.25 + 0.5 * (1 - shaleness(t)) ** 1.5 + 0.06 * Math.sin(t * 33), 106, 70);
  const den = curvePath((t) => 0.55 - 0.25 * (1 - shaleness(t)) + 0.05 * Math.sin(t * 29 + 2), 198, 70);
  const neu = curvePath((t) => 0.42 + 0.3 * shaleness(t) - 0.12 + 0.05 * Math.sin(t * 23), 198, 70);
  return (
    <svg viewBox="0 0 290 330" className="h-full w-full" role="img" aria-label="Nümunə well log qrafiki: GR, rezistivlik, sıxlıq və neytron əyriləri">
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x={14 + i * 92} y={14} width={70} height={300} fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.1)" />
          {[1, 2, 3].map((k) => <line key={k} x1={14 + i * 92 + (70 / 4) * k} x2={14 + i * 92 + (70 / 4) * k} y1={14} y2={314} stroke="rgba(255,255,255,0.05)" />)}
        </g>
      ))}
      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => <line key={k} x1={14} x2={268} y1={14 + k * 30} y2={14 + k * 30} stroke="rgba(255,255,255,0.05)" />)}
      <path d={gr} fill="none" stroke="#34D399" strokeWidth={1.8} strokeLinejoin="round" />
      <path d={res} fill="none" stroke="#F87171" strokeWidth={1.8} strokeLinejoin="round" />
      <path d={den} fill="none" stroke="#00D4FF" strokeWidth={1.8} strokeLinejoin="round" />
      <path d={neu} fill="none" stroke="#FBBF24" strokeWidth={1.8} strokeDasharray="4 3" strokeLinejoin="round" />
      <text x={49} y={10} textAnchor="middle" fontSize="8.5" fill="#34D399" fontFamily="Space Grotesk">GR</text>
      <text x={141} y={10} textAnchor="middle" fontSize="8.5" fill="#F87171" fontFamily="Space Grotesk">RES</text>
      <text x={233} y={10} textAnchor="middle" fontSize="8.5" fill="#00D4FF" fontFamily="Space Grotesk">RHOB</text>
    </svg>
  );
}

/** Drilling modulunun sxemi: rig, casing proqramı, bur kəməri, palçıq dövranı (animasiyalı). */
function DrillingMock() {
  const CX = 145;
  // [üst, alt, xarici en] — casing sütunları
  const strings = [
    { top: 62, bot: 100, w: 60, name: "Conductor 20″", ly: 84 },
    { top: 62, bot: 160, w: 46, name: "Surface 13⅜″", ly: 134 },
    { top: 62, bot: 230, w: 34, name: "Intermediate 9⅝″", ly: 200 },
  ];
  const layers = [
    { y: 62, h: 52, c: "#8B6F47", n: "Gil" },
    { y: 114, h: 62, c: "#A78BFA", n: "Qumdaşı" },
    { y: 176, h: 66, c: "#60A5FA", n: "Əhəngdaşı" },
    { y: 242, h: 78, c: "#34D399", n: "Rezervuar" },
  ];
  const truss = [0, 1, 2, 3, 4].map((k) => {
    const y1 = 14 + k * 9.6;
    const y2 = 14 + (k + 1) * 9.6;
    const half = (y: number) => 7 + ((y - 10) / 52) * 31;
    return { y1, y2, a: half(y1), b: half(y2) };
  });
  return (
    <svg viewBox="0 0 290 330" className="h-full w-full" role="img" aria-label="Drilling modulundan quyu sxemi: qazma qurğusu, casing sütunları, bur kəməri və palçıq dövranı">
      <defs>
        <pattern id="ldCement" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="5" height="5" fill="#1B2438" />
          <line x1="0" y1="0" x2="0" y2="5" stroke="#4B5B7C" strokeWidth="1.4" />
        </pattern>
      </defs>

      {/* formasiyalar */}
      {layers.map((l) => (
        <g key={l.n}>
          <rect x={0} y={l.y} width={290} height={l.h} fill={l.c} opacity={0.13} />
          <line x1={0} x2={290} y1={l.y} y2={l.y} stroke={l.c} opacity={0.35} strokeWidth={0.8} />
          <text x={8} y={l.y + 12} fontSize="7.5" fill={l.c} opacity={0.85} fontFamily="Space Grotesk">{l.n}</text>
        </g>
      ))}
      <line x1={0} x2={290} y1={62} y2={62} stroke="rgba(255,255,255,0.35)" strokeWidth={1.2} />

      {/* derrick */}
      <g stroke="rgba(255,255,255,0.45)" strokeWidth={1} fill="none">
        <line x1={CX - 7} y1={10} x2={CX - 38} y2={62} />
        <line x1={CX + 7} y1={10} x2={CX + 38} y2={62} />
        {truss.map((t, i) => (
          <g key={i} strokeWidth={0.7} opacity={0.7}>
            <line x1={CX - t.a} y1={t.y1} x2={CX + t.b} y2={t.y2} />
            <line x1={CX + t.a} y1={t.y1} x2={CX - t.b} y2={t.y2} />
            <line x1={CX - t.b} y1={t.y2} x2={CX + t.b} y2={t.y2} />
          </g>
        ))}
      </g>
      <rect x={CX - 12} y={6} width={24} height={6} rx={1.5} fill="#FBBF24" />
      <line x1={CX - 4} y1={12} x2={CX - 4} y2={30} stroke="#C8D4E8" strokeWidth={0.8} />
      <line x1={CX + 4} y1={12} x2={CX + 4} y2={30} stroke="#C8D4E8" strokeWidth={0.8} />
      <rect x={CX - 8} y={30} width={16} height={10} rx={2} fill="#FF6B2B" />
      <rect x={CX - 50} y={58} width={100} height={4} fill="#3A4766" />

      {/* palçıq çəni + flowline */}
      <rect x={14} y={46} width={44} height={16} rx={2} fill="#00D4FF" opacity={0.18} stroke="#00D4FF" strokeOpacity={0.6} strokeWidth={0.8} />
      <text x={36} y={42} textAnchor="middle" fontSize="7.5" fill="#00D4FF" fontFamily="Space Grotesk">Mud pit</text>
      <path d={`M${CX + 9} 52 L${CX + 9} 50 L72 50 L72 54 L58 54`} fill="none" stroke="#00D4FF" strokeWidth={1.4} className="ld-flow" opacity={0.9} />

      {/* casing sütunları */}
      {strings.map((st) => (
        <g key={st.name}>
          <rect x={CX - (st.w + 10) / 2} y={st.top} width={st.w + 10} height={st.bot - st.top} fill="url(#ldCement)" />
          <rect x={CX - st.w / 2} y={st.top} width={st.w} height={st.bot - st.top} fill="#9AA7C0" />
          <rect x={CX - st.w / 2 + 3} y={st.top} width={st.w - 6} height={st.bot - st.top} fill="#0A0F1E" />
          <rect x={CX - st.w / 2 - 2} y={st.bot - 3} width={st.w + 4} height={3.5} rx={1} fill="#FBBF24" />
        </g>
      ))}
      {/* açıq quyu */}
      <rect x={CX - 11} y={230} width={22} height={82} fill="#0A0F1E" stroke="#4B5B7C" strokeWidth={1.2} />

      {/* BOP */}
      <rect x={CX - 13} y={46} width={26} height={12} rx={2} fill="#F87171" opacity={0.85} />
      <rect x={CX - 18} y={50} width={36} height={4} rx={1} fill="#F87171" opacity={0.6} />

      {/* palçığın dövranı: borunun içi ↓, annulus ↑ */}
      <path d={`M${CX} 44 L${CX} 306`} stroke="#00D4FF" strokeWidth={1.6} fill="none" className="ld-flow" />
      <path d={`M${CX - 8} 308 L${CX - 8} 66`} stroke="#FF8F5C" strokeWidth={1.4} fill="none" className="ld-flow" />
      <path d={`M${CX + 8} 308 L${CX + 8} 66`} stroke="#FF8F5C" strokeWidth={1.4} fill="none" className="ld-flow" />

      {/* bur kəməri */}
      <rect x={CX - 2.5} y={40} width={5} height={222} fill="#C8D4E8" opacity={0.55} />
      <rect x={CX - 5} y={262} width={10} height={38} rx={1.5} fill="#FF6B2B" />
      <polygon points={`${CX - 8},300 ${CX + 8},300 ${CX + 5},311 ${CX - 5},311`} fill="#FBBF24" />
      <path d={`M${CX - 4} 300 L${CX - 3} 311 M${CX} 300 L${CX} 311 M${CX + 4} 300 L${CX + 3} 311`} stroke="#0A0F1E" strokeWidth={0.8} />

      {/* etiketlər */}
      <g fontFamily="Space Grotesk" fontSize="8" fill="rgba(255,255,255,0.7)">
        {strings.map((st) => (
          <g key={st.name}>
            <line x1={CX + st.w / 2 + 5} y1={st.ly} x2={200} y2={st.ly} stroke="rgba(255,255,255,0.3)" strokeWidth={0.7} />
            <circle cx={CX + st.w / 2 + 5} cy={st.ly} r={1.6} fill="#FBBF24" />
            <text x={203} y={st.ly + 2.8}>{st.name}</text>
          </g>
        ))}
        <line x1={CX + 6} y1={281} x2={200} y2={281} stroke="rgba(255,255,255,0.3)" strokeWidth={0.7} />
        <circle cx={CX + 6} cy={281} r={1.6} fill="#FF6B2B" />
        <text x={203} y={283.8}>BHA</text>
        <line x1={CX + 8} y1={306} x2={200} y2={306} stroke="rgba(255,255,255,0.3)" strokeWidth={0.7} />
        <circle cx={CX + 8} cy={306} r={1.6} fill="#FBBF24" />
        <text x={203} y={308.8}>Bit 8½″</text>
      </g>
    </svg>
  );
}

const NAV = [
  { href: "#yol", label: "Necə işləyir" },
  { href: "#imkanlar", label: "İmkanlar" },
  { href: "#icma", label: "İcma" },
  { href: "#karyera", label: "Karyera" },
];

/* ───────────── səhifə ───────────── */

export default function HomePage() {
  const router = useRouter();
  const supabase = createClient();
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) router.push("/dashboard");
    });
  }, [supabase, router]);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  const mods = moduleCounts();

  return (
    <main className="ld-page -mt-16 overflow-x-hidden">
      {/* ───── HEADER (giriş etməyənlər üçün) ───── */}
      <header className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${scrolled || menu ? "border-b border-white/[0.07] bg-[#080C18]/85 backdrop-blur-xl" : "border-b border-transparent"}`}>
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between px-5">
          <Link href="/" className="flex items-center gap-2.5">
            <Logo size={32} />
            <span className="ld-heading text-[1.1rem] font-bold tracking-tight">Learn<span className="text-[#FF6B2B]">to</span>Dig</span>
          </Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Əsas menyu">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} className="rounded-lg px-3.5 py-2 text-[13.5px] font-medium text-white/60 transition-colors hover:text-white">{n.label}</a>
            ))}
          </nav>
          <div className="hidden items-center gap-3 md:flex">
            <Link href="/login" className="px-3 py-2 text-[13.5px] font-medium text-white/65 transition-colors hover:text-white">Daxil ol</Link>
            <Link href="/register" className="ld-btn ld-btn-primary px-4 py-2 text-[13.5px]">Qeydiyyat</Link>
          </div>
          <button className="-mr-2 p-2 md:hidden" onClick={() => setMenu((v) => !v)} aria-label="Menyu" aria-expanded={menu}>
            {menu ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
        {menu && (
          <div className="space-y-1 border-t border-white/[0.06] px-5 pb-5 pt-3 md:hidden">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} onClick={() => setMenu(false)} className="block rounded-lg px-3 py-2.5 text-[14px] font-medium text-white/75">{n.label}</a>
            ))}
            <div className="flex gap-2 pt-3">
              <Link href="/login" className="ld-btn ld-btn-ghost flex-1 py-2.5 text-[14px] !font-semibold">Daxil ol</Link>
              <Link href="/register" className="ld-btn ld-btn-primary flex-1 py-2.5 text-[14px]">Qeydiyyat</Link>
            </div>
          </div>
        )}
      </header>

      {/* ───── HERO ───── */}
      <section className="relative isolate overflow-hidden pb-20 pt-32 sm:pt-36 lg:pb-28">
        <div className="ld-aurora absolute inset-0 -z-10" />
        <div className="ld-grid absolute inset-0 -z-10" />
        <div className="mx-auto grid max-w-[1120px] items-center gap-12 px-5 lg:grid-cols-[1fr_1.08fr]">
          <div>
            <div className="ld-fade-up mb-7 inline-flex items-center gap-2 rounded-full border border-[#FF6B2B]/25 bg-[#FF6B2B]/[0.08] px-4 py-1.5">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#FF6B2B]" />
              <span className="ld-heading text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FF6B2B]">Petroleum Engineering · Azərbaycan</span>
            </div>
            <h1 className="ld-fade-up text-[clamp(2.5rem,4.6vw,3.7rem)] font-bold leading-[1.04]" style={{ animationDelay: "80ms" }}>
              Neft-qaz sənayesini<br /><span className="ld-gradient-text">içəridən öyrən.</span>
            </h1>
            <p className="ld-fade-up mt-6 max-w-[520px] text-[clamp(1rem,1.8vw,1.15rem)] leading-relaxed text-[#8A9BBD]" style={{ animationDelay: "160ms" }}>
              Dərslər, real simulyatorlar və AI köməkçi bir yerdə. Tələbəsən, mühəndissən, ya sadəcə maraqlanırsan: nəzəriyyədən praktikaya qədər yolunu burada tap.
            </p>
            <div className="ld-fade-up mt-9 flex flex-wrap gap-3" style={{ animationDelay: "240ms" }}>
              <Link href="/register" className="ld-btn ld-btn-primary px-8 py-3.5 text-[15px]">Qazmağa başla <ArrowRight size={17} /></Link>
              <Link href="/learn/well-log" className="ld-btn ld-btn-ghost px-8 py-3.5 text-[15px] !font-semibold">Demo gör</Link>
            </div>
            <dl className="ld-fade-up mt-12 grid max-w-[480px] grid-cols-3 gap-6" style={{ animationDelay: "320ms" }}>
              {[
                { n: String(mods.available), l: "Aktiv modul" },
                { n: "100+", l: "Quiz sualı" },
                { n: "400+", l: "Termin" },
              ].map((s) => (
                <div key={s.l} className="flex flex-col-reverse">
                  <dt className="order-2 mt-1.5 text-[11px] uppercase tracking-wider text-[#5A6A8A]">{s.l}</dt>
                  <dd className="ld-heading text-[1.9rem] font-bold leading-none text-[#00D4FF]">{s.n}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* hero vizualı: Well Log + Drilling sxemi */}
          <div className="ld-fade-up relative mx-auto w-full max-w-[600px]" style={{ animationDelay: "200ms" }}>
            <div className="absolute -inset-8 -z-10 rounded-[2rem] bg-[radial-gradient(ellipse_at_center,rgba(255,107,43,0.18),transparent_65%)]" />
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <div className="ld-glass ld-float overflow-hidden rounded-2xl sm:mt-14">
                <div className="flex items-center gap-2 border-b border-white/[0.06] px-3.5 py-2.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F87171]/70" /><span className="h-2.5 w-2.5 rounded-full bg-[#FBBF24]/70" /><span className="h-2.5 w-2.5 rounded-full bg-[#34D399]/70" />
                  <span className="ld-heading ml-1.5 truncate text-[11.5px] font-semibold text-white/55">Well Log · interaktiv</span>
                </div>
                <div className="h-[250px] p-2.5"><WellLogMock /></div>
                <div className="grid grid-cols-3 divide-x divide-white/[0.06] border-t border-white/[0.06] text-center">
                  {[{ k: "Vsh", v: "0.24", c: "#34D399" }, { k: "φeff", v: "18%", c: "#00D4FF" }, { k: "Sw", v: "0.37", c: "#FBBF24" }].map((m) => (
                    <div key={m.k} className="py-2.5">
                      <p className="text-[10px] uppercase tracking-wider text-white/35">{m.k}</p>
                      <p className="ld-heading text-[14px] font-bold" style={{ color: m.c }}>{m.v}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="ld-glass overflow-hidden rounded-2xl" style={{ animation: "ld-float 7s ease-in-out infinite", animationDelay: "-3s" }}>
                <div className="flex items-center gap-2 border-b border-white/[0.06] px-3.5 py-2.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F87171]/70" /><span className="h-2.5 w-2.5 rounded-full bg-[#FBBF24]/70" /><span className="h-2.5 w-2.5 rounded-full bg-[#34D399]/70" />
                  <span className="ld-heading ml-1.5 truncate text-[11.5px] font-semibold text-white/55">Drilling · quyu sxemi</span>
                </div>
                <div className="h-[290px] p-2.5"><DrillingMock /></div>
                <div className="grid grid-cols-3 divide-x divide-white/[0.06] border-t border-white/[0.06] text-center">
                  {[{ k: "Dərinlik", v: "3 450 m", c: "#FF6B2B" }, { k: "Mud", v: "1.25 sg", c: "#00D4FF" }, { k: "ROP", v: "24 m/s", c: "#34D399" }].map((m) => (
                    <div key={m.k} className="py-2.5">
                      <p className="text-[10px] uppercase tracking-wider text-white/35">{m.k}</p>
                      <p className="ld-heading text-[14px] font-bold" style={{ color: m.c }}>{m.v}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="ld-glass absolute -bottom-14 left-0 hidden items-center gap-2.5 rounded-xl px-3.5 py-2.5 sm:flex" style={{ animation: "ld-float 7s ease-in-out infinite", animationDelay: "-2s" }}>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#00D4FF]/15 text-[#00D4FF]"><Bot size={17} /></div>
              <div><p className="text-[11px] text-white/40">AI köməkçi</p><p className="text-[12.5px] font-semibold">Archie tənliyini izah edim?</p></div>
            </div>
            <div className="ld-glass absolute left-2 top-1 hidden items-center gap-2 rounded-xl px-3.5 py-2.5 sm:flex" style={{ animation: "ld-float 8s ease-in-out infinite", animationDelay: "-4s" }}>
              <Sparkles size={16} className="text-[#FBBF24]" />
              <p className="text-[12.5px] font-semibold">Quiz 8/10</p>
            </div>
          </div>
        </div>
      </section>

      {/* ───── PROBLEM ───── */}
      <section className="mx-auto max-w-[1120px] px-5 py-20">
        <Reveal className="mx-auto max-w-[680px] text-center">
          <p className="ld-eyebrow mb-4">Məsələ nədir?</p>
          <h2 className="text-[clamp(1.8rem,4vw,2.7rem)] font-bold leading-[1.12]">
            “Petroleum Engineering” deyəndə <span className="text-[#6B7DA3]">nə başa düşürsən?</span>
          </h2>
          <p className="mt-5 text-[1.02rem] leading-relaxed text-[#6B7DA3]">
            Quyu necə qazılır, log nədir, rezervuar necə modelləşdirilir, mühəndis gündə nə edir? Bunları öyrənmək üçün Azərbaycan dilində real bir yer yox idi. İndi var.
          </p>
        </Reveal>
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {[
            { icon: BookOpen, t: "Kitablar sıxıcıdır", d: "500 səhifəlik nəzəriyyə, sıfır praktika. Oxuyursan, amma tətbiq etmirsən.", c: "#FF6B2B" },
            { icon: Layers, t: "YouTube çatışmır", d: "Pərakəndə videolar: ardıcıllıq yox, Azərbaycan konteksti yox.", c: "#00D4FF" },
            { icon: Briefcase, t: "Alətlər qapalıdır", d: "Petrel, Eclipse, LAS analizi: adətən yalnız işə girəndən sonra çıxış olur.", c: "#A78BFA" },
          ].map((x, i) => (
            <Reveal key={x.t} delay={i * 90}>
              <div className="ld-card h-full rounded-2xl p-6">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: `${x.c}15`, color: x.c }}><x.icon size={20} /></div>
                <h3 className="text-[1rem] font-semibold">{x.t}</h3>
                <p className="mt-2 text-[0.88rem] leading-relaxed text-[#6B7DA3]">{x.d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ───── ÖYRƏNMƏ YOLU ───── */}
      <section id="yol" className="scroll-mt-20 border-y border-white/[0.05] bg-[#060A15]">
        <div className="mx-auto max-w-[1120px] px-5 py-24">
          <Reveal className="mb-14 text-center">
            <p className="ld-eyebrow mb-4">Öyrənmə yolu</p>
            <h2 className="text-[clamp(1.8rem,3.8vw,2.6rem)] font-bold leading-[1.12]">Dərsdən simulyatora,<br />simulyatordan peşəkarlığa.</h2>
          </Reveal>
          <div className="relative grid gap-5 md:grid-cols-3">
            <div className="pointer-events-none absolute left-[16%] right-[16%] top-[3.1rem] hidden h-px bg-gradient-to-r from-[#FF6B2B]/40 via-[#00D4FF]/40 to-[#A78BFA]/40 md:block" />
            {[
              { n: "01", c: "#FF6B2B", t: "Dərslər", d: "Geologiya, Drilling, Quyu Loqları, Rezervuar, Hasilat. Hər mövzu bölmələr, quiz və AI chat ilə.", tags: ["Geologiya", "Drilling", "Rezervuar", "Hasilat"], href: "/learn" },
              { n: "02", c: "#00D4FF", t: "Modullar", d: "Öyrəndiyini simulyatorda tətbiq et: LAS faylı yüklə, IPR əyrisi qur, ssenariləri müqayisə et.", tags: ["Well Log AI", "Prosper", "Petrel", "Eclipse"], href: "/modules" },
              { n: "03", c: "#A78BFA", t: "Kəşf et", d: "Azərbaycan yataqlarını araşdır, avadanlıqları tanı, karyera xəritəsi ilə istiqamətini seç.", tags: ["Yataqlar", "Avadanlıq", "Karyera", "Oyun"], href: "/register" },
            ].map((s, i) => (
              <Reveal key={s.n} delay={i * 100}>
                <Link href={s.href} className="ld-card ld-card-hover ld-focus group relative block h-full rounded-2xl p-7" style={{ ["--ld-accent" as string]: s.c }}>
                  <div className="relative mb-5 flex h-[3.4rem] w-[3.4rem] items-center justify-center rounded-2xl border text-[1.05rem] font-bold ld-heading" style={{ borderColor: `${s.c}55`, background: `${s.c}12`, color: s.c }}>{s.n}</div>
                  <h3 className="text-[1.15rem] font-bold" style={{ color: s.c }}>{s.t}</h3>
                  <p className="mb-5 mt-2.5 text-[0.88rem] leading-relaxed text-[#7A8BAA]">{s.d}</p>
                  <div className="flex flex-wrap gap-2">
                    {s.tags.map((tag) => <span key={tag} className="rounded-lg px-2.5 py-1 text-[11px] font-medium" style={{ background: `${s.c}12`, color: s.c }}>{tag}</span>)}
                  </div>
                  <ArrowRight size={18} className="absolute right-6 top-7 text-white/20 transition-all group-hover:translate-x-1 group-hover:text-white/60" />
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ───── İMKANLAR (bento) ───── */}
      <section id="imkanlar" className="mx-auto max-w-[1120px] scroll-mt-20 px-5 py-24">
        <Reveal className="mb-12 text-center">
          <p className="ld-eyebrow mb-4">Platformada nə var?</p>
          <h2 className="text-[clamp(1.8rem,3.8vw,2.6rem)] font-bold">Hər şey bir yerdə.</h2>
        </Reveal>
        <div className="grid auto-rows-[minmax(150px,auto)] gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Bot, t: "AI köməkçi", d: "Hər dərsdə və hər modulda Claude ilə istənilən sualı sor, düsturu izah etdir.", c: "#00D4FF", span: "lg:col-span-2 lg:row-span-2", big: true },
            { icon: MapIcon, t: "Azərbaycan yataqları", d: "Günəşli, Çıraq, ACG: xəritə, tarix, istehsal.", c: "#34D399" },
            { icon: Newspaper, t: "Canlı xəbərlər", d: "Rigzone, OilPrice və s. mənbələrdən.", c: "#60A5FA" },
            { icon: Gamepad2, t: "Bilik oyunu", d: "Quiz-lərlə yoxla, liderbordda yarış.", c: "#A78BFA" },
            { icon: Wrench, t: "Avadanlıqlar", d: "BOP, derrick, mud sistemi: interaktiv izah.", c: "#FBBF24" },
            { icon: BookText, t: "Terminoloji lüğət", d: "400+ termin, Azərbaycan dilində.", c: "#FF6B2B" },
            { icon: Briefcase, t: "Karyera xəritəsi", d: "Vəzifələr, bacarıqlar və maaş aralıqları.", c: "#F472B6", span: "sm:col-span-2" },
          ].map((f, i) => (
            <Reveal key={f.t} delay={(i % 4) * 70} className={f.span ?? ""}>
              <div className={`ld-card ld-card-hover relative h-full overflow-hidden rounded-2xl p-6 ${f.big ? "flex flex-col justify-between" : ""}`} style={{ ["--ld-accent" as string]: f.c }}>
                {f.big && <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full blur-3xl" style={{ background: `${f.c}1f` }} />}
                <div>
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: `${f.c}15`, color: f.c }}><f.icon size={21} /></div>
                  <h3 className={`font-bold ${f.big ? "text-[1.3rem]" : "text-[1rem]"}`}>{f.t}</h3>
                  <p className={`mt-2 leading-relaxed text-[#7A8BAA] ${f.big ? "max-w-[340px] text-[0.95rem]" : "text-[0.85rem]"}`}>{f.d}</p>
                </div>
                {f.big && (
                  <div className="relative mt-7 space-y-2.5">
                    <div className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-md bg-[#FF6B2B] px-3.5 py-2 text-[13px] text-white">Sw necə hesablanır?</div>
                    <div className="w-fit max-w-[92%] rounded-2xl rounded-bl-md border border-white/[0.07] bg-[#151D33] px-3.5 py-2 text-[13px] leading-relaxed text-white/80">Archie tənliyi ilə: Sw = (a·Rw / (φᵐ·Rt))^(1/n). Gəl, nümunə rəqəmlərlə keçək…</div>
                  </div>
                )}
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ───── İCMA / NETWORKING ───── */}
      <section id="icma" className="relative scroll-mt-20 overflow-hidden border-y border-white/[0.05] bg-[#060A15]">
        <div className="pointer-events-none absolute left-1/2 top-0 h-72 w-[40rem] -translate-x-1/2 rounded-full bg-[#00D4FF]/[0.06] blur-3xl" />
        <div className="relative mx-auto grid max-w-[1120px] items-center gap-14 px-5 py-24 lg:grid-cols-2">
          <Reveal>
            <p className="ld-eyebrow mb-4" style={{ ["--ld-accent" as string]: "#00D4FF" }}>İcma</p>
            <h2 className="text-[clamp(1.8rem,3.6vw,2.5rem)] font-bold leading-[1.12]">Tək öyrənmə.<br />Sahənin insanları ilə tanış ol.</h2>
            <p className="mt-5 max-w-[470px] text-[1rem] leading-relaxed text-[#7A8BAA]">
              Şəxsi mesajlaşma və mövzu üzrə debat otaqları. Sual ver, şəkil göndər, təcrübə bölüş. Mesajlara cavab ver, reaksiya qoy, oxundu statusunu gör.
            </p>
            <ul className="mt-7 space-y-3 text-[0.92rem] text-white/75">
              {[
                { i: MessagesSquare, t: "Mövzu üzrə debat otaqları" },
                { i: ImageIcon, t: "Şəkil və sxem paylaşımı" },
                { i: Users, t: "Tələbələr və mühəndislər bir yerdə" },
              ].map((x) => (
                <li key={x.t} className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#00D4FF]/10 text-[#00D4FF]"><x.i size={16} /></span>{x.t}
                </li>
              ))}
            </ul>
            <Link href="/register" className="ld-btn ld-btn-ghost mt-9 px-6 py-3 text-[14px] !font-semibold">İcmaya qoşul <ArrowRight size={16} /></Link>
          </Reveal>

          <Reveal delay={120}>
            <div className="ld-glass mx-auto w-full max-w-[430px] overflow-hidden rounded-2xl" aria-label="Nümunə söhbət ekranı">
              <div className="flex items-center gap-3 border-b border-white/[0.07] px-4 py-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00D4FF]/12 text-[#00D4FF]"><MessagesSquare size={18} /></div>
                <div><p className="ld-heading text-[13.5px] font-bold">Drilling: torque &amp; drag</p><p className="text-[11px] text-[#34D399]">3 nəfər online</p></div>
              </div>
              <div className="space-y-2.5 px-4 py-5">
                <p className="text-center text-[10.5px] text-white/30">Nümunə söhbət</p>
                <div className="max-w-[82%]"><p className="mb-0.5 text-[11px] font-semibold text-[#00D4FF]/85">Tələbə</p><div className="rounded-2xl rounded-bl-md border border-white/[0.06] bg-[#151D33] px-3.5 py-2 text-[13px]">Kritik burulma bucağını hardan hesablamaq olar?</div></div>
                <div className="ml-auto max-w-[82%]">
                  <div className="rounded-2xl rounded-br-md bg-gradient-to-br from-[#FF6B2B] to-[#F0521A] px-3.5 pb-1.5 pt-2 text-[13px] text-white">
                    <div className="mb-1.5 rounded-lg border-l-[3px] border-white/70 bg-black/20 px-2 py-1 text-[11.5px] text-white/80">Kritik burulma bucağını hardan…</div>
                    Torque &amp; drag modulunda kalkulyator var, bax 👇
                    <span className="mt-0.5 flex items-center justify-end gap-1 text-[10.5px] text-white/70">14:32 <CheckCheck size={14} className="text-[#7DF0FF]" /></span>
                  </div>
                  <div className="-mt-1.5 flex justify-end pr-1"><span className="rounded-full border border-white/[0.1] bg-[#0D1220] px-1.5 py-0.5 text-[12px]">👍 2</span></div>
                </div>
                <div className="flex items-center gap-1 pl-1">
                  <div className="flex gap-1 rounded-2xl rounded-bl-md border border-white/[0.06] bg-[#151D33] px-3 py-2.5">
                    {[0, 1, 2].map((i) => <span key={i} className="h-1.5 w-1.5 rounded-full bg-white/70" style={{ animation: `ld-dot 1.1s ${i * 0.15}s infinite` }} />)}
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ───── KARYERA ───── */}
      <section id="karyera" className="mx-auto max-w-[1120px] scroll-mt-20 px-5 py-24">
        <div className="grid items-center gap-14 lg:grid-cols-2">
          <Reveal>
            <p className="ld-eyebrow mb-4" style={{ ["--ld-accent" as string]: "#A78BFA" }}>Karyera xəritəsi</p>
            <h2 className="text-[clamp(1.8rem,3.6vw,2.5rem)] font-bold leading-[1.12]">Sahənin xəritəsini gör,<br />istiqaməti seç.</h2>
            <p className="mt-5 max-w-[470px] text-[1rem] leading-relaxed text-[#7A8BAA]">
              Drilling mühəndisi, rezervuar mütəxəssisi, petrofizik: kim nə edir, hansı bacarıqlar lazımdır, maaş aralıqları necədir? Karyeranı qurmazdan əvvəl sahəni tanı.
            </p>
            <Link href="/register" className="ld-btn mt-8 border border-[#A78BFA]/30 bg-[#A78BFA]/[0.07] px-6 py-3 text-[14px] text-[#C4B5FD] hover:border-[#A78BFA]/60">Xəritəyə bax <ArrowRight size={16} /></Link>
          </Reveal>
          <Reveal delay={100}>
            <div className="ld-card relative overflow-hidden rounded-2xl p-6" style={{ borderColor: "rgba(167,139,250,0.2)" }}>
              <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-[#A78BFA]/10 blur-3xl" />
              <p className="ld-eyebrow mb-5" style={{ ["--ld-accent" as string]: "#A78BFA" }}>Əsas istiqamətlər</p>
              <div>
                {[
                  { r: "Drilling Engineer", s: "$80K–$140K", c: "#FF6B2B", w: 70 },
                  { r: "Reservoir Engineer", s: "$90K–$160K", c: "#00D4FF", w: 80 },
                  { r: "Petrophysicist", s: "$85K–$150K", c: "#A78BFA", w: 75 },
                  { r: "Production Engineer", s: "$75K–$130K", c: "#34D399", w: 65 },
                  { r: "Geologist", s: "$70K–$125K", c: "#FBBF24", w: 60 },
                ].map((x) => (
                  <div key={x.r} className="border-b border-white/[0.05] py-3 last:border-0">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-[13.5px] font-medium">{x.r}</span>
                      <span className="ld-heading text-[12.5px] font-semibold" style={{ color: x.c }}>{x.s}</span>
                    </div>
                    <div className="h-1 overflow-hidden rounded-full bg-white/[0.06]"><div className="h-full rounded-full" style={{ width: `${x.w}%`, background: x.c }} /></div>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-[11px] text-white/30">* Təxmini illik aralıqlar. Ətraflı məlumat üçün qeydiyyat tələb olunur.</p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ───── CTA ───── */}
      <section className="mx-auto max-w-[1120px] px-5 pb-28">
        <Reveal>
          <div className="relative overflow-hidden rounded-3xl border border-[#FF6B2B]/20 px-6 py-16 text-center sm:px-16" style={{ background: "linear-gradient(135deg, #10203C 0%, #080C18 60%, #0C1830 100%)" }}>
            <div className="pointer-events-none absolute -top-20 left-1/4 h-60 w-80 rounded-full bg-[#FF6B2B]/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 right-1/4 h-60 w-80 rounded-full bg-[#00D4FF]/10 blur-3xl" />
            <div className="relative">
              <p className="ld-eyebrow mb-5">Hazırsan?</p>
              <h2 className="text-[clamp(1.9rem,4.2vw,3rem)] font-bold leading-[1.1]">Sahəni kəşf etmək<br />bir klik uzaqlıqdadır.</h2>
              <p className="mx-auto mb-9 mt-4 max-w-[440px] text-[1rem] leading-relaxed text-[#7A8BAA]">Qeydiyyat saniyələr çəkir. Karyera xəritəsindən dərslərə, simulyatorlara qədər hər şey hazırdır.</p>
              <Link href="/register" className="ld-btn ld-btn-primary px-10 py-4 text-[16px]">Qazmağa başla <ArrowRight size={18} /></Link>
            </div>
          </div>
        </Reveal>
      </section>
    </main>
  );
}
