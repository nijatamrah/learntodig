// Qeydiyyat kartının temaları və etiketləri.
// Temalar yalnız rəng paletidir (loqo və ticarət nişanı yoxdur), şirkətlərlə əlaqə nəzərdə tutulmur.

export interface CardTheme {
  id: string;
  label: string;
  from: string; // kartın fon gradienti (çipdə də göstərilir)
  to: string;
  accent: string; // etiket, şəkil çərçivəsi
  onAccent: string; // etiketin üzərindəki mətn
  ink: string; // kart üzərindəki mətn rəngi
  inkSoft: string;
  photoBg: string;
  bg?: string; // tam fon (verilməyibsə from→to gradienti)
  band?: string; // kartın alt zolağı
  pattern?: "lotus" | "waves" | "arcs";
}

// Palitralar real korporativ kartlardan ilhamlanıb: rəng və sadə naxış, loqo yoxdur.
export const CARD_THEMES: CardTheme[] = [
  {
    id: "learntodig", label: "LearntoDig",
    from: "#17234a", to: "#0a0f1e", accent: "#ff6b2b", onAccent: "#0a0f1e",
    ink: "#f0f4ff", inkSoft: "rgba(240,244,255,0.62)", photoBg: "rgba(255,255,255,0.08)",
    bg: "radial-gradient(90% 70% at 100% 0%, rgba(255,107,43,0.30), transparent 62%), radial-gradient(70% 60% at 0% 100%, rgba(0,212,255,0.18), transparent 65%), linear-gradient(145deg, #17234a, #0a0f1e)",
    band: "linear-gradient(90deg, #ff6b2b, #ff9a6b 55%, #00d4ff)",
  },
  {
    id: "bp", label: "BP",
    from: "#00522a", to: "#00a94f", accent: "#d4f8dd", onAccent: "#00522a",
    ink: "#ffffff", inkSoft: "rgba(255,255,255,0.74)", photoBg: "rgba(255,255,255,0.14)",
    bg: "linear-gradient(120deg, #004a24 0%, #00803c 55%, #00a94f 100%)",
    pattern: "lotus",
  },
  {
    id: "socar", label: "SOCAR",
    from: "#23232b", to: "#050507", accent: "#d6a82b", onAccent: "#15151a",
    ink: "#f6f3ea", inkSoft: "rgba(246,243,234,0.62)", photoBg: "rgba(255,255,255,0.07)",
    bg: "linear-gradient(145deg, #26262e, #08080b 70%)",
    band: "linear-gradient(90deg, #1e90e0 0 33.3%, #e4003a 33.3% 66.6%, #7ac943 66.6%)",
    pattern: "waves",
  },
  {
    id: "aramco", label: "Aramco",
    from: "#38bdf0", to: "#0a7cc0", accent: "#ffd23f", onAccent: "#073e66",
    ink: "#ffffff", inkSoft: "rgba(255,255,255,0.78)", photoBg: "rgba(255,255,255,0.18)",
    bg: "linear-gradient(160deg, #3cc3f2 0%, #1196d6 55%, #0a7cc0 100%)",
    band: "linear-gradient(90deg, #f4c430 84%, #84bd00 84%)",
  },
  {
    id: "shell", label: "Shell",
    from: "#fbce07", to: "#dd1d21", accent: "#dd1d21", onAccent: "#ffffff",
    ink: "#1f1f1f", inkSoft: "rgba(31,31,31,0.58)", photoBg: "rgba(0,0,0,0.05)",
    bg: "linear-gradient(150deg, #ffffff, #ececec)",
    band: "linear-gradient(100deg, #fbce07 0 62%, #dd1d21 62%)",
    pattern: "arcs",
  },
  {
    id: "equinor", label: "Equinor",
    from: "#ffffff", to: "#e3153f", accent: "#e3153f", onAccent: "#ffffff",
    ink: "#1a1a1a", inkSoft: "rgba(26,26,26,0.55)", photoBg: "rgba(0,0,0,0.05)",
    bg: "linear-gradient(150deg, #ffffff, #f0f0f0)",
    band: "#e3153f",
  },
];

export const CARD_ROLES = [
  { id: "geolog", label: "Geoloq" },
  { id: "driller", label: "Driller" },
  { id: "reservoir", label: "Rezervuar müh." },
  { id: "production", label: "Hasilat müh." },
  { id: "petrophysics", label: "Petrofizik" },
  { id: "hse", label: "HSE" },
  { id: "student", label: "Tələbə" },
] as const;

export type CardRoleId = (typeof CARD_ROLES)[number]["id"];
export const MAX_CARD_ROLES = 2;

export function themeById(id: string): CardTheme {
  return CARD_THEMES.find((t) => t.id === id) ?? CARD_THEMES[0];
}

// "Nicat Əmrahlı" -> ad: "Nicat", soyad: "Əmrahlı". Üç və artıq sözdə soyad qalan hissədir.
export function splitName(full: string): { first: string; last: string } {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first: "", last: "" };
  // Boşluqla bitibsə, istifadəçi soyadı yazmağa hazırlaşır; boşluğu saxlayırıq ki, kart tərpənməsin
  return { first: parts[0], last: parts.slice(1).join(" ") };
}

// Kartdakı bəzək barkodu üçün addan sabit ədədlər (təsadüfi görünür, amma eyni ad eyni nəticə verir)
export function barcodeBars(seed: string, count = 34): number[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    h = Math.imul(h ^ (h >>> 13), 1274126177) + i;
    out.push(1 + (Math.abs(h) % 3));
  }
  return out;
}

// Rütbələr: xal = dərs x10 + tamamlanan bölmə x20 + oyun nəticəsi x8 (SQL-də hesablanır, bax 011_card.sql)
export const RANKS = [
  { min: 0, label: "Yeni gələn" },
  { min: 30, label: "Stajyor" },
  { min: 120, label: "Kiçik mühəndis" },
  { min: 280, label: "Mühəndis" },
  { min: 480, label: "Baş mühəndis" },
  { min: 720, label: "Layihə rəhbəri" },
] as const;

export function rankFor(points: number): { label: string; index: number; next: { label: string; min: number } | null; progress: number } {
  let index = 0;
  for (let i = 0; i < RANKS.length; i++) if (points >= RANKS[i].min) index = i;
  const cur = RANKS[index];
  const next = RANKS[index + 1] ?? null;
  const progress = next ? (points - cur.min) / (next.min - cur.min) : 1;
  return { label: cur.label, index, next: next ? { label: next.label, min: next.min } : null, progress };
}

export interface CardInfo {
  card_theme: string;
  card_roles: string[];
  points: number | null;
  lessons: number | null;
  sections: number | null;
  runs: number | null;
}

const AZ_MONTHS = ["Yan", "Fev", "Mar", "Apr", "May", "İyn", "İyl", "Avq", "Sen", "Okt", "Noy", "Dek"];
export function sinceLabel(iso: string | null | undefined): string {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return "";
  return `${AZ_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function cleanTheme(v: unknown): string {
  return typeof v === "string" && CARD_THEMES.some((t) => t.id === v) ? v : "learntodig";
}
export function cleanRoles(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const ok = new Set<string>(CARD_ROLES.map((r) => r.id));
  return v.filter((r): r is string => typeof r === "string" && ok.has(r)).slice(0, MAX_CARD_ROLES);
}
