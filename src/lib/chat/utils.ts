export function initials(name: string | null | undefined): string {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return parts.slice(0, 2).map((p) => p[0]).join("").toUpperCase();
}

const AVATAR_GRADIENTS = [
  ["#FF6B2B", "#FF8F5C"],
  ["#00D4FF", "#34D399"],
  ["#A78BFA", "#F472B6"],
  ["#FBBF24", "#FB923C"],
  ["#34D399", "#22D3EE"],
  ["#60A5FA", "#A78BFA"],
];

export function avatarGradient(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const [a, b] = AVATAR_GRADIENTS[h % AVATAR_GRADIENTS.length];
  return `linear-gradient(135deg, ${a}, ${b})`;
}

const timeFmt = new Intl.DateTimeFormat("az-AZ", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Baku" });
const dayFmt = new Intl.DateTimeFormat("az-AZ", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Baku" });
const shortFmt = new Intl.DateTimeFormat("az-AZ", { day: "2-digit", month: "2-digit", timeZone: "Asia/Baku" });
const dayKeyFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Baku" });

function validDate(iso: string | Date | null | undefined): Date | null {
  if (!iso) return null;
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatTime(iso: string): string {
  const d = validDate(iso);
  return d ? timeFmt.format(d) : "";
}

export function dayKey(iso: string | Date): string {
  const d = validDate(iso);
  return d ? dayKeyFmt.format(d) : "";
}

export function dayLabel(iso: string): string {
  const key = dayKey(iso);
  const now = new Date();
  if (key === dayKey(now)) return "Bu gün";
  if (key === dayKey(new Date(now.getTime() - 86400000))) return "Dünən";
  const d = validDate(iso);
  return d ? dayFmt.format(d) : "";
}

/** Siyahı üçün: bu gün -> saat, dünən -> "Dünən", əks halda gün.ay */
export function listTime(iso: string): string {
  const key = dayKey(iso);
  const now = new Date();
  if (key === dayKey(now)) return formatTime(iso);
  if (key === dayKey(new Date(now.getTime() - 86400000))) return "Dünən";
  const d = validDate(iso);
  return d ? shortFmt.format(d) : "";
}

const URL_RE = /(https?:\/\/[^\s<>"']+)/g;

/** Mətni parçalara bölür: yalnız http(s) linklər link olur (XSS yoxdur, React mətni escape edir). */
export function splitLinks(text: string): { text: string; href?: string }[] {
  const out: { text: string; href?: string }[] = [];
  let last = 0;
  for (const m of text.matchAll(URL_RE)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push({ text: text.slice(last, idx) });
    let url = m[0];
    let trail = "";
    const t = url.match(/[.,;:!?)\]]+$/);
    if (t) { trail = t[0]; url = url.slice(0, -trail.length); }
    out.push({ text: url, href: url });
    if (trail) out.push({ text: trail });
    last = idx + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

export function previewOf(m: { content: string; imagePath: string | null; deletedAt: string | null }): string {
  if (m.deletedAt) return "Mesaj silindi";
  if (m.imagePath && !m.content.trim()) return "📷 Şəkil";
  return m.content;
}
