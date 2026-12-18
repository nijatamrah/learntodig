import { CARD_ROLES, barcodeBars, splitName, themeById, type CardTheme } from "@/lib/id-card";

// Kartı canvas ilə PNG-yə çevirir (LinkedIn / Instagram üçün 1080x1350).
// Əlavə kitabxana lazım deyil. Görünüş IdCard.tsx ilə uyğun saxlanılmalıdır.

interface Grad { angle: number; stops: [number, string][] }
interface Look { base: Grad; glows?: { x: number; y: number; r: number; color: string }[]; band?: [number, number, string][] }

const LOOK: Record<string, Look> = {
  learntodig: {
    base: { angle: 145, stops: [[0, "#17234a"], [1, "#0a0f1e"]] },
    glows: [{ x: 1, y: 0, r: 0.62, color: "rgba(255,107,43,0.30)" }, { x: 0, y: 1, r: 0.55, color: "rgba(0,212,255,0.18)" }],
    band: [[0, 0.55, "#ff6b2b"], [0.55, 1, "#00d4ff"]],
  },
  bp: { base: { angle: 120, stops: [[0, "#004a24"], [0.55, "#00803c"], [1, "#00a94f"]] } },
  socar: {
    base: { angle: 145, stops: [[0, "#26262e"], [0.7, "#08080b"], [1, "#08080b"]] },
    band: [[0, 1 / 3, "#1e90e0"], [1 / 3, 2 / 3, "#e4003a"], [2 / 3, 1, "#7ac943"]],
  },
  aramco: { base: { angle: 160, stops: [[0, "#3cc3f2"], [0.55, "#1196d6"], [1, "#0a7cc0"]] }, band: [[0, 0.84, "#f4c430"], [0.84, 1, "#84bd00"]] },
  shell: { base: { angle: 150, stops: [[0, "#ffffff"], [1, "#ececec"]] }, band: [[0, 0.62, "#fbce07"], [0.62, 1, "#dd1d21"]] },
  equinor: { base: { angle: 150, stops: [[0, "#ffffff"], [1, "#f0f0f0"]] }, band: [[0, 1, "#e3153f"]] },
};

const WAVES = Array.from({ length: 9 }, (_, i) => `M-10 ${20 + i * 30} Q 40 ${i * 30} 85 ${20 + i * 30} T 180 ${20 + i * 30} T 275 ${20 + i * 30} T 360 ${20 + i * 30}`);

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function linear(ctx: CanvasRenderingContext2D, g: Grad, x: number, y: number, w: number, h: number) {
  const a = (g.angle * Math.PI) / 180;
  const dx = Math.sin(a), dy = -Math.cos(a);
  const len = Math.abs(w * dx) + Math.abs(h * dy);
  const cx = x + w / 2, cy = y + h / 2;
  const grad = ctx.createLinearGradient(cx - (dx * len) / 2, cy - (dy * len) / 2, cx + (dx * len) / 2, cy + (dy * len) / 2);
  g.stops.forEach(([p, c]) => grad.addColorStop(p, c));
  return grad;
}

function setSpacing(ctx: CanvasRenderingContext2D, px: number) {
  (ctx as unknown as { letterSpacing: string }).letterSpacing = `${px}px`;
}

// Mətn sığmırsa şrifti kiçildir
function fit(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, maxW: number, family: string): number {
  let s = size;
  for (; s > 10; s -= 1) {
    ctx.font = `${weight} ${s}px ${family}`;
    if (ctx.measureText(text).width <= maxW) break;
  }
  return s;
}

export interface CardImageInput {
  fullName: string;
  themeId: string;
  roles: string[];
  rank?: string | null;
  since: string;
}

export async function renderCardPng(input: CardImageInput): Promise<Blob> {
  const t: CardTheme = themeById(input.themeId);
  const look = LOOK[t.id] ?? LOOK.learntodig;
  const FAM = '"Space Grotesk", Inter, system-ui, sans-serif';
  try {
    await Promise.all([document.fonts.load(`700 40px "Space Grotesk"`), document.fonts.load(`600 40px "Space Grotesk"`)]);
  } catch {
    /* şrift yüklənməsə sistem şrifti istifadə olunur */
  }

  const W = 1080, H = 1350;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("canvas yoxdur");

  // Fon
  ctx.fillStyle = "#080c18";
  ctx.fillRect(0, 0, W, H);
  const glowA = ctx.createRadialGradient(150, 0, 0, 150, 0, 760);
  glowA.addColorStop(0, "rgba(255,107,43,0.20)");
  glowA.addColorStop(1, "rgba(255,107,43,0)");
  ctx.fillStyle = glowA;
  ctx.fillRect(0, 0, W, H);
  const glowB = ctx.createRadialGradient(980, 120, 0, 980, 120, 680);
  glowB.addColorStop(0, "rgba(0,212,255,0.14)");
  glowB.addColorStop(1, "rgba(0,212,255,0)");
  ctx.fillStyle = glowB;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(255,255,255,0.035)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 54) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y <= H; y += 54) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

  // Kart ölçüləri (kart koordinatları 340 eninə qarşı)
  const hasBand = !!look.band;
  const CW = 340, CH = hasBand ? 270 : 262;
  const k = 900 / CW;
  const cardX = (W - 900) / 2;
  const cardY = 340;

  // Boyunbağı
  const lan = ctx.createLinearGradient(0, 0, 0, cardY);
  lan.addColorStop(0, "rgba(255,255,255,0)");
  lan.addColorStop(1, t.accent);
  ctx.fillStyle = lan;
  ctx.fillRect(W / 2 - 4, 0, 8, cardY + 4);

  ctx.save();
  ctx.translate(cardX, cardY);
  ctx.scale(k, k);

  // kölgə
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.7)";
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 26;
  rr(ctx, 0, 0, CW, CH, 22);
  ctx.fillStyle = "#000";
  ctx.fill();
  ctx.restore();

  rr(ctx, 0, 0, CW, CH, 22);
  ctx.clip();
  ctx.fillStyle = linear(ctx, look.base, 0, 0, CW, CH);
  ctx.fillRect(0, 0, CW, CH);
  look.glows?.forEach((g) => {
    const rg = ctx.createRadialGradient(g.x * CW, g.y * CH, 0, g.x * CW, g.y * CH, g.r * CW);
    rg.addColorStop(0, g.color);
    rg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, CW, CH);
  });

  // Naxış
  ctx.lineWidth = 1.2;
  if (t.pattern === "lotus") {
    ctx.strokeStyle = "rgba(255,255,255,0.11)";
    for (const a of [-60, -40, -20, 0, 20, 40, 60]) {
      ctx.save();
      ctx.translate(170, 280);
      ctx.rotate((a * Math.PI) / 180);
      ctx.translate(-170, -280);
      ctx.beginPath();
      ctx.ellipse(170, 250, 46, 150, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  } else if (t.pattern === "waves") {
    ctx.strokeStyle = "rgba(255,255,255,0.055)";
    ctx.lineWidth = 1.4;
    WAVES.forEach((d) => ctx.stroke(new Path2D(d)));
  } else if (t.pattern === "arcs") {
    ctx.strokeStyle = "rgba(221,29,33,0.09)";
    ctx.lineWidth = 1.4;
    for (const r of [60, 100, 140, 180, 220]) {
      ctx.beginPath();
      ctx.arc(70, 290, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Alt zolaq
  if (look.band) {
    for (const [a, b, col] of look.band) {
      ctx.fillStyle = col;
      ctx.fillRect(a * CW, CH - 10, (b - a) * CW + 0.5, 10);
    }
  }

  // Yuva
  rr(ctx, CW / 2 - 28, 10, 56, 8, 4);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fill();

  // Başlıq
  ctx.textBaseline = "alphabetic";
  ctx.font = `700 9.5px ${FAM}`;
  setSpacing(ctx, 1.9);
  ctx.fillStyle = t.inkSoft;
  ctx.textAlign = "left";
  ctx.fillText("LEARNTODİG", 20, 42);
  ctx.textAlign = "right";
  if (input.rank) ctx.fillStyle = t.accent;
  ctx.fillText((input.rank ?? "Üzv kartı").toUpperCase(), 320, 42);
  setSpacing(ctx, 0);

  // Şəkil qutusu
  const { first, last } = splitName(input.fullName);
  const initials = ((first[0] ?? "") + (last[0] ?? "")).toUpperCase();
  rr(ctx, 20, 60, 78, 92, 12);
  ctx.fillStyle = t.photoBg;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = t.accent;
  ctx.stroke();
  ctx.fillStyle = t.accent;
  ctx.textAlign = "center";
  ctx.font = `700 27px ${FAM}`;
  ctx.fillText(initials || "?", 59, 116);

  // Ad / soyad
  ctx.textAlign = "right";
  const maxW = 320 - 118;
  ctx.fillStyle = t.ink;
  const fs = fit(ctx, first || "Ad", 700, first.length > 12 ? 22 : first.length > 8 ? 27 : 34, maxW, FAM);
  ctx.font = `700 ${fs}px ${FAM}`;
  ctx.fillText(first || "Ad", 320, 94);
  const ls = fit(ctx, last || " ", 600, last.length > 14 ? 17 : last.length > 9 ? 21 : 26, maxW, FAM);
  ctx.font = `600 ${ls}px ${FAM}`;
  ctx.fillText(last, 320, 142);

  // Etiketlər
  let tx = 20;
  ctx.textAlign = "left";
  ctx.font = `700 10.5px ${FAM}`;
  for (const r of input.roles.slice(0, 2)) {
    const label = CARD_ROLES.find((x) => x.id === r)?.label ?? r;
    const w = ctx.measureText(label).width + 20;
    rr(ctx, tx, 168, w, 26, 13);
    ctx.fillStyle = t.accent;
    ctx.fill();
    ctx.fillStyle = t.onAccent;
    ctx.fillText(label, tx + 10, 185);
    tx += w + 6;
  }

  // Barkod
  let bx = 20;
  ctx.fillStyle = t.ink;
  ctx.globalAlpha = 0.75;
  for (const w of barcodeBars(input.fullName.trim().toLowerCase() || "learntodig")) {
    ctx.fillRect(bx, 210, w, 32);
    bx += w + 2;
  }
  ctx.globalAlpha = 1;

  // Tarix
  ctx.textAlign = "right";
  ctx.font = `600 9.5px ${FAM}`;
  setSpacing(ctx, 0.9);
  ctx.fillStyle = t.inkSoft;
  ctx.fillText("QOŞULMA", 320, 226);
  ctx.fillStyle = t.ink;
  ctx.fillText(input.since.toUpperCase(), 320, 239);
  setSpacing(ctx, 0);

  // Parıltı
  const sh = ctx.createLinearGradient(0, 0, CW, CH);
  sh.addColorStop(0, "rgba(255,255,255,0)");
  sh.addColorStop(0.3, "rgba(255,255,255,0.10)");
  sh.addColorStop(0.5, "rgba(255,255,255,0)");
  ctx.fillStyle = sh;
  ctx.fillRect(0, 0, CW, CH);
  ctx.restore();

  // Alt hissə: marka
  ctx.textAlign = "center";
  ctx.fillStyle = "#f0f4ff";
  ctx.font = `700 54px ${FAM}`;
  ctx.fillText("LearntoDig", W / 2, 1160);
  ctx.fillStyle = "rgba(240,244,255,0.6)";
  ctx.font = `500 30px ${FAM}`;
  ctx.fillText("Neft-qaz mühəndisliyini oyunlarla öyrən", W / 2, 1215);
  ctx.fillStyle = "#ff6b2b";
  ctx.font = `700 32px ${FAM}`;
  ctx.fillText("learntodig.org", W / 2, 1280);

  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG alınmadı"))), "image/png"));
}
