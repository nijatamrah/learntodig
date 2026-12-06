// URL-i izləmə növünə çevirir. null qaytarırsa, bu səhifə izlənmir.

export interface PathInfo {
  kind: "lesson" | "track" | "module" | "module-section" | "equipment" | "game" | "fields" | "other";
  track: string | null;
  item: string | null;
}

export function classifyPath(pathname: string): PathInfo | null {
  const p = pathname.split("?")[0].replace(/\/+$/, "") || "/";
  const seg = p.split("/").filter(Boolean);

  if (seg[0] === "learn") {
    if (seg.length >= 3) return { kind: "lesson", track: seg[1], item: seg[2] };
    if (seg.length === 2) return { kind: "track", track: seg[1], item: null };
    return null;
  }
  if (seg[0] === "modules" && seg.length >= 2) {
    if (seg.length >= 3) return { kind: "module-section", track: seg[1], item: seg[2] };
    return { kind: "module", track: seg[1], item: null };
  }
  if (seg[0] === "equipment") return { kind: "equipment", track: null, item: seg[1] ?? null };
  if (seg[0] === "game") return { kind: "game", track: null, item: null };
  if (seg[0] === "azerbaijan-fields") return { kind: "fields", track: null, item: seg[1] ?? null };
  return null;
}

/** Bakı vaxtı ilə YYYY-MM-DD (server funksiyası ilə eyni gün anlayışı) */
export function bakuDay(d: Date = new Date()): string {
  return d.toLocaleDateString("en-CA", { timeZone: "Asia/Baku" });
}
