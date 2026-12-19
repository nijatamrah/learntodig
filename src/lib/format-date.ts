// Saytda bütün tarixlər gün/ay/il formatında göstərilir: 18/12/2026 (Bakı vaxtı ilə).
// Brauzerin "az" lokalı "2026 M12 18" kimi yazdığı üçün Intl lokalına güvənmirik.

const BAKU = "Asia/Baku";

function parts(d: Date): { dd: string; mm: string; yyyy: string } {
  const f = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: BAKU }).formatToParts(d);
  const get = (t: string) => f.find((p) => p.type === t)?.value ?? "";
  return { dd: get("day"), mm: get("month"), yyyy: get("year") };
}

function toDate(v: string | Date | null | undefined): Date | null {
  if (!v) return null;
  const d = typeof v === "string" ? new Date(v) : v;
  return Number.isNaN(d.getTime()) ? null : d;
}

/** 18/12/2026 */
export function formatDate(v: string | Date | null | undefined): string {
  const d = toDate(v);
  if (!d) return "";
  const p = parts(d);
  return `${p.dd}/${p.mm}/${p.yyyy}`;
}

/** 18/12 (siyahılar üçün qısa) */
export function formatDayMonth(v: string | Date | null | undefined): string {
  const d = toDate(v);
  if (!d) return "";
  const p = parts(d);
  return `${p.dd}/${p.mm}`;
}
