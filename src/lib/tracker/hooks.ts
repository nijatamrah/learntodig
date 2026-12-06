"use client";

import { useEffect, useState } from "react";
import { getCompletedLessons } from "./api";

/** Bir mövzu üçün tamamlanmış dərslərin slug-ları. Login yoxdursa boş set. */
export function useCompletedLessons(track: string): Set<string> {
  const [done, setDone] = useState<Set<string>>(new Set());
  useEffect(() => {
    let alive = true;
    getCompletedLessons(track).then((rows) => {
      if (alive) setDone(new Set(rows.map((r) => r.lesson)));
    });
    return () => {
      alive = false;
    };
  }, [track]);
  return done;
}

/** Bütün mövzular üzrə tamamlanan dərs sayı: { drilling: 3, ... } */
export function useCompletedCounts(): Record<string, number> {
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    let alive = true;
    getCompletedLessons().then((rows) => {
      if (!alive) return;
      const c: Record<string, number> = {};
      rows.forEach((r) => (c[r.track] = (c[r.track] ?? 0) + 1));
      setCounts(c);
    });
    return () => {
      alive = false;
    };
  }, []);
  return counts;
}
