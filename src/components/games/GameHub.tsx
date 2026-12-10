"use client";

import { useEffect, useState } from "react";
import { GAMES } from "@/lib/games/registry";
import { fetchMyBests } from "@/lib/games/scores";
import GameCard from "./GameCard";
import Leaderboard from "./Leaderboard";

export default function GameHub() {
  const [bests, setBests] = useState<Record<string, number>>({});
  useEffect(() => {
    let alive = true;
    fetchMyBests().then((b) => alive && setBests(b));
    return () => {
      alive = false;
    };
  }, []);

  const main = GAMES.filter((g) => !g.legacy);
  const legacy = GAMES.filter((g) => g.legacy);

  return (
    <div className="ld-page relative min-h-screen overflow-hidden">
      <div aria-hidden className="ld-aurora pointer-events-none absolute inset-0" />
      <div aria-hidden className="ld-grid pointer-events-none absolute inset-0" />

      <div className="relative mx-auto max-w-6xl px-5 pb-20 pt-14 md:px-8">
        <header className="ld-fade-up max-w-2xl">
          <p className="ld-eyebrow">{"// Oyun mərkəzi"}</p>
          <h1 className="ld-heading mt-3 text-4xl font-bold leading-tight md:text-5xl">
            Peşəni <span className="ld-gradient-text">oynayaraq</span> öyrən
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-[var(--ld-muted)]">
            Hər oyun neft-qaz zəncirinin bir peşəsidir. Real qərarlar, real nəticələr. Yanlış seçimdən sonra səni uyğun dərsə yönləndiririk.
          </p>
        </header>

        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {main.map((g, i) => (
            <div key={g.id} className="ld-fade-up" style={{ animationDelay: `${i * 70}ms` }}>
              <GameCard game={g} best={bests[g.moduleName] ?? null} featured={i === 0} />
            </div>
          ))}
        </div>

        <div className="mt-10">
          <p className="ld-eyebrow mb-3" style={{ color: "var(--ld-muted)" }}>Arxiv</p>
          <div className="grid gap-5 md:grid-cols-2">
            {legacy.map((g) => (
              <GameCard key={g.id} game={g} best={bests[g.moduleName] ?? null} />
            ))}
          </div>
        </div>

        <div className="mt-12">
          <Leaderboard />
        </div>
      </div>
    </div>
  );
}
