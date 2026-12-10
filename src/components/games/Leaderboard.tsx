"use client";

import { useEffect, useState } from "react";
import { Trophy } from "lucide-react";
import { GAMES, type GameDef } from "@/lib/games/registry";
import { fetchTop, type ScoreRow } from "@/lib/games/scores";

const LIVE = GAMES.filter((g) => g.status === "live");

export default function Leaderboard() {
  const [active, setActive] = useState<GameDef>(LIVE[0]);
  const [rows, setRows] = useState<ScoreRow[] | null>(null);

  useEffect(() => {
    let alive = true;
    setRows(null);
    fetchTop(active.moduleName, 10).then((r) => alive && setRows(r));
    return () => {
      alive = false;
    };
  }, [active]);

  return (
    <section className="ld-glass rounded-2xl p-5 md:p-7" aria-labelledby="lb-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="lb-title" className="ld-heading flex items-center gap-2 text-xl font-bold">
          <Trophy size={18} className="text-[var(--ld-amber)]" /> Liderbord
        </h2>
        <div className="flex flex-wrap gap-1 rounded-xl border border-white/[0.08] bg-[var(--ld-surface)] p-1" role="tablist">
          {LIVE.map((g) => (
            <button
              key={g.id}
              role="tab"
              aria-selected={g.id === active.id}
              onClick={() => setActive(g)}
              className="rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-colors"
              style={g.id === active.id ? { background: g.accent, color: "#080c18" } : { color: "var(--ld-muted)" }}
            >
              {g.title}
            </button>
          ))}
        </div>
      </div>

      <ol className="mt-5 space-y-1.5">
        {rows === null && <li className="py-6 text-center text-sm text-[var(--ld-faint)]">Yüklənir…</li>}
        {rows?.length === 0 && (
          <li className="py-6 text-center text-sm text-[var(--ld-faint)]">Hələ nəticə yoxdur. İlk sən ol.</li>
        )}
        {rows?.map((r, i) => (
          <li
            key={i}
            className="flex items-center gap-3 rounded-xl border border-white/[0.05] bg-white/[0.02] px-4 py-2.5"
          >
            <span
              className="w-6 text-center text-sm font-bold"
              style={{ color: i < 3 ? active.accent : "var(--ld-faint)" }}
            >
              {i + 1}
            </span>
            <span className="flex-1 truncate text-sm">{r.full_name || "Anonymous"}</span>
            <span className="text-sm font-bold" style={{ color: active.accent }}>
              {r.score}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
