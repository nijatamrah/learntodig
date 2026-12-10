// Oyunçunun öz brauzerində saxlanan irəliləyiş: ssenari üzrə cəhd sayı və ən yaxşı xal.
// Yalnız rahatlıq üçündür (cihazlar arası sinxron deyil), liderbord isə serverdədir.

export interface Attempt { score: number; stars: number; at: number }
export interface ScenarioProgress { attempts: number; best: number; bestStars: number; last?: Attempt }
export type GameProgress = Record<string, ScenarioProgress>;

const key = (game: string) => `ld-games-${game}-v1`;

export function loadProgress(game: string): GameProgress {
  try {
    const raw = localStorage.getItem(key(game));
    return raw ? (JSON.parse(raw) as GameProgress) : {};
  } catch { return {}; }
}

/** Cəhdi yazır, əvvəlki cəhdi qaytarır (müqayisə üçün). */
export function recordAttempt(game: string, scenario: string, score: number, stars: number): Attempt | undefined {
  const all = loadProgress(game);
  const cur = all[scenario] ?? { attempts: 0, best: 0, bestStars: 0 };
  const prev = cur.last;
  all[scenario] = {
    attempts: cur.attempts + 1,
    best: Math.max(cur.best, score),
    bestStars: Math.max(cur.bestStars, stars),
    last: { score, stars, at: Date.now() },
  };
  try { localStorage.setItem(key(game), JSON.stringify(all)); } catch { /* yaddaş bağlıdır */ }
  return prev;
}
