// Kəşfiyyatçı: geologiya oyununun mühərriki (təmiz TypeScript).
// Vahidlər: sahə km², qalınlıq m, pul M$ (milyon USD), həcm MMbbl.

export type TrapKind = "anticline" | "fault" | "strat";
export type FactorKey = "source" | "reservoir" | "trap" | "seal" | "migration";
export type DataKey = "seismic3d" | "geochem" | "analog" | "avo";

export const FACTORS: { key: FactorKey; label: string; hint: string }[] = [
  { key: "source", label: "Source rock", hint: "Neft yaradan süxur mövcuddurmu və yetkindirmi?" },
  { key: "reservoir", label: "Kollektor", hint: "Məsaməlilik və keçiricilik kifayətdirmi?" },
  { key: "trap", label: "Tələ", hint: "Qapalı struktur həqiqətən mövcuddurmu?" },
  { key: "seal", label: "Örtük (seal)", hint: "Üst süxur və qırılma neftı saxlayırmı?" },
  { key: "migration", label: "Miqrasiya", hint: "Neft vaxtında tələyə çatıbmı?" },
];

export const DATA: Record<DataKey, { name: string; cost: number; text: string; informs: string[] }> = {
  seismic3d: { name: "3D seysmik", cost: 12, text: "Tələnin həndəsəsini və sahəsini dəqiqləşdirir.", informs: ["Tələ", "Sahə"] },
  geochem: { name: "Geokimyəvi analiz", cost: 4, text: "Source rock keyfiyyətini və miqrasiyanı yoxlayır.", informs: ["Source rock", "Miqrasiya"] },
  analog: { name: "Analoq quyular", cost: 3, text: "Qonşu yataqlardan kollektor parametrləri.", informs: ["Kollektor", "Qalınlıq", "RF"] },
  avo: { name: "AVO / amplitud analizi", cost: 7, text: "Karbohidrogen göstəricilərini (parlaq nöqtə) ortaya çıxarır.", informs: ["Örtük", "Miqrasiya"] },
};

export const GAME = { budget: 100, valuePerMMbbl: 12, maxTurns: 99 };

export interface Truth {
  area: number; h: number; phi: number; sw: number; bo: number; rf: number;
  p: Record<FactorKey, number>;
}
export interface Prospect {
  id: string;
  name: string;
  trap: TrapKind;
  trapLabel: string;
  x: number; // 0..1 kəsimdə mövqe
  drillCost: number;
  truth: Truth;
}
export interface Scenario { seed: number; prospects: Prospect[] }

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/* arxetiplər: parlaq amma riskli / orta / kiçik amma etibarlı */
const ARCH = [
  { trap: "anticline" as TrapKind, label: "Antiklinal tələ", area: 22, h: 40, phi: 0.2, sw: 0.35, bo: 1.25, rf: 0.3, cost: 55, p: { source: 0.8, reservoir: 0.75, trap: 0.85, seal: 0.12, migration: 0.45 } },
  { trap: "fault" as TrapKind, label: "Qırılma tələsi", area: 9, h: 28, phi: 0.18, sw: 0.4, bo: 1.2, rf: 0.28, cost: 40, p: { source: 0.85, reservoir: 0.8, trap: 0.7, seal: 0.8, migration: 0.8 } },
  { trap: "strat" as TrapKind, label: "Stratiqrafik tələ", area: 4, h: 18, phi: 0.22, sw: 0.45, bo: 1.2, rf: 0.35, cost: 28, p: { source: 0.9, reservoir: 0.9, trap: 0.9, seal: 0.9, migration: 0.85 } },
];

export function makeScenario(seed: number): Scenario {
  const r = rng(seed);
  const order = [0, 1, 2].sort(() => r() - 0.5);
  const xs = [0.2, 0.5, 0.8].sort(() => r() - 0.5);
  const prospects: Prospect[] = order.map((ai, i) => {
    const a = ARCH[ai];
    const j = () => 0.92 + r() * 0.16;
    const p = {} as Record<FactorKey, number>;
    (Object.keys(a.p) as FactorKey[]).forEach((k) => { p[k] = clamp(a.p[k] * j(), 0.05, 0.97); });
    return {
      id: "ABC"[i],
      name: `Prospekt ${"ABC"[i]}`,
      trap: a.trap,
      trapLabel: a.label,
      x: xs[i],
      drillCost: Math.round(a.cost * j()),
      truth: { area: a.area * j(), h: a.h * j(), phi: a.phi * j(), sw: clamp(a.sw * j(), 0.2, 0.7), bo: a.bo, rf: a.rf * j(), p },
    };
  });
  return { seed, prospects };
}

/* ── hesablamalar ── */

/** STOIIP (MMbbl): A(km²)·h·φ·(1−Sw)/Bo */
export function stoiip(area: number, h: number, phi: number, sw: number, bo: number): number {
  const m3 = area * 1e6 * h * phi * (1 - sw) / bo;
  return (m3 * 6.2898) / 1e6;
}
export const recoverable = (t: Truth) => stoiip(t.area, t.h, t.phi, t.sw, t.bo) * t.rf;
export const pos = (p: Record<FactorKey, number>) => FACTORS.reduce((a, f) => a * p[f.key], 1);
export const evOf = (posV: number, rec: number, drill: number) => posV * rec * GAME.valuePerMMbbl - drill;
export const trueEv = (p: Prospect) => evOf(pos(p.truth.p), recoverable(p.truth), p.drillCost);

/* ── qiymətləndirmə (ölçü qeyri-müəyyənliyi ilə) ── */

export type Bought = Record<DataKey, boolean>;
export const noData = (): Bought => ({ seismic3d: false, geochem: false, analog: false, avo: false });

const COVER: Record<string, DataKey[]> = {
  source: ["geochem"], migration: ["geochem", "avo"], reservoir: ["analog"], trap: ["seismic3d"], seal: ["avo"],
  area: ["seismic3d"], h: ["analog"], rf: ["analog"],
};
const FACTOR_PRIOR = 0.22;
const FACTOR_POST = 0.04;
const VOL_PRIOR = 0.35;
const VOL_POST = 0.08;

function bias(seed: number, id: string, key: string): number {
  let h = seed ^ 0x9e3779b9;
  for (const c of id + key) h = Math.imul(h ^ c.charCodeAt(0), 2654435761) >>> 0;
  return rng(h)() * 2 - 1; // -1..1, deterministik
}

export interface Estimate {
  p: Record<FactorKey, { v: number; u: number }>;
  area: { v: number; u: number };
  h: { v: number; u: number };
  rf: { v: number; u: number };
  posMid: number; posMin: number; posMax: number;
  recMid: number; recMin: number; recMax: number;
  evMid: number; evMin: number; evMax: number;
}

export function estimate(sc: Scenario, pr: Prospect, bought: Bought): Estimate {
  const covered = (k: string) => (COVER[k] ?? []).some((d) => bought[d as DataKey]);
  const fe = {} as Estimate["p"];
  for (const f of FACTORS) {
    const u = covered(f.key) ? FACTOR_POST : FACTOR_PRIOR;
    fe[f.key] = { v: clamp(pr.truth.p[f.key] + bias(sc.seed, pr.id, f.key) * u, 0.03, 0.98), u };
  }
  const vol = (k: "area" | "h" | "rf", tv: number) => {
    const u = covered(k) ? VOL_POST : VOL_PRIOR;
    return { v: tv * (1 + bias(sc.seed, pr.id, k) * u), u };
  };
  const area = vol("area", pr.truth.area);
  const h = vol("h", pr.truth.h);
  const rf = { ...vol("rf", pr.truth.rf) };
  const t = pr.truth;
  const recAt = (a: number, hh: number, r: number) => stoiip(a, hh, t.phi, t.sw, t.bo) * r;
  const posMid = FACTORS.reduce((x, f) => x * fe[f.key].v, 1);
  const posMin = FACTORS.reduce((x, f) => x * clamp(fe[f.key].v - fe[f.key].u, 0.01, 1), 1);
  const posMax = FACTORS.reduce((x, f) => x * clamp(fe[f.key].v + fe[f.key].u, 0.01, 1), 1);
  const recMid = recAt(area.v, h.v, rf.v);
  const recMin = recAt(area.v * (1 - area.u), h.v * (1 - h.u), rf.v * (1 - rf.u * 0.5));
  const recMax = recAt(area.v * (1 + area.u), h.v * (1 + h.u), rf.v * (1 + rf.u * 0.5));
  return {
    p: fe, area, h, rf, posMid, posMin, posMax, recMid, recMin, recMax,
    evMid: evOf(posMid, recMid, pr.drillCost),
    evMin: evOf(posMin, recMin, pr.drillCost),
    evMax: evOf(posMax, recMax, pr.drillCost),
  };
}

/* ── seysmik kəsim (sintetik) ── */

export const SEIS = { w: 200, h: 150 };
const ricker = (t: number, f = 0.07) => {
  const a = Math.PI * f * t;
  return (1 - 2 * a * a) * Math.exp(-a * a);
};
const gauss = (x: number, c: number, w: number) => Math.exp(-(((x - c) / w) ** 2));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** [w*h] amplituda massivi, −1..1. showHc: AVO alındıqda parlaq nöqtələr görünür. */
export function seismicSection(sc: Scenario, showHc: boolean, show3d: boolean): Float32Array {
  const { w, h } = SEIS;
  const out = new Float32Array(w * h);
  const r = rng(sc.seed + 7);
  const base = [0.18, 0.3, 0.42, 0.56, 0.7, 0.84];
  const R = [0.5, -0.4, 0.45, 0.9, -0.55, 0.4]; // 3-cü üfüq: kollektor tavanı
  const noise = new Float32Array(w * h).map(() => (r() - 0.5) * 0.12);
  for (let ix = 0; ix < w; ix++) {
    const x = ix / (w - 1);
    for (let k = 0; k < base.length; k++) {
      let z = base[k] + 0.02 * Math.sin(x * 5 + k);
      let refl = R[k];
      for (const p of sc.prospects) {
        const g = gauss(x, p.x, 0.1);
        const strength = p.trap === "anticline" ? 0.08 : p.trap === "fault" ? 0.04 : 0.025;
        if (k >= 2) {
          if (p.trap === "fault") z -= (x > p.x ? 0.04 : 0) * (k >= 3 ? 1 : 0.5) + strength * g * 0.5;
          else z -= strength * g * (k === 3 ? 1 : 0.8);
        }
        if (k === 3 && p.trap === "strat") refl *= 0.35 + 0.65 * smooth(p.x - 0.1, p.x + 0.08, x);
        if (k === 3 && showHc) {
          const hc = p.truth.p.source * p.truth.p.migration * p.truth.p.seal;
          refl *= 1 + 1.8 * hc * 3 * g * (p.trap === "strat" ? 0.7 : 1);
        }
      }
      const zi = z * h;
      const lo = Math.max(0, Math.floor(zi - 14));
      const hi = Math.min(h - 1, Math.ceil(zi + 14));
      for (let iz = lo; iz <= hi; iz++) out[iz * w + ix] += refl * ricker(iz - zi);
    }
  }
  if (show3d) {
    /* 3D alındıqda tələ konturları üçün əlavə kontrast */
    for (const p of sc.prospects) {
      const cx = Math.round(p.x * (w - 1));
      for (let ix = Math.max(0, cx - 6); ix < Math.min(w, cx + 7); ix++) for (let iz = 0; iz < h; iz++) out[iz * w + ix] *= 1.08;
    }
  }
  let mx = 0;
  for (let i = 0; i < out.length; i++) { out[i] += noise[i]; mx = Math.max(mx, Math.abs(out[i])); }
  for (let i = 0; i < out.length; i++) out[i] = clamp(out[i] / (mx * 0.75), -1, 1);
  return out;
}

/* ── quyunun nəticəsi və hesab ── */

export interface DrillResult {
  success: boolean;
  failed: FactorKey | null;
  found: number; // MMbbl
  net: number; // M$ (gəlir − quyu xərci)
}
export function drillWell(sc: Scenario, pr: Prospect): DrillResult {
  const r = rng(sc.seed * 31 + pr.id.charCodeAt(0));
  const p = pos(pr.truth.p);
  if (r() < p) {
    const found = recoverable(pr.truth) * (0.75 + r() * 0.5);
    return { success: true, failed: null, found, net: found * GAME.valuePerMMbbl - pr.drillCost };
  }
  // hansı faktor uğursuz oldu: (1-p) ilə mütənasib
  const weights = FACTORS.map((f) => 1 - pr.truth.p[f.key]);
  const total = weights.reduce((a, b) => a + b, 0);
  let x = r() * total;
  let failed: FactorKey = "seal";
  for (let i = 0; i < FACTORS.length; i++) { x -= weights[i]; if (x <= 0) { failed = FACTORS[i].key; break; } }
  return { success: false, failed, found: 0, net: -pr.drillCost };
}

export interface ScoreResult {
  score: number;
  stars: 1 | 2 | 3;
  parts: { label: string; value: number; max: number }[];
  bestId: string;
  evs: { id: string; ev: number }[];
}
export function scoreGame(sc: Scenario, chosen: Prospect, spent: number, res: DrillResult): ScoreResult {
  const evs = sc.prospects.map((p) => ({ id: p.id, ev: trueEv(p) }));
  const best = evs.reduce((a, b) => (b.ev > a.ev ? b : a));
  const worst = evs.reduce((a, b) => (b.ev < a.ev ? b : a));
  const mine = evs.find((e) => e.id === chosen.id)!.ev;
  const span = Math.max(1, best.ev - worst.ev);
  const decision = Math.round(clamp((mine - worst.ev) / span, 0, 1) * 700);
  const left = GAME.budget - spent - chosen.drillCost;
  const budgetPart = Math.round(clamp(left / (GAME.budget - chosen.drillCost), 0, 1) * 150) * (mine > 0 ? 1 : 0);
  const outcome = res.success ? 150 : 0;
  const score = decision + budgetPart + outcome;
  return {
    score,
    stars: score >= 800 ? 3 : score >= 550 ? 2 : 1,
    parts: [
      { label: "Qərar keyfiyyəti", value: decision, max: 700 },
      { label: "Məlumat xərcinə qənaət", value: budgetPart, max: 150 },
      { label: "Quyunun nəticəsi", value: outcome, max: 150 },
    ],
    bestId: best.id,
    evs,
  };
}
