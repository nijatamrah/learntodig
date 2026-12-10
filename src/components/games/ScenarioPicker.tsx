"use client";

import { ArrowRight, Star } from "lucide-react";
import type { GameProgress } from "@/lib/games/progress";

export interface ScenarioInfo {
  id: string;
  title: string;
  level: 1 | 2 | 3 | 4;
  summary: string;
  learn: string[];
}

const LEVEL = ["", "Başlanğıc", "Orta", "Çətin", "Ekspert"];

/** Ssenari seçimi: hər kartda səviyyə, nəyi öyrənəcəyin, ən yaxşı xal. */
export default function ScenarioPicker({ scenarios, progress, accent, onStart }: { scenarios: ScenarioInfo[]; progress: GameProgress; accent: string; onStart: (id: string) => void }) {
  // Tövsiyə: hələ 3 ulduz almadığın ilk ssenari
  const rec = scenarios.find((s) => (progress[s.id]?.bestStars ?? 0) < 3)?.id;
  return (
    <div>
      <p className="mb-3 text-[13px] font-bold text-white/70">Ssenari seç</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {scenarios.map((s) => {
          const p = progress[s.id];
          return (
            <button key={s.id} onClick={() => onStart(s.id)} className="ld-card ld-card-hover group flex flex-col rounded-2xl p-4 text-left" style={{ ["--ld-accent" as string]: accent }}>
              <div className="mb-2 flex items-center gap-2">
                <span className="flex gap-0.5" aria-label={`Səviyyə: ${LEVEL[s.level]}`}>{[1, 2, 3, 4].map((i) => <span key={i} className="h-1.5 w-3.5 rounded-full" style={{ background: i <= s.level ? accent : "rgba(255,255,255,0.12)" }} />)}</span>
                <span className="text-[11px] text-white/40">{LEVEL[s.level]}</span>
                {rec === s.id && <span className="ml-auto rounded-full px-2 py-0.5 text-[10.5px] font-bold" style={{ background: `${accent}22`, color: accent }}>Tövsiyə</span>}
              </div>
              <p className="text-[15px] font-bold">{s.title}</p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-white/50">{s.summary}</p>
              <ul className="mt-2.5 space-y-1 text-[12px] text-white/45">
                {s.learn.map((l) => <li key={l} className="flex gap-2"><span className="mt-[7px] h-1 w-1 shrink-0 rounded-full" style={{ background: accent }} />{l}</li>)}
              </ul>
              <div className="mt-3 flex items-center gap-2 pt-1 text-[12px]">
                {p ? (
                  <>
                    <span className="flex gap-0.5">{[1, 2, 3].map((i) => <Star key={i} size={12} className={i <= p.bestStars ? "text-[#FBBF24]" : "text-white/15"} fill={i <= p.bestStars ? "currentColor" : "none"} />)}</span>
                    <span className="text-white/45">ən yaxşı {p.best} · {p.attempts} cəhd</span>
                  </>
                ) : <span className="text-white/35">Hələ oynanmayıb</span>}
                <span className="ml-auto flex items-center gap-1 font-semibold transition-transform group-hover:translate-x-0.5" style={{ color: accent }}>Başla <ArrowRight size={14} /></span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Əvvəlki cəhdlə müqayisə sətri (nəticə ekranı üçün). */
export function CompareLine({ prev, score }: { prev?: { score: number }; score: number }) {
  if (!prev) return <p className="mt-2 text-[12.5px] text-white/40">Bu ssenarida ilk cəhdindir. Eyni yatağı yenidən oynayıb nəticəni müqayisə et.</p>;
  const d = score - prev.score;
  const c = d > 0 ? "#34D399" : d < 0 ? "#F87171" : "rgba(255,255,255,0.5)";
  return <p className="mt-2 text-[12.5px] text-white/50">Əvvəlki cəhd: <b className="text-white/70">{prev.score}</b> → indi <b className="text-white/70">{score}</b> <b style={{ color: c }}>({d > 0 ? "+" : ""}{d})</b></p>;
}
