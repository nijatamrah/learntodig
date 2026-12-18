// Qeydiyyat kartının temaları və etiketləri.
// Temalar yalnız rəng paletidir (loqo və ticarət nişanı yoxdur), şirkətlərlə əlaqə nəzərdə tutulmur.

export interface CardTheme {
  id: string;
  label: string;
  from: string; // kartın fon gradienti
  to: string;
  accent: string; // etiket, xətt, barkod
  ink: string; // kart üzərindəki mətn rəngi
  inkSoft: string;
}

export const CARD_THEMES: CardTheme[] = [
  { id: "learntodig", label: "LearntoDig", from: "#121a2e", to: "#0a0f1e", accent: "#ff6b2b", ink: "#f0f4ff", inkSoft: "rgba(240,244,255,0.6)" },
  { id: "bp", label: "BP", from: "#0b6b3a", to: "#064a28", accent: "#ffe600", ink: "#f4fff8", inkSoft: "rgba(244,255,248,0.68)" },
  { id: "shell", label: "Shell", from: "#fbce07", to: "#f0a500", accent: "#dd1d21", ink: "#2a1a00", inkSoft: "rgba(42,26,0,0.62)" },
  { id: "socar", label: "SOCAR", from: "#13509e", to: "#0a2f63", accent: "#ff8a3d", ink: "#f2f7ff", inkSoft: "rgba(242,247,255,0.68)" },
  { id: "aramco", label: "Aramco", from: "#0089c7", to: "#005a8c", accent: "#9fd13c", ink: "#f2fbff", inkSoft: "rgba(242,251,255,0.7)" },
  { id: "equinor", label: "Equinor", from: "#2a0f1a", to: "#120610", accent: "#ff1243", ink: "#fff1f4", inkSoft: "rgba(255,241,244,0.62)" },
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
