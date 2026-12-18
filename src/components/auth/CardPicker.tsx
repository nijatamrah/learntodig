"use client";

import { CARD_ROLES, CARD_THEMES, MAX_CARD_ROLES } from "@/lib/id-card";

interface Props {
  themeId: string;
  roles: string[];
  onTheme: (id: string) => void;
  onRoles: (roles: string[]) => void;
  className?: string;
}

// Kartın temasını və etiketlərini seçmək üçün (qeydiyyat və profil)
export default function CardPicker({ themeId, roles, onTheme, onRoles, className = "" }: Props) {
  function toggleRole(id: string) {
    onRoles(roles.includes(id) ? roles.filter((r) => r !== id) : [...roles, id].slice(-MAX_CARD_ROLES));
  }
  return (
    <div className={className}>
      <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-white/40">Kart teması</p>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Kart teması">
        {CARD_THEMES.map((t) => (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={themeId === t.id}
            onClick={() => onTheme(t.id)}
            className={`ld-focus flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[12px] font-semibold transition ${themeId === t.id ? "border-white/60 bg-white/10 text-white" : "border-white/10 text-white/55 hover:text-white"}`}
          >
            <span className="h-3.5 w-3.5 rounded-full" style={{ background: `linear-gradient(135deg, ${t.from} 50%, ${t.accent} 50%)`, boxShadow: "0 0 0 1px rgba(255,255,255,0.25)" }} />
            {t.label}
          </button>
        ))}
      </div>

      <p className="mb-2 mt-4 text-[11px] font-bold uppercase tracking-[0.16em] text-white/40">
        Etiketlər <span className="normal-case tracking-normal text-white/30">(ən çox {MAX_CARD_ROLES})</span>
      </p>
      <div className="flex flex-wrap gap-2">
        {CARD_ROLES.map((r) => {
          const on = roles.includes(r.id);
          return (
            <button
              key={r.id}
              type="button"
              aria-pressed={on}
              onClick={() => toggleRole(r.id)}
              className={`ld-focus rounded-full border px-3 py-1.5 text-[12px] font-semibold transition ${on ? "border-[#FF6B2B] bg-[#FF6B2B]/15 text-white" : "border-white/10 text-white/55 hover:text-white"}`}
            >
              {r.label}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-[10.5px] leading-snug text-white/30">Temalar yalnız rəng paletidir; adı çəkilən şirkətlərlə rəsmi əlaqəmiz yoxdur.</p>
    </div>
  );
}
