import Link from "next/link";
import { Activity, ArrowRight, Drill, FlaskConical, Gauge, Layers, Lock, Mountain, Route, ShieldAlert, TrendingUp, Waves } from "lucide-react";
import { GAMES, type GameIcon } from "@/lib/games/registry";

export const metadata = {
  title: "Oyunlar | LearntoDig",
  description: "Neft-qaz sahəsinin hər mərhələsi üçün interaktiv oyunlar.",
};

const ICONS: Record<GameIcon, typeof Drill> = { drill: Drill, route: Route, mountain: Mountain, waves: Waves, layers: Layers, activity: Activity, shield: ShieldAlert, gauge: Gauge, flask: FlaskConical, trending: TrendingUp };
const SCENARIOS: Record<string, string> = { drilling: "4 ssenari", reservoir: "4 ssenari", production: "4 ssenari" };

export default function GameHub() {
  const live = GAMES.filter((g) => g.live);
  const soon = GAMES.filter((g) => !g.live);
  return (
    <main className="ld-page relative min-h-[calc(100dvh-4rem)] overflow-hidden pb-20">
      <div className="ld-aurora pointer-events-none absolute inset-x-0 top-0 h-[440px] opacity-70" />
      <div className="relative mx-auto max-w-[1040px] px-5 pt-12">
        <p className="ld-eyebrow mb-3">Oyunlar</p>
        <h1 className="text-[clamp(2rem,4.6vw,3rem)] font-bold leading-[1.08]">Öyrəndiyini sına</h1>
        <p className="mt-4 max-w-[620px] text-[15.5px] leading-relaxed text-white/55">Hər oyun neft-qaz sahəsinin bir mərhələsinə həsr olunub və bir neçə ssenarisi var. Eyni oyunu fərqli şəraitdə təkrar oyna: səhvdən öyrən, qərarı yaxşılaşdır.</p>

        <div className="mt-9 grid gap-4 md:grid-cols-3">
          {live.map((g) => {
            const Icon = ICONS[g.icon];
            return (
              <Link key={g.id} href={g.href} className="ld-card ld-card-hover flex flex-col rounded-3xl p-6" style={{ ["--ld-accent" as string]: g.color }}>
                <div className="mb-4 flex items-center justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl" style={{ background: `${g.color}1c`, color: g.color }}><Icon size={24} /></span>
                  <span className="rounded-full bg-[#34D3991f] px-2.5 py-1 text-[11px] font-bold text-[#34D399]">Oynana bilər</span>
                </div>
                <p className="text-[12px] font-semibold uppercase tracking-wider" style={{ color: g.color }}>{g.tag}</p>
                <h2 className="mt-1 text-[1.25rem] font-bold">{g.title}</h2>
                <p className="mt-2 flex-1 text-[13.5px] leading-relaxed text-white/50">{g.text}</p>
                <p className="mt-5 flex items-center gap-2 text-[13.5px] font-semibold" style={{ color: g.color }}>Oyna <ArrowRight size={15} /><span className="ml-auto text-[11.5px] font-medium text-white/40">{SCENARIOS[g.id]}</span></p>
              </Link>
            );
          })}
        </div>

        <div className="mt-14 flex items-end justify-between gap-3">
          <div>
            <p className="ld-eyebrow mb-2">Tezliklə</p>
            <h2 className="text-[1.5rem] font-bold">Hazırlanan oyunlar</h2>
          </div>
          <span className="hidden text-[12.5px] text-white/35 sm:block">Yeni oyunlar tədricən açılacaq</span>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {soon.map((g) => {
            const Icon = ICONS[g.icon];
            return (
              <div key={g.id} className="ld-card rounded-2xl p-5" aria-disabled="true">
                <div className="mb-3 flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl opacity-80" style={{ background: `${g.color}18`, color: g.color }}><Icon size={20} /></span>
                  <span className="flex items-center gap-1 rounded-full bg-white/[0.07] px-2.5 py-1 text-[11px] font-bold text-white/45"><Lock size={10} /> Tezliklə</span>
                </div>
                <p className="text-[11.5px] font-semibold uppercase tracking-wider text-white/40">{g.tag}</p>
                <h3 className="mt-0.5 text-[1.05rem] font-bold text-white/80">{g.title}</h3>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-white/40">{g.text}</p>
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}
