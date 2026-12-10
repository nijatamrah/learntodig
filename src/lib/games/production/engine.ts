// Hasilat Komandiri: dəniz platforması istehsalının idarəsi.
// Nodal analiz (IPR ilə VLP kəsişməsi), qaz-lift, qurğu limitləri və təsadüfi hadisələr.
// Vahidlər: debit stb/d, təzyiq bar, qaz Mscf/d, pul k$ (min dollar).

export const DAYS = 30;

export const CFG = {
  psep: 15, // separator təzyiqi, bar
  oilPrice: 62, // $/bbl (xərclər çıxılmış)
  waterCost: 1.8, // $/bbl istehsal olunan su
  liftCost: 0.5, // $/Mscf qaz-lift qazı
  flarePenalty: 6, // $/Mscf yandırılan qaz
  dischargePenalty: 14, // $/bbl limitdən artıq su
  liquidCap: 13000, // separator maye limiti, stb/d
  waterCap: 6500, // su təmizləmə limiti, bbl/d
  gasCap: 11000, // kompressor, Mscf/d (təbii qaz + qaz-lift)
  chokeRef: 4000,
  loadQ: 320, // bunun altında quyu "boğulur" (liquid loading)
  liftMax: 3000,
  liftStep: 100,
};

export type WellState = "flowing" | "loaded" | "shut";

export interface Well {
  id: number;
  name: string;
  depth: number; // m
  pr: number; // bar
  pi: number; // stb/d/bar
  wc: number; // su payı 0..1
  gor: number; // scf/stb
  fric: number;
  choke: number; // 0.1..1
  lift: number; // Mscf/d (istənilən)
  liftAct: number; // faktiki
  state: WellState;
  q: number; // maye stb/d
  qo: number;
  qw: number;
  pwf: number;
  pwh: number;
  cumOil: number;
  downDays: number;
  wcRamp: number; // hədəf artım
}

export interface DayLog {
  day: number;
  oil: number;
  water: number;
  gas: number;
  flared: number;
  profit: number; // k$
  cum: number; // k$ yığılmış
  liquidUse: number;
  waterUse: number;
  gasUse: number;
  pot: number;
}

export interface GameEvent {
  day: number;
  kind: "info" | "warn" | "bad";
  msg: string;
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

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/* ───────── ssenarilər ───────── */

type EvKind = "water" | "compressor" | "load" | "waterCap";
export interface ProdScenario {
  id: string;
  title: string;
  level: 1 | 2 | 3 | 4;
  summary: string;
  learn: string[];
  tips: string[];
  gasCap: number;
  waterCap: number;
  wcBase: number;
  wcSpan: number;
  prMul: number;
  events: { kind: EvKind; day: number; jitter: number }[];
}

export const SCENARIOS: ProdScenario[] = [
  {
    id: "training", title: "Sakit növbə", level: 1,
    summary: "Az nasazlıq, geniş qurğu limitləri. Choke və qaz-liftin təsirini sakit öyrən.",
    learn: ["Nodal analiz: IPR ilə VLP kəsişməsi", "Qaz-liftin debiti necə artırması"],
    gasCap: 11000, waterCap: 8000, wcBase: 0.05, wcSpan: 0.15, prMul: 1,
    events: [{ kind: "water", day: 12, jitter: 3 }],
    tips: ["Hər quyuda qaz-lifti addım-addım artır və Nodal qrafikdə kəsişmə nöqtəsinin necə yuxarı getdiyini izlə.", "Qaz-lift artdıqca fayda azalır. Əlavə 100 Mscf/d bir neçə stb/d verəndə dayan."],
  },
  {
    id: "standard", title: "Standart platforma", level: 2,
    summary: "Su basması, kompressor nasazlığı, boğulma və su təmizləmə problemi bir ayda.",
    learn: ["Hadisəyə tez reaksiya", "Qurğu limitləri daxilində optimallaşdırma"],
    gasCap: CFG.gasCap, waterCap: CFG.waterCap, wcBase: 0.05, wcSpan: 0.22, prMul: 1,
    events: [{ kind: "water", day: 5, jitter: 3 }, { kind: "compressor", day: 11, jitter: 3 }, { kind: "load", day: 16, jitter: 3 }, { kind: "waterCap", day: 21, jitter: 3 }, { kind: "water", day: 25, jitter: 2 }],
    tips: ["Kompressor tripində ilk növbədə ən az qazanc verən quyuların qaz-liftini kəs.", "Su limiti düşəndə su payı ən yüksək quyunun choke-unu azalt, neft itkisi minimum olur."],
  },
  {
    id: "gaslimit", title: "Qaz qıtlığı", level: 3,
    summary: "Kompressor gücü demək olar yarıdır. Qaz-lifti hansı quyuya verəcəyini seçməlisən.",
    learn: ["Məhdud qazın quyular arasında bölünməsi", "Marjinal fayda: hansı quyu qazı daha yaxşı çevirir"],
    gasCap: 6500, waterCap: 6000, wcBase: 0.1, wcSpan: 0.3, prMul: 1,
    events: [{ kind: "compressor", day: 8, jitter: 2 }, { kind: "water", day: 13, jitter: 2 }, { kind: "load", day: 18, jitter: 3 }, { kind: "compressor", day: 24, jitter: 2 }],
    tips: ["Qaz-lift ən çox aşağı su payı və yüksək PI-li quyuda fayda verir. Marjinal faydaya (Slider altındakı rəqəm) bax.", "Təbii qaz da kompressor gücündən istifadə edir: hasilat artdıqca qaz-lift üçün yer azalır."],
  },
  {
    id: "oldfield", title: "Qocalmış yataq", level: 4,
    summary: "Yüksək su payı, aşağı təzyiq, kiçik su təmizləmə gücü. Boğulma təhlükəsi daimidir.",
    learn: ["Su payı artdıqca quyunun boğulması", "Su limiti ilə neft arasında seçim"],
    gasCap: 9000, waterCap: 4800, wcBase: 0.35, wcSpan: 0.25, prMul: 0.88,
    events: [{ kind: "load", day: 6, jitter: 2 }, { kind: "water", day: 10, jitter: 2 }, { kind: "waterCap", day: 14, jitter: 2 }, { kind: "load", day: 19, jitter: 3 }, { kind: "water", day: 23, jitter: 2 }, { kind: "load", day: 27, jitter: 2 }],
    tips: ["Yüksək su payında quyu üçün minimum debit yüksəkdir. Choke-u çox bağlama, yoxsa quyu boğulur.", "Su limiti sıxdırsa, su payı ən yüksək və neft debiti ən aşağı quyunu birinci boğ."],
  },
];

/* ───────── nodal ───────── */

export function iprPwf(w: Pick<Well, "pr" | "pi">, q: number) {
  return w.pr - q / w.pi;
}

export function vlpPwf(w: Pick<Well, "depth" | "wc" | "gor" | "fric">, q: number, choke: number, lift: number, psep = CFG.psep) {
  const qq = Math.max(q, 1);
  const pwh = psep + 28 * Math.pow(qq / (Math.max(choke, 0.05) * CFG.chokeRef), 2);
  const glr = w.gor + (lift * 1000) / qq;
  const grad = (0.0765 * (1 - w.wc) + 0.103 * w.wc) * (1 - (0.52 * glr) / (glr + 450));
  const fr = w.fric * Math.pow(qq / 1000, 2) * (1 + glr / 700);
  return { pwf: pwh + w.depth * grad + fr, pwh };
}

/** Əməliyyat nöqtəsi: IPR(q) = VLP(q) */
export function operate(w: Well, choke = w.choke, lift = w.liftAct) {
  const qmax = w.pi * w.pr;
  const g = (q: number) => iprPwf(w, q) - vlpPwf(w, q, choke, lift).pwf;
  if (g(1) <= 0) return { q: 0, pwf: w.pr, pwh: CFG.psep };
  let lo = 1, hi = qmax;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (g(m) > 0) lo = m; else hi = m;
  }
  const q = (lo + hi) / 2;
  const v = vlpPwf(w, q, choke, lift);
  return { q, pwf: v.pwf, pwh: v.pwh };
}

export function nodalCurves(w: Well, n = 36) {
  const qmax = w.pi * w.pr;
  const ipr: [number, number][] = [];
  const vlp: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const q = (i / n) * qmax * 0.95;
    ipr.push([q, iprPwf(w, q)]);
    vlp.push([q, vlpPwf(w, q, w.choke, w.liftAct).pwf]);
  }
  return { ipr, vlp, qmax };
}

/* ───────── simulyasiya ───────── */

export class ProdSim {
  seed: number;
  wells: Well[] = [];
  day = 0;
  log: DayLog[] = [];
  events: GameEvent[] = [];
  cum = 0;
  cumOil = 0;
  cumFlared = 0;
  cumDischarge = 0;
  uptimeDays = 0;
  wellDays = 0;
  trips = 0;
  gasCapNow = CFG.gasCap;
  waterCapNow = CFG.waterCap;
  gasLeftDays = 0;
  waterLeftDays = 0;
  sched: { day: number; kind: "water" | "compressor" | "load" | "waterCap"; well: number }[] = [];
  lastAlarm: string | null = null;

  scenId: string;
  gasCapBase: number;
  waterCapBase: number;

  constructor(seed: number, scenId = "standard") {
    this.seed = seed;
    const sc = SCENARIOS.find((x) => x.id === scenId) ?? SCENARIOS[1];
    this.scenId = sc.id;
    this.gasCapBase = sc.gasCap;
    this.waterCapBase = sc.waterCap;
    this.gasCapNow = sc.gasCap;
    this.waterCapNow = sc.waterCap;
    const r = rng(seed);
    const names = ["A-1", "A-2", "A-3", "B-1", "B-2", "B-3"];
    for (let i = 0; i < 6; i++) {
      const pr = (235 + r() * 55) * sc.prMul;
      const pi = 14 + r() * 24;
      this.wells.push({
        id: i, name: names[i], depth: 1900 + Math.round(r() * 900), pr, pi,
        wc: sc.wcBase + r() * sc.wcSpan, gor: 250 + Math.round(r() * 450), fric: 2.5 + r() * 3,
        choke: 0.6, lift: 0, liftAct: 0, state: "flowing", q: 0, qo: 0, qw: 0, pwf: pr, pwh: CFG.psep,
        cumOil: 0, downDays: 0, wcRamp: 0,
      });
    }
    const ids = [0, 1, 2, 3, 4, 5].sort(() => r() - 0.5);
    this.sched = sc.events.map((e, n) => ({ day: e.day + Math.floor(r() * (e.jitter + 1)), kind: e.kind, well: e.kind === "water" || e.kind === "load" ? ids[n % 6] : -1 }));
    this.solve();
  }

  get done() { return this.day >= DAYS; }
  get uptime() { return this.wellDays > 0 ? this.uptimeDays / this.wellDays : 1; }
  get last() { return this.log[this.log.length - 1]; }

  note(kind: GameEvent["kind"], msg: string) {
    this.events.push({ day: this.day, kind, msg });
    if (kind !== "info") this.lastAlarm = msg;
  }

  setChoke(id: number, v: number) { const w = this.wells[id]; w.choke = clamp(v, 0.1, 1); this.solve(); }
  setLift(id: number, v: number) { const w = this.wells[id]; w.lift = clamp(Math.round(v / CFG.liftStep) * CFG.liftStep, 0, CFG.liftMax); this.solve(); }
  shut(id: number) { const w = this.wells[id]; w.state = "shut"; this.solve(); }

  /** Boğulmuş və ya bağlı quyunu yenidən işə sal */
  restart(id: number): { ok: boolean; msg: string } {
    const w = this.wells[id];
    if (w.state === "flowing") return { ok: true, msg: "Quyu artıq işləyir." };
    const t = operate(w, w.choke, Math.min(w.lift, this.liftSupply(id)));
    if (t.q < CFG.loadQ * 1.15) return { ok: false, msg: `${w.name}: debit çox aşağıdır (${Math.round(t.q)} stb/d). Qaz-lift artır və ya choke-u aç.` };
    w.state = "flowing";
    w.downDays = 0;
    this.solve();
    return { ok: true, msg: `${w.name} yenidən işə salındı.` };
  }

  private liftSupply(id: number) {
    const nat = this.wells.reduce((s, w) => s + (w.state === "flowing" && w.id !== id ? (w.qo * w.gor) / 1000 : 0), 0);
    return Math.max(0, this.gasCapNow - nat);
  }

  /** Bütün quyuların debitini və qurğu limitlərini hesabla (qiymət: sürətli) */
  solve() {
    // 1) qaz-lift təchizatı: kompressor gücü − təbii qaz
    const wanted = this.wells.reduce((s, w) => s + (w.state === "flowing" ? w.lift : 0), 0);
    let nat = 0;
    for (const w of this.wells) {
      w.liftAct = 0;
    }
    for (let pass = 0; pass < 2; pass++) {
      const supply = Math.max(0, this.gasCapNow - nat);
      const k = wanted > supply && wanted > 0 ? supply / wanted : 1;
      nat = 0;
      for (const w of this.wells) {
        if (w.state !== "flowing") { w.q = w.qo = w.qw = 0; w.pwf = w.pr; w.pwh = CFG.psep; continue; }
        w.liftAct = w.lift * k;
        const o = operate(w, w.choke, w.liftAct);
        w.q = o.q; w.pwf = o.pwf; w.pwh = o.pwh;
        w.qw = o.q * w.wc; w.qo = o.q - w.qw;
        nat += (w.qo * w.gor) / 1000;
      }
    }
    // 2) separator maye limiti: ümumi maye çoxdursa hamısı proporsional azalır
    const liq = this.wells.reduce((s, w) => s + w.q, 0);
    if (liq > CFG.liquidCap) {
      const k = CFG.liquidCap / liq;
      for (const w of this.wells) { w.q *= k; w.qo *= k; w.qw *= k; }
    }
  }

  totals() {
    const oil = this.wells.reduce((s, w) => s + w.qo, 0);
    const water = this.wells.reduce((s, w) => s + w.qw, 0);
    const liquid = oil + water;
    const nat = this.wells.reduce((s, w) => s + (w.qo * w.gor) / 1000, 0);
    const lift = this.wells.reduce((s, w) => s + (w.state === "flowing" ? w.liftAct : 0), 0);
    const gas = nat + lift;
    // potensial: bütün quyular açıq choke-da, qaz-liftsiz (qurğu limitsiz)
    return { oil, water, liquid, nat, lift, gas, flared: Math.max(0, gas - this.gasCapNow) };
  }

  step() {
    if (this.done) return;
    this.day += 1;

    // hadisələr
    for (const e of this.sched.filter((s) => s.day === this.day)) {
      if (e.kind === "water") {
        const w = this.wells[e.well];
        w.wcRamp = 0.28;
        this.note("warn", `${w.name}: su basması başladı, su payı sürətlə artır.`);
      } else if (e.kind === "compressor") {
        this.gasCapNow = this.gasCapBase * 0.45; this.gasLeftDays = 3;
        this.note("bad", "Kompressor trip: qaz gücü 45%-ə düşdü (3 gün). Qaz-lift və hasilatı azalt, yoxsa qaz yanacaq.");
      } else if (e.kind === "load") {
        const w = this.wells[e.well];
        if (w.state === "flowing") { w.state = "loaded"; this.trips++; this.note("bad", `${w.name}: quyu boğuldu (liquid loading). Qaz-lift artır və yenidən işə sal.`); }
      } else if (e.kind === "waterCap") {
        this.waterCapNow = this.waterCapBase * 0.65; this.waterLeftDays = 4;
        this.note("bad", "Su təmizləmə qurğusunda nasazlıq: su limiti 65%-ə düşdü (4 gün). Yüksək su payı olan quyuları boğ.");
      }
    }
    if (this.gasLeftDays > 0 && --this.gasLeftDays === 0) { this.gasCapNow = this.gasCapBase; this.note("info", "Kompressor bərpa olundu."); }
    if (this.waterLeftDays > 0 && --this.waterLeftDays === 0) { this.waterCapNow = this.waterCapBase; this.note("info", "Su təmizləmə qurğusu bərpa olundu."); }

    // su payı və təzyiq dinamikası
    for (const w of this.wells) {
      const ramp = Math.min(0.045, w.wcRamp);
      w.wcRamp -= ramp;
      w.wc = clamp(w.wc + 0.0025 + ramp, 0, 0.92);
    }
    this.solve();

    // boğulma qaydası: çox aşağı debit və ya yüksək su → quyu ölür
    for (const w of this.wells) {
      if (w.state === "flowing" && w.q < CFG.loadQ) {
        w.state = "loaded"; this.trips++;
        this.note("bad", `${w.name}: debit ${Math.round(w.q)} stb/d-ə düşdü, quyu boğuldu. Qaz-lift ver və restart et.`);
      }
    }
    this.solve();

    const t = this.totals();
    // iqtisadiyyat
    const waterOver = Math.max(0, t.water - this.waterCapNow);
    const dischargeAmt = waterOver;
    const flared = t.flared;
    if (waterOver > 0) this.note("warn", `Su limiti aşıldı: ${Math.round(waterOver)} bbl/d artıq su (cərimə).`);
    if (flared > 0) this.note("warn", `Qaz limiti aşıldı: ${Math.round(flared)} Mscf/d yandırılır (cərimə).`);
    const profit = (t.oil * CFG.oilPrice - t.water * CFG.waterCost - t.lift * CFG.liftCost * 1000 / 1000 * 1 - flared * CFG.flarePenalty * 1 - dischargeAmt * CFG.dischargePenalty) / 1000;
    // pot: bütün quyular choke 1, liftsiz, limitsiz (nəzəri maksimum)
    let pot = 0;
    for (const w of this.wells) { const o = operate({ ...w }, 1, 0); pot += o.q * (1 - w.wc) * CFG.oilPrice; }
    this.cum += profit;
    this.cumOil += t.oil;
    this.cumFlared += flared;
    this.cumDischarge += dischargeAmt;
    for (const w of this.wells) {
      this.wellDays++;
      if (w.state === "flowing") this.uptimeDays++; else w.downDays++;
      w.cumOil += w.qo;
      // təzyiq azalması
      w.pr = Math.max(60, w.pr - w.qo * 0.00026);
    }
    this.log.push({ day: this.day, oil: t.oil, water: t.water, gas: t.gas, flared, profit, cum: this.cum, liquidUse: t.liquid / CFG.liquidCap, waterUse: t.water / this.waterCapNow, gasUse: t.gas / this.gasCapNow, pot: pot / 1000 });
    this.solve();
  }
}

/* ───────── avtopilot (istinad və baza) ───────── */

function autoOptimize(sim: ProdSim) {
  const ws = sim.wells;
  for (const w of ws) {
    w.choke = 1;
    w.lift = 0;
    if (w.state === "loaded") { w.lift = 800; sim.restart(w.id); }
  }
  sim.solve();
  // qaz-lift: marjinal faydaya görə bölüşdür
  const step = CFG.liftStep * 2;
  for (let n = 0; n < 40; n++) {
    let bestId = -1, bestGain = 8; // minimum xalis fayda ($/d)
    for (const w of ws) {
      if (w.state !== "flowing" || w.lift >= CFG.liftMax) continue;
      const base = operate(w, w.choke, w.lift).q * (1 - w.wc);
      const next = operate(w, w.choke, w.lift + step).q * (1 - w.wc);
      const gain = (next - base) * CFG.oilPrice - step * CFG.liftCost;
      if (gain > bestGain) { bestGain = gain; bestId = w.id; }
    }
    if (bestId < 0) break;
    const wasOver = ws.reduce((s, w) => s + w.lift, 0) + step > Math.max(0, sim.gasCapNow - ws.reduce((s, w) => s + (w.qo * w.gor) / 1000, 0));
    if (wasOver) break;
    ws[bestId].lift += step;
    sim.solve();
  }
  // su limiti: ən yüksək su payı olan quyuları boğ
  for (let n = 0; n < 12; n++) {
    const t = sim.totals();
    if (t.water <= sim.waterCapNow * 0.98) break;
    const w = [...ws].filter((x) => x.state === "flowing" && x.choke > 0.2).sort((a, b) => b.wc - a.wc)[0];
    if (!w) break;
    w.choke = Math.max(0.15, w.choke - 0.2);
    sim.solve();
  }
  // qaz limiti
  for (let n = 0; n < 12; n++) {
    const t = sim.totals();
    if (t.gas <= sim.gasCapNow * 0.99) break;
    const w = [...ws].filter((x) => x.state === "flowing" && x.lift > 0).sort((a, b) => b.wc - a.wc)[0];
    if (!w) break;
    w.lift = Math.max(0, w.lift - step);
    sim.solve();
  }
}

/** Əlverişli avtopilotla oyunu keçir və yığılmış mənfəəti qaytar */
export function runAutopilot(seed: number, mode: "opt" | "base", scenId = "standard"): number {
  const s = new ProdSim(seed, scenId);
  while (!s.done) {
    if (mode === "opt") autoOptimize(s);
    s.step();
  }
  return s.cum;
}

export interface ScoreParts { label: string; value: number; max: number }

export function scoreGame(sim: ProdSim, base: number, opt: number) {
  const span = Math.max(1, opt - base);
  const profitFrac = clamp((sim.cum - base) / span, 0, 1.05);
  const profit = Math.round(Math.min(1, profitFrac) * 650);
  const up = Math.round(clamp((sim.uptime - 0.6) / 0.4, 0, 1) * 200);
  const compliance = Math.round(clamp(1 - (sim.cumFlared / 6000 + sim.cumDischarge / 12000), 0, 1) * 150);
  const score = clamp(profit + up + compliance, 0, 1000);
  return {
    score, stars: score >= 850 ? 3 : score >= 600 ? 2 : 1,
    parts: [
      { label: "Mənfəət (bazaya və avtopilota görə)", value: profit, max: 650 },
      { label: "İstismar vaxtı (uptime)", value: up, max: 200 },
      { label: "Qaydalara uyğunluq (yandırma, su)", value: compliance, max: 150 },
    ] as ScoreParts[],
  };
}

/** Qaz-liftin +step artımının marjinal faydası (stb/d neft) */
export function liftGain(w: Well, step = CFG.liftStep): number {
  if (w.state !== "flowing") return 0;
  const a = operate(w, w.choke, w.liftAct).q * (1 - w.wc);
  const b = operate(w, w.choke, w.liftAct + step).q * (1 - w.wc);
  return b - a;
}
