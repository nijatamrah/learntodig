import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MODULES } from "@/lib/modules/registry";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Haqqında | LearntoDig",
  description: "LearntoDig-in yaranma səbəbi, baxış bucağı və gələcək planları.",
};

const PRINCIPLES = [
  {
    title: "Əvvəlcə praktika",
    text: "Düstur əzbərləmək kifayət deyil. Parametri dəyişib nəticəni görəndə mövzu yadda qalır, buna görə hər dərsi quiz və simulyatorla tamamlamağa çalışırıq.",
  },
  {
    title: "Azərbaycan dilində və yerli kontekstlə",
    text: "Dərslər Azərbaycan dilindədir, nümunələr isə mümkün qədər bu bölgənin yataqları və sənayesi üzərindən verilir.",
  },
  {
    title: "Dürüstlük",
    text: "Simulyatorlar real proqramların əvəzi deyil, onların arxasındakı məntiqi öyrədir. AI səhv edə bilər, maaş aralıqları təxminidir. Bunları gizlətmirik və səhifələrdə açıq yazırıq.",
  },
  {
    title: "Yeni başlayan üçün aydınlıq",
    text: "Hədəfimiz sahəyə yeni gələn tələbə və mühəndisin mürəkkəb mövzuda itib qalmamasıdır. Mövzu çətin olduqda onu sadələşdiririk, amma səhv etmirik.",
  },
];

export default function AboutPage() {
  const planned = MODULES.filter((m) => m.status !== "live");

  return (
    <main className="ld-page relative overflow-hidden pb-24">
      <div className="ld-aurora pointer-events-none absolute inset-x-0 top-0 h-[420px] opacity-60" />
      <div className="relative mx-auto max-w-[720px] px-5">
        <header className="ld-fade-up pb-12 pt-16 sm:pt-24">
          <p className="ld-eyebrow mb-4">Haqqında</p>
          <h1 className="text-[clamp(2rem,5vw,3rem)] font-bold leading-[1.1]">LearntoDig</h1>
          <p className="mt-4 text-[17px] leading-relaxed text-white/55">Neft-qaz sahəsi üçün interaktiv öyrənmə platforması.</p>
        </header>

        <Block title="Niyə yarandıq?">
          <p>
            Neft-qaz mühəndisliyini öyrənmək çətindir. Mövzular mürəkkəbdir, mövcud resurslar isə ya həddən artıq texniki, ya da həddən artıq səthi olur. Tələbələr nəzəriyyəni oxuyur, lakin onu tətbiq etməyin necə olduğunu hiss edə bilmir.
          </p>
          <p>
            LearntoDig bu boşluğu doldurmaq üçün yaradıldı: simulyatorlar, real ssenari əsaslı dərslər və AI dəstəyi ilə öyrənmə prosesi daha aydın və daha maraqlı olsun.
          </p>
        </Block>

        <Block title="Baxış bucağımız">
          <div className="space-y-6">
            {PRINCIPLES.map((p) => (
              <div key={p.title}>
                <h3 className="text-[16px] font-semibold text-white">{p.title}</h3>
                <p className="mt-1.5">{p.text}</p>
              </div>
            ))}
          </div>
        </Block>

        <Block title="Gələcək işlərimiz">
          <p>Platforma hələ tamamlanmayıb. Üzərində işlədiyimiz və planlaşdırdığımız əsas istiqamətlər:</p>
          <ul className="space-y-3">
            {planned.map((m) => (
              <li key={m.id} className="flex gap-3">
                <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: m.accent }} />
                <span>
                  <span className="font-semibold text-white">{m.title}</span>
                  <span className="text-white/40"> · {m.realTool}</span>
                  <br />
                  {m.desc}
                </span>
              </li>
            ))}
            <li className="flex gap-3">
              <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-white/40" />
              <span><span className="font-semibold text-white">Yeni mövzular və dərslər</span><br />Mövcud istiqamətlər davamlı genişləndiriləcək.</span>
            </li>
            <li className="flex gap-3">
              <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-white/40" />
              <span><span className="font-semibold text-white">Sertifikat sistemi</span><br />Planlaşdırılır.</span>
            </li>
          </ul>
          <p>Məqsədimiz neft-qaz sahəsi üçün tam öyrənmə ekosistemi qurmaqdır.</p>
        </Block>

        <div className="mt-14 flex flex-wrap items-center gap-3 border-t border-white/[0.07] pt-8">
          <Link href="/learn" className="ld-btn ld-btn-primary px-6 py-3 text-[14px]">Dərslərə başla <ArrowRight size={15} /></Link>
          <Link href="/modules" className="ld-btn ld-btn-ghost px-6 py-3 text-[14px] !font-semibold">Modullara bax</Link>
          {CONTACT_EMAIL && <a href={`mailto:${CONTACT_EMAIL}`} className="ml-auto text-[13px] text-white/45 hover:text-white">{CONTACT_EMAIL}</a>}
        </div>
      </div>
    </main>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-12">
      <h2 className="mb-4 text-[1.5rem] font-bold">{title}</h2>
      <div className="space-y-4 text-[15.5px] leading-[1.75] text-white/60">{children}</div>
    </section>
  );
}
