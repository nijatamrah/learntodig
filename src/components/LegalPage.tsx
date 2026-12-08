import { CONTACT_EMAIL, LEGAL_UPDATED } from "@/lib/site";

export type LegalSection = { title: string; paragraphs?: string[]; bullets?: string[] };

export default function LegalPage({
  eyebrow,
  title,
  intro,
  sections,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  sections: LegalSection[];
}) {
  return (
    <main className="min-h-screen" style={{ background: "#080C18" }}>
      <div className="mx-auto max-w-2xl px-5 py-10 sm:px-6 sm:py-12">
        <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em]" style={{ color: "#FF6B2B" }}>
          {`// ${eyebrow}`}
        </p>
        <h1 className="mb-2 font-['Space_Grotesk'] text-[1.8rem] font-bold leading-tight sm:text-[2.2rem]" style={{ color: "#F0F4FF" }}>
          {title}
        </h1>
        <p className="mb-8 font-['Space_Grotesk'] text-[12px]" style={{ color: "#6B82A0" }}>
          Son yenilənmə: {LEGAL_UPDATED}
        </p>
        <p className="mb-6 font-['Space_Grotesk'] text-[13px] leading-relaxed" style={{ color: "#6B82A0" }}>
          {intro}
        </p>

        <div className="space-y-3">
          {sections.map((s, i) => (
            <section
              key={s.title}
              className="rounded-2xl p-5 sm:p-6"
              style={{ background: "#0D1525", border: "1px solid rgba(255,255,255,0.07)" }}
            >
              <h2 className="mb-3 font-['Space_Grotesk'] text-[14px] font-semibold" style={{ color: "#F0F4FF" }}>
                {i + 1}. {s.title}
              </h2>
              {s.paragraphs?.map((p, j) => (
                <p key={j} className="mb-2 font-['Space_Grotesk'] text-[13px] leading-relaxed last:mb-0" style={{ color: "#6B82A0" }}>
                  {p}
                </p>
              ))}
              {s.bullets && (
                <ul className="mt-2 space-y-2">
                  {s.bullets.map((b, j) => (
                    <li key={j} className="flex items-start gap-3 font-['Space_Grotesk'] text-[13px] leading-relaxed" style={{ color: "#6B82A0" }}>
                      <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: "#FF6B2B" }} />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          {CONTACT_EMAIL && (
            <section
              className="rounded-2xl p-5 sm:p-6"
              style={{ background: "#0D1525", border: "1px solid rgba(255,107,43,0.12)" }}
            >
              <h2 className="mb-3 font-['Space_Grotesk'] text-[14px] font-semibold" style={{ color: "#F0F4FF" }}>
                Əlaqə
              </h2>
              <p className="font-['Space_Grotesk'] text-[13px] leading-relaxed" style={{ color: "#6B82A0" }}>
                Suallar, məlumatlarınıza baxmaq və ya silinməsini istəmək üçün:{" "}
                <a href={`mailto:${CONTACT_EMAIL}`} className="underline" style={{ color: "#00D4FF" }}>
                  {CONTACT_EMAIL}
                </a>
              </p>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
