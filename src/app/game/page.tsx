import Link from "next/link";
import { ArrowRight, Drill, Layers, Mountain, Route, Waves } from "lucide-react";

export const metadata = {
  title: "Oyunlar | LearntoDig",
  description: "Neft-qaz sahəsinin hər mərhələsi üçün interaktiv oyunlar.",
};

const GAMES = [
  { href: "/game/drilling", title: "Qazma Ustası", tag: "Drilling", icon: Drill, color: "#FF6B2B", live: true, text: "WOB, RPM və məhlul çəkisini idarə et. Təzyiq pəncərəsində qal, casing endir, kick və ilişmə problemlərini həll et." },
  { href: "/game/black-gold", title: "FETP: Kəşfiyyatdan hasilata", tag: "Tam layihə", icon: Route, color: "#A78BFA", live: true, text: "Bir layihənin kəşfiyyatdan tərk etməyə qədər bütün mərhələsi, seçimlər və nəticələr üzərində qurulub." },
  { href: "/game/geology", title: "Kəşfiyyatçı", tag: "Geologiya", icon: Mountain, color: "#34D399", live: true, text: "Seysmik kəsimdə tələ axtar, quyu yerini seç, risk və ehtiyatı qiymətləndir." },
  { href: "/game/reservoir", title: "Rezervuar Mühəndisi", tag: "Rezervuar", icon: Waves, color: "#00D4FF", live: true, text: "Injektor və hasilat quyularını yerləşdir, təzyiqi saxla, suyun neftə çatmasını izlə və 20 ilin NPV-sini artır." },
  { href: "/game/production", title: "Hasilat Komandiri", tag: "Production", icon: Layers, color: "#FBBF24", live: true, text: "Choke və qaz-lift tənzimlə, nodal analizi izlə, nasazlıqlara cavab ver və 30 gündə maksimum mənfəət əldə et." },
];

export default function GameHub() {
  return (
    <main className="ld-page relative min-h-[calc(100dvh-4rem)] overflow-hidden pb-20">
      <div className="ld-aurora pointer-events-none absolute inset-x-0 top-0 h-[440px] opacity-70" />
      <div className="relative mx-auto max-w-[1040px] px-5 pt-12">
        <p className="ld-eyebrow mb-3">Oyunlar</p>
        <h1 className="text-[clamp(2rem,4.6vw,3rem)] font-bold leading-[1.08]">Öyrəndiyini sına</h1>
        <p className="mt-4 max-w-[600px] text-[15.5px] leading-relaxed text-white/55">Hər oyun neft-qaz sahəsinin bir mərhələsinə həsr olunub. Qərar ver, nəticəsini gör, səhvdən dərsə qayıt.</p>
        <div className="mt-9 grid gap-4 md:grid-cols-2">
          {GAMES.map((g) => {
            const inner = (
              <>
                <div className="mb-4 flex items-center justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl" style={{ background: `${g.color}1c`, color: g.color }}><g.icon size={24} /></span>
                  <span className="rounded-full px-2.5 py-1 text-[11px] font-bold" style={g.live ? { background: "#34D3991f", color: "#34D399" } : { background: "rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.45)" }}>{g.live ? "Oynana bilər" : "Tezliklə"}</span>
                </div>
                <p className="text-[12px] font-semibold uppercase tracking-wider" style={{ color: g.color }}>{g.tag}</p>
                <h2 className="mt-1 text-[1.25rem] font-bold">{g.title}</h2>
                <p className="mt-2 text-[13.5px] leading-relaxed text-white/50">{g.text}</p>
                {g.live && <p className="mt-5 flex items-center gap-1.5 text-[13.5px] font-semibold" style={{ color: g.color }}>Oyna <ArrowRight size={15} /></p>}
              </>
            );
            return g.live ? (
              <Link key={g.title} href={g.href} className="ld-card ld-card-hover block rounded-3xl p-6" style={{ ["--ld-accent" as string]: g.color }}>{inner}</Link>
            ) : (
              <div key={g.title} className="ld-card rounded-3xl p-6 opacity-60">{inner}</div>
            );
          })}
        </div>
      </div>
    </main>
  );
}
