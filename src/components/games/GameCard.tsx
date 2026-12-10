import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";
import type { CSSProperties } from "react";
import type { GameDef } from "@/lib/games/registry";
import { starsFor } from "@/lib/games/registry";
import Stars from "./Stars";

interface Props {
  game: GameDef;
  best: number | null;
  featured?: boolean;
}

export default function GameCard({ game, best, featured }: Props) {
  const live = game.status === "live";
  const stars = starsFor(game, best);
  const style = { "--ld-accent": game.accent } as CSSProperties;

  const body = (
    <div
      style={style}
      className={`ld-card ${live ? "ld-card-hover" : ""} relative h-full overflow-hidden rounded-2xl p-6 ${
        featured ? "md:p-8" : ""
      } ${live ? "" : "opacity-60"}`}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full blur-3xl"
        style={{ background: `${game.accent}22` }}
      />
      <div className="relative flex items-start justify-between gap-3">
        <span
          className="flex h-12 w-12 items-center justify-center rounded-xl text-2xl"
          style={{ background: `${game.accent}1a`, border: `1px solid ${game.accent}40` }}
        >
          {game.icon}
        </span>
        {live ? (
          best !== null ? <Stars count={stars} color={game.accent} /> : null
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full border border-white/10 px-2.5 py-1 text-[11px] font-semibold text-[var(--ld-muted)]">
            <Lock size={11} /> Tezliklə
          </span>
        )}
      </div>

      <p className="ld-eyebrow relative mt-5">{game.role}</p>
      <h3 className={`ld-heading relative mt-1 font-bold ${featured ? "text-[1.7rem]" : "text-xl"}`}>{game.title}</h3>
      <p className="relative mt-2 text-sm leading-relaxed text-[var(--ld-muted)]">{game.tagline}</p>

      <ul className="relative mt-4 flex flex-wrap gap-1.5">
        {game.skills.map((s) => (
          <li key={s} className="rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-1 text-[11px] text-[var(--ld-muted)]">
            {s}
          </li>
        ))}
      </ul>

      <div className="relative mt-6 flex items-center justify-between">
        {live ? (
          <>
            <span className="ld-btn ld-btn-primary px-4 py-2 text-sm" style={{ background: game.accent, color: "#080c18", boxShadow: "none" }}>
              {best !== null ? "Yenidən oyna" : "Oyna"} <ArrowRight size={15} />
            </span>
            {best !== null && (
              <span className="text-xs text-[var(--ld-muted)]">
                Ən yaxşı: <b className="text-[var(--ld-text)]">{best}</b>
              </span>
            )}
          </>
        ) : (
          <span className="text-xs text-[var(--ld-faint)]">Hazırlanır</span>
        )}
      </div>
    </div>
  );

  return live ? (
    <Link href={game.href} className="ld-focus block h-full rounded-2xl">
      {body}
    </Link>
  ) : (
    <div aria-disabled className="h-full">{body}</div>
  );
}
