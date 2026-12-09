import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight, BookOpenCheck, Bot, BrainCircuit, Briefcase, Flame, MapPin, MessagesSquare, Newspaper, Upload, Wrench,
} from "lucide-react";
import { TRACKS, TOTAL_LESSONS } from "@/lib/tracker/catalog";
import { MODULES, moduleCounts } from "@/lib/modules/registry";
import { AZERBAIJAN_FIELDS } from "@/components/azerbaijan-fields/FieldData";
import { CONTACT_EMAIL } from "@/lib/site";
import AboutTracks from "./AboutTracks";

export const metadata: Metadata = {
  title: "Haqqında | LearntoDig",
  description: "LearntoDig neft-qaz sahəsi üçün interaktiv öyrənmə platformasıdır: dərslər, simulyatorlar, AI dəstəyi və karyera xəritəsi.",
};

const HOW = [
  { n: "01", title: "Öyrən", text: "Geologiya, qazma, rezervuar, quyu logging və hasilat üzrə mərhələli dərslər. Hər dərsin sonunda quiz var.", color: "#00D4FF" },
  { n: "02", title: "Soruş", text: "Anlamadığın yerdə mövzu üzrə AI-dan soruş, izahı dərsin kontekstində al.", color: "#A78BFA" },
  { n: "03", title: "Sına", text: "Real parametrlərlə simulyatorda təcrübə et. Bəzi modullar hazırdır, qalanları hazırlanır.", color: "#FF6B2B" },
  { n: "04", title: "İrəlilə", text: "Progressini izlə, gündəlik streak topla, Karyera Xəritəsində sənə uyğun peşəni tap.", color: "#34D399" },
];

const FEATURES = [
  { icon: BookOpenCheck, title: "Quizli dərslər", text: "Səviyyə və mövzuya görə strukturlaşdırılmış dərslər, hər birinin sonunda bilik yoxlaması.", color: "#00D4FF" },
  { icon: Bot, title: "AI ilə sual-cavab", text: "Mövzu üzrə AI müəllim. Cavabları öyrənmə vasitəsi kimi qəbul et və vacib məqamları dərslə yoxla.", color: "#A78BFA" },
  { icon: Upload, title: "LAS fayl analizi", text: "Öz LAS faylını yüklə, quyu loqunu analiz et.", color: "#FF6B2B" },
  { icon: MapPin, title: "Azərbaycan yataqları", text: `${AZERBAIJAN_FIELDS.length} yataq üzrə məlumat: Günəşli, Çıraq, Azəri, Şahdəniz və digərləri.`, color: "#34D399" },
  { icon: Wrench, title: "Alət və avadanlıq", text: "Derrick, BOP, Christmas tree və məhlul sistemi kimi avadanlıqların interaktiv izahı.", color: "#FBBF24" },
  { icon: Briefcase, title: "Karyera Xəritəsi", text: "Peşələr, maaş aralıqları, bacarıqlar və uyğun peşəni tapmaq üçün test.", color: "#F472B6" },
  { icon: MessagesSquare, title: "Networking", text: "Mesajlaşma və debat otaqları. Şəkil göndər, cavab ver, reaksiya bildir.", color: "#00D4FF" },
  { icon: Newspaper, title: "Canlı xəbərlər", text: "Sənaye xəbərləri və qiymətlər, texniki terminlərin lüğət izahı ilə.", color: "#FF6B2B" },
  { icon: Flame, title: "Gündəlik qazma", text: "Streak sistemi ilə hər gün qısa təkrar.", color: "#F87171" },
];

const FAQ = [
  { q: "Haradan başlamalıyam?", a: "Dərslər bölməsində Geologiya və ya Qazma ilə başlamaq yaxşı seçimdir. Əgər hansı peşənin sənə uyğun olduğunu bilmirsənsə, əvvəl Karyera Xəritəsindəki testi keç." },
  { q: "Simulyatorlar real proqramları əvəz edirmi?", a: "Xeyr. Modullar Eclipse, Petrel, Prosper kimi alətlərin arxasındakı məntiqi öyrətmək üçün hazırlanıb. Real layihədə istifadə olunan proqram və şirkət standartları əvəzolunmazdır." },
  { q: "AI cavablarına nə qədər güvənməliyəm?", a: "AI öyrənməyə kömək edir, amma səhv edə bilər. Vacib rəqəm və düsturları dərs məzmunu və rəsmi mənbələrlə yoxla." },
  { q: "Karyera Xəritəsindəki maaşlar dəqiqdirmi?", a: "Bunlar beynəlxalq açıq mənbələrə (Glassdoor, LinkedIn Salary, 2024) əsaslanan təxmini aralıqlardır. Şirkət, ölkə və təcrübəyə görə fərqlənir." },
  { q: "Progressim harada saxlanılır?", a: "Hesabla daxil olduqda dərs və quiz progressin hesabında saxlanılır, Progressim və Profil səhifələrində görünür." },
  { q: "Səhv tapdım və ya təklifim var.", a: CONTACT_EMAIL ? `Bizə yaz: ${CONTACT_EMAIL}` : "Platformadakı Networking bölməsində debat otağı açıb təklifini yaza bilərsən." },
];

export default function AboutPage() {
  const mc = moduleCounts();
  const liveModules = MODULES.filter((m) => m.status === "live");
  const plannedModules = MODULES.filter((m) => m.status !== "live");
  const stats = [
    { v: TOTAL_LESSONS, l: "dərs", c: "#00D4FF" },
    { v: TRACKS.length, l: "istiqamət", c: "#FF6B2B" },
    { v: mc.total, l: "simulyator modulu", c: "#A78BFA" },
    { v: AZERBAIJAN_FIELDS.length, l: "Azərbaycan yatağı", c: "#34D399" },
  ];

  return (
    <main className="ld-page relative overflow-hidden pb-24">
      <div className="ld-aurora pointer-events-none absolute inset-x-0 top-0 h-[560px] opacity-80" />
      <div className="ld-grid pointer-events-none absolute inset-x-0 top-0 h-[520px] opacity-40" />
      <div className="relative mx-auto max-w-[1040px] px-5">
        {/* Hero */}
        <section className="ld-fade-up pb-14 pt-14 sm:pt-20">
          <p className="ld-eyebrow mb-4">LearntoDig haqqında</p>
          <h1 className="max-w-[760px] text-[clamp(2.1rem,5.2vw,3.5rem)] font-bold leading-[1.06]">
            Neft-qazı <span className="ld-gradient-text">oxumaqla yox, sınayaraq</span> öyrən
          </h1>
          <p className="mt-5 max-w-[620px] text-[16px] leading-relaxed text-white/55">
            Mühəndislik mövzuları çətin olur: resurslar ya həddən artıq texniki, ya da səthi. LearntoDig nəzəriyyəni simulyatorlar, ssenari əsaslı dərslər və AI dəstəyi ilə birləşdirir ki, praktiki hiss qazanasan.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/learn" className="ld-btn ld-btn-primary px-6 py-3.5 text-[14.5px]">Dərslərə başla <ArrowRight size={16} /></Link>
            <Link href="/modules" className="ld-btn ld-btn-ghost px-6 py-3.5 text-[14.5px] !font-semibold">Modullara bax</Link>
          </div>
        </section>

        {/* Statistika (real saylar) */}
        <section className="ld-fade-up mb-20 grid grid-cols-2 gap-3 sm:grid-cols-4" style={{ animationDelay: "80ms" }}>
          {stats.map((s) => (
            <div key={s.l} className="ld-card rounded-2xl px-5 py-5">
              <p className="ld-heading text-[2.1rem] font-bold leading-none" style={{ color: s.c }}>{s.v}</p>
              <p className="mt-2 text-[12.5px] text-white/45">{s.l}</p>
            </div>
          ))}
        </section>

        {/* Necə işləyir */}
        <section className="mb-20">
          <SectionHead eyebrow="Necə işləyir" title="Dörd addımda öyrənmə dövrü" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {HOW.map((h) => (
              <div key={h.n} className="ld-card ld-card-hover rounded-2xl p-6" style={{ ["--ld-accent" as string]: h.color }}>
                <p className="ld-heading text-[2rem] font-bold" style={{ color: h.color }}>{h.n}</p>
                <h3 className="mt-3 text-[1.05rem] font-bold">{h.title}</h3>
                <p className="mt-2 text-[13.5px] leading-relaxed text-white/50">{h.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Dərslər */}
        <section className="mb-20">
          <SectionHead eyebrow="Dərslər" title="Platformada nələr var?" sub="İstiqamətə toxun və dərs siyahısına bax. Hər başlıq dərsin özünə aparır." />
          <AboutTracks tracks={TRACKS.map((t) => ({ slug: t.slug, name: t.name, icon: t.icon, color: t.color, lessons: t.lessons }))} />
        </section>

        {/* Modullar */}
        <section className="mb-20">
          <SectionHead eyebrow="Simulyatorlar" title="Praktika modulları" sub={`${mc.available} modul hazırdır, ${mc.soon} modul hazırlanır.`} />
          <div className="grid gap-4 md:grid-cols-2">
            {[...liveModules, ...plannedModules].map((m) => {
              const live = m.status === "live";
              return (
                <Link key={m.id} href={m.href} className="ld-card ld-card-hover group flex gap-4 rounded-2xl p-5" style={{ ["--ld-accent" as string]: m.accent }}>
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-[1.4rem]" style={{ background: `${m.accent}18` }} aria-hidden>{m.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-[15px] font-semibold">{m.title}</span>
                      <span className="rounded-md px-2 py-0.5 text-[10.5px] font-bold" style={live ? { background: "#34D3991f", color: "#34D399" } : { background: "rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.45)" }}>
                        {live ? "Hazırdır" : "Tezliklə"}
                      </span>
                    </span>
                    <span className="mt-1 block text-[12px]" style={{ color: m.accent }}>{m.realTool}</span>
                    <span className="mt-2 block text-[13px] leading-relaxed text-white/50">{m.desc}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* İmkanlar */}
        <section className="mb-20">
          <SectionHead eyebrow="İmkanlar" title="Bir yerdə hər şey" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="ld-card ld-card-hover rounded-2xl p-5" style={{ ["--ld-accent" as string]: f.color }}>
                <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: `${f.color}18`, color: f.color }}><f.icon size={20} /></span>
                <h3 className="text-[15px] font-semibold">{f.title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-white/50">{f.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Gələcək */}
        <section className="ld-glass relative mb-20 overflow-hidden rounded-3xl p-7 sm:p-10">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#FF6B2B]/15 blur-3xl" />
          <div className="relative">
            <p className="ld-eyebrow mb-3 flex items-center gap-2"><BrainCircuit size={14} /> Gələcək</p>
            <h2 className="text-[1.5rem] font-bold sm:text-[1.9rem]">Tam öyrənmə ekosistemi</h2>
            <p className="mt-3 max-w-[640px] text-[14.5px] leading-relaxed text-white/55">
              Yeni mövzular, dərslər və qalan simulyatorlar davamlı əlavə olunacaq. Sertifikat sistemi planlaşdırılır. Məqsəd neft-qaz sahəsi üçün tam öyrənmə ekosistemi yaratmaqdır.
            </p>
          </div>
        </section>

        {/* FAQ */}
        <section className="mb-20">
          <SectionHead eyebrow="Tez-tez verilən suallar" title="Qısa cavablar" />
          <div className="space-y-2.5">
            {FAQ.map((f) => (
              <details key={f.q} className="ld-card group rounded-2xl open:bg-white/[0.045]">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-[14.5px] font-semibold marker:content-none [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/[0.07] text-[15px] leading-none text-white/60 transition group-open:rotate-45" aria-hidden>+</span>
                </summary>
                <p className="px-5 pb-5 text-[13.5px] leading-relaxed text-white/55">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="ld-card rounded-3xl px-6 py-12 text-center sm:px-10">
          <h2 className="text-[1.6rem] font-bold sm:text-[2rem]">Bu gün ilk dərsinə başla</h2>
          <p className="mx-auto mt-3 max-w-[460px] text-[14.5px] text-white/50">Qeydiyyat sürətlidir, progressin hesabında saxlanılır.</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link href="/register" className="ld-btn ld-btn-primary px-7 py-3.5 text-[14.5px]">Qeydiyyatdan keç <ArrowRight size={16} /></Link>
            <Link href="/industry-map" className="ld-btn ld-btn-ghost px-6 py-3.5 text-[14.5px] !font-semibold">Karyera Xəritəsi</Link>
          </div>
        </section>
      </div>
    </main>
  );
}

function SectionHead({ eyebrow, title, sub }: { eyebrow: string; title: string; sub?: string }) {
  return (
    <div className="mb-7">
      <p className="ld-eyebrow mb-3">{eyebrow}</p>
      <h2 className="text-[clamp(1.5rem,3.4vw,2.1rem)] font-bold leading-tight">{title}</h2>
      {sub && <p className="mt-2 max-w-[560px] text-[14.5px] text-white/50">{sub}</p>}
    </div>
  );
}
