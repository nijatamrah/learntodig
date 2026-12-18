"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/utils/supabase/client";
import CardPanel from "@/components/profile/CardPanel";
import { cleanRoles, cleanTheme, sinceLabel, type CardInfo } from "@/lib/id-card";
import { TRACKS } from "@/lib/tracker/catalog";
import { DRILLING_SECTIONS } from "@/lib/modules/drilling";

interface PublicProfile {
  id: string;
  full_name: string | null;
  university: string | null;
  major: string | null;
  study_year: string | null;
  goal: string | null;
  bio: string | null;
  joined: string | null;
  show_progress: boolean;
  lessons: Record<string, number> | null;
  drilling_sections: number | null;
  active_days_30: number | null;
  streak: number | null;
}

export default function PublicProfilePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [state, setState] = useState<"loading" | "missing" | "ok">("loading");
  const [p, setP] = useState<PublicProfile | null>(null);
  const [isMe, setIsMe] = useState(false);
  const [card, setCard] = useState<CardInfo | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) {
        router.push(`/login?redirect=${encodeURIComponent(`/u/${id}`)}`);
        return;
      }
      setIsMe(data.user.id === id);
      const [{ data: row, error }, cardRes] = await Promise.all([
        supabase.rpc("get_public_profile", { p_id: id }),
        supabase.rpc("get_card", { p_id: id }),
      ]);
      setCard((cardRes.data ?? null) as CardInfo | null);
      if (error || !row) {
        if (error) console.error("[public-profile] xəta:", error.message);
        setState("missing");
        return;
      }
      setP(row as PublicProfile);
      setState("ok");
    });
  }, [id, router]);

  if (state === "loading") {
    return (
      <main className="min-h-screen bg-[#080C18] flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-[#FF6B2B] border-t-transparent rounded-full animate-spin" />
      </main>
    );
  }

  if (state === "missing" || !p) {
    return (
      <main className="min-h-screen bg-[#080C18] flex items-center justify-center text-center px-6">
        <div>
          <p className="text-[#F0F4FF] font-['Space_Grotesk'] text-[1.2rem] font-bold mb-2">Profil tapılmadı</p>
          <Link href="/dashboard" className="text-[13px] text-[#FF6B2B] hover:underline font-['Space_Grotesk']">← Dashboard</Link>
        </div>
      </main>
    );
  }

  const name = p.full_name || "İstifadəçi";
  const initials = name.trim().split(" ").filter(Boolean).map((x) => x[0]).slice(0, 2).join("").toUpperCase() || "U";
  const meta = [p.study_year, p.major, p.university].filter(Boolean).join(" · ");
  const joined = p.joined ? new Date(p.joined).toLocaleDateString("az", { year: "numeric", month: "long" }) : "";
  const lessons = p.lessons ?? {};
  const lessonsTotal = Object.values(lessons).reduce((a, b) => a + b, 0);

  return (
    <main className="min-h-screen bg-[#080C18] text-[#F0F4FF]">
      <div className="max-w-[1080px] mx-auto px-6 py-10 grid gap-6 lg:grid-cols-[1fr_360px] items-start">
        <div className="min-w-0 lg:order-1 order-2">
        <div className="rounded-2xl border border-[rgba(255,255,255,0.07)] bg-[#0D1525] p-6 mb-5">
          <div className="flex items-start gap-5 flex-wrap">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#FF6B2B] to-[#FF8F5C] flex items-center justify-center text-[1.7rem] font-bold text-[#0A0F1E] font-['Space_Grotesk'] shrink-0">
              {initials}
            </div>
            <div className="flex-1 min-w-[220px]">
              <h1 className="font-['Space_Grotesk'] text-[1.6rem] font-bold leading-tight">{name}</h1>
              {meta && <p className="text-[14px] text-[#9DB0CC] font-['Space_Grotesk'] mt-1">{meta}</p>}
              {joined && <p className="text-[12px] text-[#6B82A0] font-['Space_Grotesk'] mt-1">{joined} tarixindən üzv</p>}
              {p.goal && (
                <p className="text-[13px] mt-3 font-['Space_Grotesk']"><span className="text-[#FF6B2B] font-semibold">Məqsəd: </span><span className="text-[#C5D3E8]">{p.goal}</span></p>
              )}
              {p.bio && <p className="text-[13px] text-[#9DB0CC] font-['Space_Grotesk'] mt-2 whitespace-pre-line">{p.bio}</p>}
            </div>
            {isMe && (
              <Link href="/profile" className="rounded-lg border border-[rgba(255,255,255,0.12)] px-4 py-2 text-[13px] font-semibold font-['Space_Grotesk'] text-[#C5D3E8] hover:border-[#FF6B2B] hover:text-[#FF6B2B] transition-colors">
                Redaktə et
              </Link>
            )}
          </div>
        </div>

        {!p.show_progress ? (
          <div className="rounded-2xl border border-[rgba(255,255,255,0.07)] bg-[#0D1525] p-5 text-[13px] text-[#6B82A0] font-['Space_Grotesk']">
            {isMe ? "Progressin gizlidir. Kabinetdə “Progressim başqalarına görünsün” seçimini aça bilərsən." : "Bu istifadəçi progressini gizli saxlayır."}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
              {[
                { k: "Tamamlanan dərs", v: String(lessonsTotal), c: "#34D399" },
                { k: "Ardıcıl gün", v: `${p.streak ?? 0} 🔥`, c: "#FBBF24" },
                { k: "Qazma bölməsi", v: `${p.drilling_sections ?? 0}/${DRILLING_SECTIONS.length}`, c: "#00D4FF" },
                { k: "Aktiv gün (30 gün)", v: String(p.active_days_30 ?? 0), c: "#FF6B2B" },
              ].map((s) => (
                <div key={s.k} className="rounded-2xl border border-[rgba(255,255,255,0.07)] bg-[#0D1525] p-4">
                  <p className="text-[11px] text-[#6B82A0] font-['Space_Grotesk'] mb-1">{s.k}</p>
                  <p className="text-[1.4rem] font-bold font-['Space_Grotesk']" style={{ color: s.c }}>{s.v}</p>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-[rgba(255,255,255,0.07)] bg-[#0D1525] p-5">
              <p className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#00D4FF] font-['Space_Grotesk'] mb-4">Mövzular</p>
              <div className="space-y-3.5">
                {TRACKS.map((t) => {
                  const done = lessons[t.slug] ?? 0;
                  return (
                    <div key={t.slug}>
                      <div className="flex justify-between text-[13px] font-['Space_Grotesk'] mb-1.5">
                        <span className="text-[#C5D3E8]">{t.icon} {t.name}</span>
                        <span style={{ color: t.color }}>{done}/{t.lessons.length}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[rgba(255,255,255,0.07)] overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${(done / t.lessons.length) * 100}%`, background: t.color }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
        </div>

        <aside className="lg:order-2 order-1 lg:sticky lg:top-24">
          <CardPanel
            fullName={name}
            themeId={cleanTheme(card?.card_theme)}
            roles={cleanRoles(card?.card_roles)}
            points={typeof card?.points === "number" ? card.points : null}
            since={sinceLabel(p.joined)}
            own={false}
          />
        </aside>
      </div>
    </main>
  );
}
