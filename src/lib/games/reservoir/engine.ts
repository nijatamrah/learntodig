// Rezervuar Mühəndisi: su vurma (waterflood) simulyasiyası.
// Sadələşdirilmiş IMPES modeli: 2D şəbəkə, Corey nisbi keçiricilik, fraksiya axını.
// Vahidlər: həcm "xana həcmi" (1 vahid ≈ 1.25 MMbbl), vaxt il, təzyiq bar, pul M$.

export const NX = 30;
export const NY = 20;
export const N = NX * NY;

const BASE_CFG = {
  years: 20,
  budget: 200,
  maxWells: 12,
  minSpacing: 2, // xana
  producerCost: 25,
  injectorCost: 18,
  mmbblPerUnit: 1.25,
  netback: 35, // M$/MMbbl (qiymət − xərclər)
  waterCost: 3, // M$/MMbbl istehsal olunan su
  injCost: 1.5, // M$/MMbbl vurulan su
  wellOpex: 1.2, // M$/il
  discount: 0.1,
  p0: 250,
  pb: 150, // doyma təzyiqi
  pwf: 100,
  pInjMax: 330,
  compress: 12, // bar / (həcm vahidi imbalansı)
  swc: 0.2,
  sor: 0.25,
  muRatio: 3, // μo/μw
};

// CFG ssenariyə görə dəyişən (mutable) cəmi
export const CFG: typeof BASE_CFG = { ...BASE_CFG };


/* ───────── ssenarilər ───────── */

export type FieldMode = "flat" | "channel" | "faults";
export interface ScenarioDef {
  id: string;
  title: string;
  level: 1 | 2 | 3 | 4;
  summary: string;
  learn: string[];
  mode: FieldMode;
  rfTarget: number; // RF xalı üçün hədəf
  tips: string[];
  cfg: Partial<typeof BASE_CFG>;
}

export const SCENARIOS: ScenarioDef[] = [
  {
    id: "intro", title: "Təlim yatağı", level: 1, mode: "flat", rfTarget: 0.6,
    summary: "Homogen yataq: kanal və qırılma yoxdur. Əsas qaydaları öyrənmək üçün.",
    learn: ["Quyular arası məsafə və süpürmə", "Vurma ilə hasilat balansı (təzyiq)"],
    cfg: { p0: 270, muRatio: 2 },
    tips: ["Homogen yatağın hər tərəfini süpürmək üçün injektorları bir tərəfdə, hasilat quyularını digər tərəfdə düz xətt üzrə yerləşdir.", "Vurulan həcm hasilata yaxın olanda təzyiq sabit qalır."],
  },
  {
    id: "channel", title: "Kanallı yataq", level: 2, mode: "channel", rfTarget: 0.6,
    summary: "Yüksək keçiricilikli kanal və qismən möhürlənmiş qırılma. Su qısa yolla axır.",
    learn: ["Kanalda erkən su çıxışı", "Qırılmanın axını bloklaması"],
    cfg: {},
    tips: ["Injektoru kanalın içinə yox, kənarına qoy ki, su hasilat quyusuna qısa yolla çatmasın.", "Su payı artan quyunu bağlayıb vurmanı azaltmaq NPV-ni qoruyur."],
  },
  {
    id: "faults", title: "Bloklara bölünmüş yataq", level: 3, mode: "faults", rfTarget: 0.55,
    summary: "İki qırılma yatağı üç bloka bölür, axın yalnız dar keçiddən gedir. Qalan neftə çatmaq üçün quyuları düşünülmüş yerləşdir.",
    learn: ["Qırılma boşluqları və bloklararası axın", "Süpürülməmiş zonanı xəritədən tapmaq"],
    cfg: { budget: 200, maxWells: 12 },
    tips: ["Qırılmanın arxasında neft qalırsa (Qalıq neft qatına bax), orada ayrıca hasilat quyusu qazmaq lazımdır.", "Boşluğun yaxınlığında quyu yerləşdirmək bloklararası axını artırır."],
  },
  {
    id: "heavy", title: "Özlü neft", level: 4, mode: "channel", rfTarget: 0.45,
    summary: "Neft sudan 10 dəfə özlüdür: su neftin içindən barmaq kimi keçir.",
    learn: ["Hərəkətlilik nisbəti (mobility ratio)", "Erkən su çıxışına rəğmən optimallaşdırma"],
    cfg: { muRatio: 10, p0: 215 },
    tips: ["Özlü neftdə su tez çatır, bu normaldır. Su payı yüksək quyunu tamam bağlamaq əvəzinə iqtisadi limitə qədər işlət.", "Vurma sürətini azaltmaq su cəbhəsinin yayılmasını yaxşılaşdırır."],
  },
];

let scen: ScenarioDef = SCENARIOS[1];

/** Ssenarini tətbiq et (CFG sıfırlanır, sonra üzərinə yazılır). */
export function applyScenario(id: string): ScenarioDef {
  scen = SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[1];
  Object.assign(CFG, BASE_CFG, scen.cfg);
  return scen;
}
export const currentScenario = () => scen;

export type WellType = "P" | "I";
export interface Well {
  id: number;
  type: WellType;
  x: number;
  y: number;
  drilledAt: number;
  open: boolean; // hasilat quyusu açıqdır
  rate: number; // injektor: hədəf (həcm vahidi/il)
  q: number; // son faktiki hasilat/vurma
  fw: number; // son su payı
  cumOil: number; // həcm vahidi
  cumWater: number;
  breakthrough: number | null; // il
}

export interface HistoryPoint {
  t: number;
  oilRate: number; // MMbbl/il
  waterCut: number;
  p: number;
  cumOil: number; // MMbbl
  npv: number;
}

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

export const idx = (x: number, y: number) => y * NX + x;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export interface Field {
  k: Float32Array; // mD
  phi: Float32Array;
  faultX: number;
  faultGap: [number, number];
  fault2?: { x: number; gap: [number, number] };
  channel: number[]; // hər x üçün kanal mərkəzi y
}

export function makeField(seed: number): Field {
  const r = rng(seed);
  const k = new Float32Array(N);
  const phi = new Float32Array(N);
  // hamar səs: bir neçə sinusoid
  const waves = Array.from({ length: 6 }, () => ({ ax: (0.15 + r() * 0.5) * (r() < 0.5 ? -1 : 1), ay: 0.15 + r() * 0.5, ph: r() * 6.28, amp: 0.25 + r() * 0.3 }));
  const noise = (x: number, y: number) => waves.reduce((s, w) => s + w.amp * Math.sin(w.ax * x + w.ay * y + w.ph), 0) / 2;
  const y0 = 6 + r() * 8;
  const slope = (r() - 0.5) * 0.35;
  const wob = 1 + r() * 2;
  const channel = Array.from({ length: NX }, (_, x) => clamp(y0 + slope * (x - 15) + wob * Math.sin(x / 4 + r()), 2, NY - 3));
  const mode = scen.mode;
  const faultX = mode === "flat" ? -1 : mode === "faults" ? 9 + Math.floor(r() * 3) : 12 + Math.floor(r() * 6);
  const gapY = 3 + Math.floor(r() * (NY - 10));
  const gapEnd = gapY + (mode === "faults" ? 1 : 3);
  const fault2 = mode === "faults" ? { x: 19 + Math.floor(r() * 3), gap: [4 + Math.floor(r() * (NY - 12)), 0] as [number, number] } : undefined;
  if (fault2) fault2.gap[1] = fault2.gap[0] + 1;
  for (let y = 0; y < NY; y++) {
    for (let x = 0; x < NX; x++) {
      let kv = 80 * Math.exp(mode === "flat" ? 0.35 * noise(x, y) : noise(x, y));
      const d = Math.abs(y - channel[x]);
      if (mode !== "flat") kv *= 1 + 5 * Math.exp(-((d / 1.6) ** 2));
      if (x === faultX && (y < gapY || y > gapEnd)) kv *= mode === "faults" ? 0.0006 : 0.015;
      if (fault2 && x === fault2.x && (y < fault2.gap[0] || y > fault2.gap[1])) kv *= 0.0006;
      k[idx(x, y)] = clamp(kv, 0.02, 900);
      phi[idx(x, y)] = clamp(0.13 + 0.045 * Math.log(Math.max(1, kv) / 80) + 0.02 * noise(y, x), 0.08, 0.28);
    }
  }
  return { k, phi, faultX, faultGap: [gapY, gapEnd], fault2, channel };
}

/* ── fraksiya axını ── */
export function krw(sw: number) {
  const s = clamp((sw - CFG.swc) / (1 - CFG.swc - CFG.sor), 0, 1);
  return s * s;
}
export function kro(sw: number) {
  const s = clamp((sw - CFG.swc) / (1 - CFG.swc - CFG.sor), 0, 1);
  return (1 - s) * (1 - s);
}
export function fwOf(sw: number) {
  const w = krw(sw);
  const o = kro(sw) / CFG.muRatio;
  return w + o <= 1e-9 ? 0 : w / (w + o);
}
const lambdaT = (sw: number) => krw(sw) + kro(sw) / CFG.muRatio;

/* ── Simulyator ── */

export class Sim {
  seed: number;
  field: Field;
  sw: Float32Array = new Float32Array(N).fill(CFG.swc);
  u: Float32Array = new Float32Array(N);
  wells: Well[] = [];
  t = 0;
  p = CFG.p0;
  capex = 0;
  npv = 0;
  cumOil = 0;
  cumWater = 0;
  cumInj = 0;
  yearsBelowPb = 0;
  history: HistoryPoint[] = [];
  events: { t: number; msg: string }[] = [];
  private nextId = 1;
  private warm = false;
  private ooip: number;
  private flows = { fx: new Float32Array(N), fy: new Float32Array(N) };

  constructor(seed: number) {
    this.seed = seed;
    this.field = makeField(seed);
    let o = 0;
    for (let i = 0; i < N; i++) o += this.field.phi[i] * (1 - CFG.swc);
    this.ooip = o * CFG.mmbblPerUnit;
  }

  get ooipMMbbl() { return this.ooip; }
  get recovery() { return (this.cumOil * CFG.mmbblPerUnit) / this.ooip; }
  get cumOilMMbbl() { return this.cumOil * CFG.mmbblPerUnit; }
  get spentCapex() { return this.capex; }
  get budgetLeft() { return CFG.budget - this.capex; }

  canPlace(type: WellType, x: number, y: number): { ok: boolean; why?: string } {
    if (x < 0 || y < 0 || x >= NX || y >= NY) return { ok: false, why: "Şəbəkədən kənar." };
    if (this.wells.length >= CFG.maxWells) return { ok: false, why: `Maksimum ${CFG.maxWells} quyu.` };
    const cost = type === "P" ? CFG.producerCost : CFG.injectorCost;
    if (cost > this.budgetLeft) return { ok: false, why: "Büdcə çatmır." };
    for (const w of this.wells) {
      if (Math.max(Math.abs(w.x - x), Math.abs(w.y - y)) < CFG.minSpacing) return { ok: false, why: "Quyular çox yaxındır." };
    }
    return { ok: true };
  }

  addWell(type: WellType, x: number, y: number): Well | null {
    if (!this.canPlace(type, x, y).ok) return null;
    const cost = type === "P" ? CFG.producerCost : CFG.injectorCost;
    this.capex += cost;
    this.npv -= cost * Math.exp(-CFG.discount * this.t);
    const w: Well = { id: this.nextId++, type, x, y, drilledAt: this.t, open: true, rate: type === "I" ? 2 : 0, q: 0, fw: 0, cumOil: 0, cumWater: 0, breakthrough: null };
    this.wells.push(w);
    this.warm = false;
    return w;
  }
  removeWell(id: number) {
    // yalnız vaxt 0-da geri qaytarılır
    if (this.t > 0) return;
    const i = this.wells.findIndex((w) => w.id === id);
    if (i < 0) return;
    const w = this.wells[i];
    const cost = w.type === "P" ? CFG.producerCost : CFG.injectorCost;
    this.capex -= cost;
    this.npv += cost;
    this.wells.splice(i, 1);
    this.warm = false;
  }

  private localK(x: number, y: number) {
    let s = 0, n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < NX && yy < NY) { s += this.field.k[idx(xx, yy)]; n++; }
    }
    return s / n;
  }

  private gas() {
    return this.p >= CFG.pb ? 1 : 0.4 + 0.6 * (this.p / CFG.pb) ** 2;
  }

  /** bir addım (dt il). Qaytarır: bu addımdakı məhsul. */
  step(dt = 1 / 12) {
    if (this.t >= CFG.years) return;
    const { k, phi } = this.field;
    const sw = this.sw;
    const gasF = this.gas();

    /* 1. quyu sürətləri */
    const sink = new Float32Array(N);
    const src = new Float32Array(N);
    let Qout = 0, Qin = 0;
    const caps: number[] = [];
    const injs: number[] = [];
    this.wells.forEach((w, i) => {
      if (w.type === "P") {
        const c = w.open ? 0.012 * (this.localK(w.x, w.y) / 100) * Math.max(0, this.p - CFG.pwf) * gasF : 0;
        caps[i] = c; Qout += c;
      } else {
        const c = Math.min(w.rate, 0.02 * (this.localK(w.x, w.y) / 100) * Math.max(0, CFG.pInjMax - this.p));
        injs[i] = c; Qin += c;
      }
    });
    const Qmatch = Math.min(Qin, Qout);
    const expansion = Math.max(0, Qout - Qmatch);

    this.wells.forEach((w, i) => {
      if (w.type === "P") sink[idx(w.x, w.y)] += caps[i];
      else if (Qin > 0) src[idx(w.x, w.y)] += (injs[i] * Qmatch) / Qin;
    });
    let phiSum = 0;
    for (let i = 0; i < N; i++) phiSum += phi[i];
    const sExp = new Float32Array(N);
    if (expansion > 0) for (let i = 0; i < N; i++) sExp[i] = (expansion * phi[i]) / phiSum;

    /* 2. axın sahəsi (SOR) */
    const s = new Float32Array(N);
    for (let i = 0; i < N; i++) s[i] = src[i] + sExp[i] - sink[i];
    const lam = new Float32Array(N);
    for (let i = 0; i < N; i++) lam[i] = lambdaT(sw[i]);
    const Tx = new Float32Array(N); // (x,y)-(x+1,y)
    const Ty = new Float32Array(N); // (x,y)-(x,y+1)
    const harm = (a: number, b: number) => (2 * a * b) / (a + b);
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
      const i = idx(x, y);
      if (x < NX - 1) Tx[i] = (harm(k[i], k[i + 1]) / 100) * 0.5 * (lam[i] + lam[i + 1]);
      if (y < NY - 1) Ty[i] = (harm(k[i], k[i + NX]) / 100) * 0.5 * (lam[i] + lam[i + NX]);
    }
    const u = this.u;
    const sweeps = this.warm ? 40 : 400;
    const w = 1.85;
    for (let it = 0; it < sweeps; it++) {
      for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
        const i = idx(x, y);
        let a = 0, b = s[i];
        if (x > 0) { const t = Tx[i - 1]; a += t; b += t * u[i - 1]; }
        if (x < NX - 1) { const t = Tx[i]; a += t; b += t * u[i + 1]; }
        if (y > 0) { const t = Ty[i - NX]; a += t; b += t * u[i - NX]; }
        if (y < NY - 1) { const t = Ty[i]; a += t; b += t * u[i + NX]; }
        if (a > 0) u[i] += w * (b / a - u[i]);
      }
    }
    // orta qiyməti sıfırlayırıq (singulyar sistem)
    let mean = 0;
    for (let i = 0; i < N; i++) mean += u[i];
    mean /= N;
    for (let i = 0; i < N; i++) u[i] -= mean;
    this.warm = true;

    const fx = this.flows.fx, fy = this.flows.fy;
    fx.fill(0); fy.fill(0);
    const outSum = new Float32Array(N);
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
      const i = idx(x, y);
      if (x < NX - 1) { const f = Tx[i] * (u[i] - u[i + 1]); fx[i] = f; if (f > 0) outSum[i] += f; else outSum[i + 1] -= f; }
      if (y < NY - 1) { const f = Ty[i] * (u[i] - u[i + NX]); fy[i] = f; if (f > 0) outSum[i] += f; else outSum[i + NX] -= f; }
    }
    for (let i = 0; i < N; i++) outSum[i] += sink[i];

    /* 3. doyma ötürülməsi (alt-addımlarla) */
    let minRatio = Infinity;
    for (let i = 0; i < N; i++) if (outSum[i] > 1e-9) minRatio = Math.min(minRatio, phi[i] / outSum[i]);
    const dtSub = Math.min(dt, 0.25 * minRatio);
    const nSub = Math.max(1, Math.ceil(dt / dtSub));
    const h = dt / nSub;
    const dS = new Float32Array(N);
    const prodWater = new Float32Array(N);
    let oilTot = 0, waterTot = 0;
    const wellOil = new Map<number, number>();
    const wellWater = new Map<number, number>();
    for (let sub = 0; sub < nSub; sub++) {
      dS.fill(0);
      for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
        const i = idx(x, y);
        if (x < NX - 1) {
          const f = fx[i];
          const up = f > 0 ? i : i + 1;
          const fw = f * fwOf(sw[up]);
          dS[i] -= fw; dS[i + 1] += fw;
        }
        if (y < NY - 1) {
          const f = fy[i];
          const up = f > 0 ? i : i + NX;
          const fw = f * fwOf(sw[up]);
          dS[i] -= fw; dS[i + NX] += fw;
        }
      }
      for (let i = 0; i < N; i++) {
        // injektor mənbəyi: təmiz su; genişlənmə: yerində tərkib
        dS[i] += src[i] * 1 + sExp[i] * fwOf(sw[i]);
        if (sink[i] > 0) { const wo = sink[i] * fwOf(sw[i]); dS[i] -= wo; prodWater[i] += wo * h; }
      }
      for (let i = 0; i < N; i++) {
        sw[i] = clamp(sw[i] + (h * dS[i]) / phi[i], CFG.swc, 1 - CFG.sor);
      }
    }

    /* 4. məhsul və iqtisadiyyat */
    this.wells.forEach((wl, i) => {
      if (wl.type === "P") {
        const c = caps[i];
        const cell = idx(wl.x, wl.y);
        const fw = fwOf(sw[cell]);
        const water = c * fw * dt;
        const oil = c * (1 - fw) * dt;
        wl.q = c; wl.fw = fw;
        wl.cumOil += oil; wl.cumWater += water;
        if (wl.breakthrough === null && fw > 0.05 && c > 0) { wl.breakthrough = this.t; this.events.push({ t: this.t, msg: `Quyu P${wl.id}: su çıxışı başladı (su payı ${Math.round(fw * 100)}%).` }); }
        oilTot += oil; waterTot += water;
      } else {
        wl.q = injs[i] ?? 0;
      }
    });
    void wellOil; void wellWater; void prodWater;
    const injVol = Qin * dt;
    this.cumOil += oilTot; this.cumWater += waterTot; this.cumInj += injVol;

    const M = CFG.mmbblPerUnit;
    const cash = oilTot * M * CFG.netback - waterTot * M * CFG.waterCost - injVol * M * CFG.injCost - this.wells.length * CFG.wellOpex * dt;
    this.t += dt;
    this.npv += cash * Math.exp(-CFG.discount * this.t);

    this.p = clamp(this.p + CFG.compress * (Qin - Qout) * dt, 50, CFG.pInjMax);
    if (this.p < CFG.pb) this.yearsBelowPb += dt;

    this.history.push({ t: this.t, oilRate: (oilTot * M) / dt, waterCut: oilTot + waterTot > 0 ? waterTot / (oilTot + waterTot) : 0, p: this.p, cumOil: this.cumOilMMbbl, npv: this.npv });
    if (this.history.length > 400) this.history.shift();
  }

  get done() { return this.t >= CFG.years - 1e-9; }
}

/* ── hesab ── */

export interface ScoreResult {
  score: number;
  stars: 1 | 2 | 3;
  parts: { label: string; value: number; max: number }[];
  refNpv: number;
}

/** Müqayisə üçün NPV: üç tipik sxemin ən yaxşısı (xətti, nöqtəvi, blok üzrə). */
export function referenceNpv(seed: number): number {
  const plans: ((s: Sim) => void)[] = [
    (s) => { [4, 10, 16].forEach((y) => s.addWell("I", 3, y)); [4, 10, 16].forEach((y) => s.addWell("P", 26, y)); s.wells.filter((w) => w.type === "I").forEach((w) => { w.rate = 2.4; }); },
    (s) => { s.addWell("I", 8, 5); s.addWell("I", 8, 15); s.addWell("I", 20, 10); s.addWell("P", 14, 10); s.addWell("P", 24, 4); s.addWell("P", 24, 16); s.addWell("P", 3, 10); },
    (s) => { [3, 14, 24].forEach((x) => s.addWell("I", x, 10)); [[7, 5], [7, 15], [17, 5], [17, 15], [27, 10]].forEach(([x, y]) => s.addWell("P", x, y)); s.wells.filter((w) => w.type === "I").forEach((w) => { w.rate = 1.6; }); },
  ];
  let best = -Infinity;
  for (const f of plans) {
    const s = new Sim(seed);
    f(s);
    while (!s.done) s.step(1 / 12);
    best = Math.max(best, s.npv);
  }
  return best;
}

export function scoreSim(sim: Sim, refNpv: number): ScoreResult {
  const target = Math.max(100, refNpv * 1.05);
  const npvPart = Math.round(clamp(sim.npv / target, 0, 1) * 650);
  const recPart = Math.round(clamp(sim.recovery / scen.rfTarget, 0, 1) * 200);
  const pressPart = Math.round(clamp(1 - sim.yearsBelowPb / CFG.years, 0, 1) * 150);
  const score = npvPart + recPart + pressPart;
  return {
    score,
    stars: score >= 900 ? 3 : score >= 650 ? 2 : 1,
    parts: [
      { label: "Xalis cari dəyər (NPV)", value: npvPart, max: 650 },
      { label: "Neft çıxarma əmsalı", value: recPart, max: 200 },
      { label: "Təzyiq idarəsi", value: pressPart, max: 150 },
    ],
    refNpv,
  };
}
