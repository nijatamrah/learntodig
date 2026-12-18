"use client";

import { useRef } from "react";
import { CARD_ROLES, barcodeBars, splitName, themeById } from "@/lib/id-card";

interface Props {
  fullName: string;
  themeId: string;
  roles: string[];
  typing?: boolean; // ad sahəsi fokusdadır: yanıb-sönən kursor göstər
  rank?: string | null; // rütbə (profil kartında "Üzv kartı" əvəzinə göstərilir)
  since?: string; // "Dek 2026" kimi; verilməsə cari ay
  className?: string;
}

const MONTHS = ["Yan", "Fev", "Mar", "Apr", "May", "İyn", "İyl", "Avq", "Sen", "Okt", "Noy", "Dek"];

export default function IdCard({ fullName, themeId, roles, typing = false, rank, since: sinceProp, className = "" }: Props) {
  const t = themeById(themeId);
  const { first, last } = splitName(fullName);
  const ref = useRef<HTMLDivElement>(null);
  const now = new Date();
  const since = sinceProp ?? `${MONTHS[now.getMonth()]} ${now.getFullYear()}`;
  const initials = ((first[0] ?? "") + (last[0] ?? "")).toUpperCase();
  const bars = barcodeBars(fullName.trim().toLowerCase() || "learntodig");
  const caretOnLast = typing && !!last;
  const caretOnFirst = typing && !last;

  // İşarənin sürətinə uyğun yüngül 3D əyilmə (yalnız siçanla, hərəkət azaldılıbsa söndürülür)
  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    const el = ref.current;
    if (!el || e.pointerType !== "mouse") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--rx", `${(-y * 9).toFixed(2)}deg`);
    el.style.setProperty("--ry", `${(x * 11).toFixed(2)}deg`);
    el.style.setProperty("--sx", `${((x + 0.5) * 100).toFixed(0)}%`);
  }
  function onLeave() {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
    el.style.setProperty("--sx", "30%");
  }

  const nameSize = first.length > 12 ? "text-[1.35rem]" : first.length > 8 ? "text-[1.7rem]" : "text-[2.1rem]";
  const lastSize = last.length > 14 ? "text-[1.05rem]" : last.length > 9 ? "text-[1.3rem]" : "text-[1.6rem]";

  return (
    <div className={`mx-auto w-full max-w-[340px] ${className}`} aria-hidden="true">
      {/* Boyunbağı: kartı asılmış göstərir */}
      <div className="mx-auto h-9 w-[3px] rounded-full" style={{ background: `linear-gradient(${t.accent}, transparent)` }} />
      <div className="ld-float" style={{ perspective: 900 }}>
        <div
          ref={ref}
          onPointerMove={onMove}
          onPointerLeave={onLeave}
          className={`ld-idcard relative overflow-hidden rounded-[22px] p-5 ${t.band ? "pb-8" : ""}`}
          style={{
            background: t.bg ?? `linear-gradient(145deg, ${t.from}, ${t.to})`,
            color: t.ink,
            boxShadow: "0 28px 60px -24px rgba(0,0,0,0.75), 0 0 0 1px rgba(255,255,255,0.12) inset",
          }}
        >
          {t.pattern && <Pattern kind={t.pattern} />}
          {t.band && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2.5" style={{ background: t.band }} />}
          {/* Bərkidici yuva */}
          <div className="absolute left-1/2 top-2.5 h-2 w-14 -translate-x-1/2 rounded-full" style={{ background: "rgba(0,0,0,0.35)", boxShadow: "0 1px 0 rgba(255,255,255,0.18)" }} />

          <div className="relative">
          <div className="mt-3 flex items-center justify-between text-[9.5px] font-bold uppercase tracking-[0.2em]" style={{ color: t.inkSoft }}>
            <span>LearntoDig</span>
            <span style={rank ? { color: t.accent } : undefined}>{rank ?? "Üzv kartı"}</span>
          </div>

          <div className="mt-4 flex gap-4">
            {/* Şəkil qutusu */}
            <div
              className="flex h-[92px] w-[78px] shrink-0 items-center justify-center rounded-xl text-[1.7rem] font-bold"
              style={{ background: t.photoBg, border: `1.5px solid ${t.accent}`, color: t.accent, fontFamily: '"Space Grotesk", sans-serif' }}
            >
              {initials ? (
                <span key={initials} className="ld-pop">{initials}</span>
              ) : (
                <svg viewBox="0 0 24 24" className="h-9 w-9 opacity-60" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                  <circle cx="12" cy="9" r="3.6" />
                  <path d="M4.5 20c.8-3.6 3.9-5.4 7.5-5.4s6.7 1.8 7.5 5.4" />
                </svg>
              )}
            </div>

            {/* Ad (yuxarı), soyad (aşağı), sağa yaslanmış */}
            <div className="flex min-w-0 flex-1 flex-col justify-between text-right" style={{ fontFamily: '"Space Grotesk", sans-serif' }}>
              <p className={`truncate font-bold leading-tight ${nameSize}`} style={{ minHeight: "2.4rem" }}>
                {first || <span style={{ color: t.inkSoft, opacity: 0.55 }}>Adın</span>}
                {caretOnFirst && <span className="ld-caret" style={{ background: t.accent }} />}
              </p>
              <p className={`truncate font-semibold leading-tight ${lastSize}`} style={{ minHeight: "2rem", color: last ? t.ink : t.inkSoft }}>
                {last || <span style={{ opacity: 0.55 }}>Soyadın</span>}
                {caretOnLast && <span className="ld-caret" style={{ background: t.accent }} />}
              </p>
            </div>
          </div>

          {/* Etiketlər */}
          <div className="mt-4 flex min-h-[26px] flex-wrap gap-1.5">
            {roles.length === 0 ? (
              <span className="rounded-full border border-dashed px-2.5 py-1 text-[10.5px] font-semibold" style={{ borderColor: t.inkSoft, color: t.inkSoft }}>etiket seç</span>
            ) : (
              roles.map((r) => (
                <span key={r} className="ld-pop rounded-full px-2.5 py-1 text-[10.5px] font-bold" style={{ background: t.accent, color: t.onAccent }}>
                  {CARD_ROLES.find((x) => x.id === r)?.label ?? r}
                </span>
              ))
            )}
          </div>

          {/* Barkod və tarix */}
          <div className="mt-4 flex items-end justify-between gap-3">
            <div className="flex h-8 items-end gap-[2px]">
              {bars.map((w, i) => (
                <span key={i} className="block h-full rounded-[1px]" style={{ width: w, background: t.ink, opacity: 0.75 }} />
              ))}
            </div>
            <p className="shrink-0 text-right text-[9.5px] font-semibold uppercase leading-tight tracking-wider" style={{ color: t.inkSoft }}>
              Qoşulma
              <br />
              <span style={{ color: t.ink }}>{since}</span>
            </p>
          </div>
          </div>
          <div className="ld-idcard-sheen" />
        </div>
      </div>
    </div>
  );
}

// Kartın fonundakı yüngül naxış (korporativ kartlardan ilhamlanıb, loqo deyil)
function Pattern({ kind }: { kind: "lotus" | "waves" | "arcs" }) {
  const common = { className: "pointer-events-none absolute inset-0 h-full w-full", viewBox: "0 0 340 260", preserveAspectRatio: "xMidYMid slice", fill: "none" } as const;
  if (kind === "lotus") {
    return (
      <svg {...common}>
        {[-60, -40, -20, 0, 20, 40, 60].map((a) => (
          <ellipse key={a} cx="170" cy="250" rx="46" ry="150" transform={`rotate(${a} 170 280)`} stroke="rgba(255,255,255,0.11)" strokeWidth="1.2" />
        ))}
      </svg>
    );
  }
  if (kind === "waves") {
    return (
      <svg {...common}>
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} d={`M-10 ${20 + i * 30} Q 40 ${i * 30} 85 ${20 + i * 30} T 180 ${20 + i * 30} T 275 ${20 + i * 30} T 360 ${20 + i * 30}`} stroke="rgba(255,255,255,0.055)" strokeWidth="1.4" />
        ))}
      </svg>
    );
  }
  return (
    <svg {...common}>
      {[60, 100, 140, 180, 220].map((r) => (
        <circle key={r} cx="70" cy="290" r={r} stroke="rgba(221,29,33,0.09)" strokeWidth="1.4" />
      ))}
    </svg>
  );
}
