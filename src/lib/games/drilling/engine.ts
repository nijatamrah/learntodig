// Qazma Ustası: oyun mühərriki (təmiz TypeScript, UI-dan asılı deyil).
// Vahidlər: dərinlik m, təzyiq qradiyenti ppg (EMW), pul min USD (k$), vaxt saat.

export type BitType = "tricone" | "pdc" | "impreg";

export interface Formation {
  name: string;
  top: number;
  color: string;
  hardness: number; // 1-10
  abrasive: number; // aşınma əmsalı
  pore: number; // proqnoz məsamə təzyiqi, ppg
  frac: number; // çatlama təzyiqi, ppg
  surprise: number; // faktiki - proqnoz fərqi (oyunçu əvvəlcədən bilmir)
}

const BASE_WELL = {
  td: 3000,
  afe: 6000, // k$
  deadline: 400, // saat
  rigRate: 5, // k$/saat
  rampM: 120, // formasiya keçidində təzyiq dəyişmə məsafəsi
};
export const WELL: typeof BASE_WELL = { ...BASE_WELL };

const STANDARD_FORMATIONS: Formation[] = [
  { name: "Gil və qum", top: 0, color: "#7d6e50", hardness: 2, abrasive: 0.6, pore: 8.6, frac: 12.0, surprise: 0 },
  { name: "Şist", top: 400, color: "#4a525c", hardness: 3, abrasive: 0.7, pore: 9.0, frac: 13.0, surprise: 0 },
  { name: "Qumdaşı", top: 1100, color: "#a98550", hardness: 5, abrasive: 1.2, pore: 9.4, frac: 13.6, surprise: 0 },
  { name: "Sərt karbonat", top: 1800, color: "#808e9c", hardness: 8, abrasive: 1.0, pore: 10.2, frac: 14.0, surprise: 0 },
  { name: "Təzyiqli şist", top: 2300, color: "#3b3850", hardness: 4, abrasive: 0.7, pore: 12.6, frac: 14.6, surprise: 0.4 },
  { name: "Kollektor qumdaşı", top: 2650, color: "#c4a047", hardness: 5, abrasive: 1.1, pore: 11.4, frac: 15.0, surprise: 0 },
];

/* ───────── ssenarilər ───────── */

export interface DrillScenario {
  id: string;
  title: string;
  level: 1 | 2 | 3 | 4;
  summary: string;
  learn: string[];
  tips: string[];
  well: Partial<typeof BASE_WELL>;
  formations: Formation[];
}

const F = (name: string, top: number, color: string, hardness: number, abrasive: number, pore: number, frac: number, surprise = 0): Formation => ({ name, top, color, hardness, abrasive, pore, frac, surprise });

export const SCENARIOS: DrillScenario[] = [
  {
    id: "shallow", title: "Dayaz quyu", level: 1,
    summary: "1800 m, yumşaq süxurlar, geniş təzyiq pəncərəsi. Əsas idarəetməni sakit öyrən.",
    learn: ["WOB, RPM və sürət əlaqəsi", "Matkab seçimi və təmizləmə"],
    well: { td: 1800, afe: 2800, deadline: 260 },
    formations: [
      F("Gil və qum", 0, "#7d6e50", 2, 0.6, 8.6, 12.0),
      F("Şist", 350, "#4a525c", 3, 0.7, 9.0, 13.0),
      F("Qumdaşı", 900, "#a98550", 5, 1.2, 9.4, 13.6),
      F("Kollektor qumdaşı", 1400, "#c4a047", 4, 1.0, 9.8, 14.4),
    ],
    tips: ["Aşağı RPM və yüksək WOB tez qazır, amma quyunu çınqılla doldurur. Hole load artanda dövrə (circulate) et.", "Yumşaq formasiyada Tricone ucuzdur, Qumdaşıda PDC sürəti artırır."],
  },
  {
    id: "standard", title: "Standart quyu", level: 2,
    summary: "3000 m: yumşaqdan sərt karbonata, təzyiqli şist və kollektor. Gizli təzyiq artımı var.",
    learn: ["MW-ni təzyiq pəncərəsində saxlamaq", "Casing-i düzgün anda endirmək"],
    well: {},
    formations: STANDARD_FORMATIONS,
    tips: ["Təzyiqli şistə girməzdən əvvəl casing endir və MW-ni əvvəlcədən artır. Mud log qaz artımını göstərəndə gec olur.", "Sərt karbonatda Impreg bahalı və yavaşdır, amma tək matkabla keçməyə imkan verir."],
  },
  {
    id: "narrow", title: "Dar təzyiq pəncərəsi", level: 3,
    summary: "Təzyiqli şistdə məsamə və çatlama limiti çox yaxındır, proqnoz isə səhvdir.",
    learn: ["Proqnoz ilə faktiki təzyiq fərqi", "Kick və dövriyyə itkisi arasında balans"],
    well: { afe: 5600, deadline: 400 },
    formations: [
      F("Gil və qum", 0, "#7d6e50", 2, 0.6, 8.6, 12.0),
      F("Şist", 400, "#4a525c", 3, 0.7, 9.2, 12.6),
      F("Qumdaşı", 1100, "#a98550", 5, 1.2, 9.9, 13.2),
      F("Sərt karbonat", 1800, "#808e9c", 8, 1.0, 11.0, 13.8),
      F("Təzyiqli şist", 2300, "#3b3850", 4, 0.7, 12.6, 13.9, 0.7),
      F("Kollektor qumdaşı", 2650, "#c4a047", 5, 1.1, 12.0, 14.6),
    ],
    tips: ["Casing shoe karbonatda endirilsə çatlama limiti 13.8 ppg olur. Şistdə faktiki məsamə təzyiqi proqnozdan 0.7 ppg yüksəkdir.", "Kick olsa quyunu bağlayıb məsamə təzyiqindən azca yuxarı kill MW ilə öldür, çatlama limitini aşma."],
  },
  {
    id: "deep", title: "Dərin sərt quyu", level: 4,
    summary: "3600 m, qalın sərt dolomit. Matkab ömrü və trip xərci əsas problemdir.",
    learn: ["Matkab iqtisadiyyatı (ömür və trip)", "Uzun açıq quyuda ilişmə riski"],
    well: { td: 3600, afe: 6800, deadline: 460 },
    formations: [
      F("Gil və qum", 0, "#7d6e50", 2, 0.6, 8.6, 12.0),
      F("Şist", 450, "#4a525c", 3, 0.7, 9.0, 13.0),
      F("Qumdaşı", 1200, "#a98550", 5, 1.2, 9.4, 13.6),
      F("Sərt karbonat", 1900, "#808e9c", 8, 1.0, 10.2, 14.0),
      F("Dolomit", 2500, "#9aa3ad", 9, 1.5, 10.8, 14.2),
      F("Təzyiqli şist", 3000, "#3b3850", 4, 0.7, 12.6, 14.6, 0.4),
      F("Kollektor qumdaşı", 3300, "#c4a047", 5, 1.1, 11.8, 15.2),
    ],
    tips: ["Dolomitdə PDC tez zədələnir. Impreg yavaşdır, amma trip sayını azaldır. Trip xərcini dərinlik artırır.", "Casing-i çox tez endirmə: pul və vaxt gedir. Yalnız MW çatlama limitinə yaxınlaşanda endir."],
  },
];

export const FORMATIONS: Formation[] = [...STANDARD_FORMATIONS];

/** Ssenarini tətbiq et (FORMATIONS və WELL yerində dəyişdirilir). */
export function applyDrillScenario(id: string): DrillScenario {
  const sc = SCENARIOS.find((x) => x.id === id) ?? SCENARIOS[1];
  Object.assign(WELL, BASE_WELL, sc.well);
  FORMATIONS.length = 0;
  FORMATIONS.push(...sc.formations);
  return sc;
}

export const BITS: Record<BitType, { name: string; short: string; cost: number; wear: number; eff: (h: number) => number; hint: string }> = {
  tricone: {
    name: "Tricone (diyircəkli)", short: "Tricone", cost: 40, wear: 1.6,
    eff: (h) => (h <= 4 ? 0.9 : h <= 6 ? 0.6 : 0.5),
    hint: "Ucuz. Yumşaq formasiyada yaxşıdır, tez yeyilir.",
  },
  pdc: {
    name: "PDC", short: "PDC", cost: 90, wear: 1.0,
    eff: (h) => (h <= 6 ? 1.2 : 0.5),
    hint: "Yumşaq və orta formasiyada ən sürətli. Sərt süxurda zədələnir.",
  },
  impreg: {
    name: "Impregnated (almazlı)", short: "Impreg", cost: 140, wear: 0.45,
    eff: (h) => (h <= 4 ? 0.4 : h <= 6 ? 0.55 : 0.75),
    hint: "Bahalı və yavaş, amma sərt süxurda uzun işləyir.",
  },
};

export type Pending = null | "kick" | "stuck" | "loss" | "td";
export type Status = "running" | "won" | "lost";

export type IncidentType = "kick" | "stuck" | "loss" | "bit" | "blowout" | "info";
export interface Incident {
  type: IncidentType;
  hour: number;
  depth: number;
  msg: string;
  lesson?: { href: string; label: string };
}

export interface GameState {
  depth: number;
  hours: number;
  spend: number;
  wob: number; // klb
  rpm: number;
  mw: number; // ppg
  bit: BitType;
  bitHealth: number; // 0-100
  shoes: number[]; // casing shoe dərinlikləri
  holeLoad: number; // 0-100 (çıxarılmamış çınqıl)
  kick: number; // 0-100
  loss: number; // 0-100
  stuckTries: number;
  pending: Pending;
  status: Status;
  endReason: string;
  seed: number;
  incidents: Incident[];
  counts: { kick: number; stuck: number; loss: number; bits: number; wellControlFails: number };
  startSeed: number;
  trace: { d: number; rop: number }[];
  lastRop: number;
}

export const LESSONS = {
  kick: { href: "/learn/drilling/well-control", label: "Quyu nəzarəti dərsi" },
  stuck: { href: "/learn/drilling/drilling-problems", label: "Qazma problemləri dərsi" },
  loss: { href: "/learn/drilling/drilling-fluid", label: "Qazma məhlulu dərsi" },
  casing: { href: "/learn/drilling/casing-design", label: "Casing dizaynı dərsi" },
  bit: { href: "/learn/drilling/bit-selection-rop", label: "Matkab seçimi dərsi" },
  hydraulics: { href: "/learn/drilling/drilling-hydraulics", label: "Hidravlika dərsi" },
};

/* ───────── köməkçilər ───────── */

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function formationIndex(depth: number): number {
  let idx = 0;
  for (let i = 0; i < FORMATIONS.length; i++) if (depth >= FORMATIONS[i].top) idx = i;
  return idx;
}
export const formationAt = (depth: number) => FORMATIONS[formationIndex(depth)];

/** Faktiki məsamə təzyiqi (keçiddə yumşaq dəyişir) */
export function poreAt(depth: number): number {
  const i = formationIndex(depth);
  const cur = FORMATIONS[i].pore + FORMATIONS[i].surprise;
  if (i === 0) return cur;
  const prev = FORMATIONS[i - 1].pore + FORMATIONS[i - 1].surprise;
  const t = clamp((depth - FORMATIONS[i].top) / WELL.rampM, 0, 1);
  return prev + (cur - prev) * t;
}
/** Proqnoz (oyunçuya göstərilən) məsamə təzyiqi */
export function prognosisPoreAt(depth: number): number {
  const i = formationIndex(depth);
  const cur = FORMATIONS[i].pore;
  if (i === 0) return cur;
  const prev = FORMATIONS[i - 1].pore;
  const t = clamp((depth - FORMATIONS[i].top) / WELL.rampM, 0, 1);
  return prev + (cur - prev) * t;
}
export const fracAtDepth = (depth: number) => formationAt(depth).frac;

export function lastShoe(s: Pick<GameState, "shoes">): number {
  return s.shoes.length ? s.shoes[s.shoes.length - 1] : 0;
}
/** Açıq quyu üçün çatlama limiti: shoe altındakı ən zəif nöqtə */
export function fracLimit(s: Pick<GameState, "shoes">): number {
  return fracAtDepth(lastShoe(s));
}

export function mulberry32(a: number) {
  let t = (a += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, next: a };
}

function rand(s: GameState): number {
  const r = mulberry32(s.seed);
  s.seed = r.next;
  return r.value;
}

export const toFt = (m: number) => m * 3.28084;
/** Qapadılmış quyuda dibdə təzyiq fərqi (psi) */
export const sidpp = (pore: number, mw: number, depth: number) => Math.max(0, 0.052 * toFt(depth) * (pore - mw));

export function initialState(seed = Date.now() % 100000): GameState {
  return {
    depth: 0, hours: 0, spend: 0,
    wob: 20, rpm: 100, mw: 9.2, bit: "tricone", bitHealth: 100,
    shoes: [], holeLoad: 0, kick: 0, loss: 0, stuckTries: 0,
    pending: null, status: "running", endReason: "", seed,
    incidents: [], counts: { kick: 0, stuck: 0, loss: 0, bits: 1, wellControlFails: 0 },
    trace: [], lastRop: 0, startSeed: seed,
  };
}

function clone(s: GameState): GameState {
  return { ...s, shoes: [...s.shoes], incidents: [...s.incidents], counts: { ...s.counts }, trace: [...s.trace] };
}

function log(s: GameState, type: IncidentType, msg: string, lesson?: Incident["lesson"]) {
  s.incidents.push({ type, hour: Math.round(s.hours), depth: Math.round(s.depth), msg, lesson });
}

function lose(s: GameState, reason: string) {
  s.status = "lost";
  s.endReason = reason;
  s.pending = null;
}

function checkLimits(s: GameState) {
  if (s.status !== "running") return;
  if (s.spend >= WELL.afe) lose(s, "Büdcə (AFE) bitdi. Layihə dayandırıldı.");
  else if (s.hours >= WELL.deadline) lose(s, "Vaxt limiti bitdi. Qazma ləğv edildi.");
}

/* ───────── ROP modeli ───────── */

export function computeRop(s: GameState): number {
  const f = formationAt(s.depth);
  const pore = poreAt(s.depth);
  const eff = BITS[s.bit].eff(f.hardness);
  const overbal = s.mw - pore;
  const chipHold = 1 - clamp(0.08 * (overbal - 0.6), 0, 0.4);
  const bitCond = 0.35 + 0.65 * (s.bitHealth / 100);
  const rop = 28 * eff * Math.pow(s.wob / 20, 0.8) * Math.pow(s.rpm / 100, 0.6) / Math.pow(f.hardness / 4, 0.7) * bitCond * chipHold;
  return clamp(rop, 0.5, 38);
}

/* ───────── bir saatlıq simulyasiya ───────── */

export function step(prev: GameState): GameState {
  if (prev.status !== "running" || prev.pending) return prev;
  const s = clone(prev);
  const f = formationAt(s.depth);
  const pore = poreAt(s.depth);
  const frac = fracLimit(s);

  // xərc: rig + məhlul
  s.spend += WELL.rigRate + 0.5 + (s.mw - 8.4) * 0.15;
  s.hours += 1;

  // qazma
  const rop = computeRop(s);
  s.lastRop = rop;
  s.depth = Math.min(WELL.td, s.depth + rop);
  s.trace.push({ d: Math.round(s.depth), rop: Math.round(rop * 10) / 10 });
  if (s.trace.length > 400) s.trace.shift();

  // matkab aşınması
  const hardPdc = s.bit === "pdc" && f.hardness > 6 ? 2.5 : 1;
  s.bitHealth = clamp(s.bitHealth - BITS[s.bit].wear * (s.wob / 20) * (s.rpm / 100) * f.abrasive * 2.2 * hardPdc, 0, 100);
  if (s.bitHealth <= 0 && prev.bitHealth > 0) {
    log(s, "bit", "Matkab tam yeyildi, sürət kəskin düşdü. Trip lazımdır.", LESSONS.bit);
  }

  // quyunun təmizlənməsi
  s.holeLoad = clamp(s.holeLoad + Math.max(0, rop * 0.5 - (s.rpm - 40) * 0.12 - 4) - 1.5, 0, 100);

  // təzyiq balansı
  const deficit = pore - s.mw;
  if (deficit > 0.02) {
    s.kick = clamp(s.kick + 14 + deficit * 30, 0, 150);
  } else {
    s.kick = Math.max(0, s.kick - 5);
  }
  if (s.kick >= 100) {
    log(s, "blowout", "Quyu nəzarətdən çıxdı: blowout.", LESSONS.kick);
    lose(s, "Blowout! Axın nəzarətsiz qaldı. Qazma dərhal dayandırıldı.");
    return s;
  }
  if (s.kick >= 15 && s.pending === null) {
    s.pending = "kick";
    s.counts.kick += 1;
    log(s, "kick", `Kick: məhlul çənində artım. MW (${s.mw.toFixed(1)} ppg) məsamə təzyiqindən (${pore.toFixed(1)} ppg) aşağı idi.`, LESSONS.kick);
    return s;
  }

  if (s.mw > frac - 0.05) {
    s.loss = clamp(s.loss + 22 + (s.mw - frac) * 40, 0, 150);
    s.spend += s.loss * 0.4;
  } else {
    s.loss = Math.max(0, s.loss - 20);
  }
  if (s.loss >= 100) {
    log(s, "loss", "Məhlul dövriyyəsi tam itdi.", LESSONS.loss);
    lose(s, "Dövriyyə tam itdi. Formasiya çatladı və quyu itirildi.");
    return s;
  }
  if (s.loss >= 50 && s.pending === null) {
    s.pending = "loss";
    s.counts.loss += 1;
    log(s, "loss", `Dövriyyə itkisi: MW (${s.mw.toFixed(1)} ppg) çatlama limitinə (${frac.toFixed(1)} ppg) çatdı.`, LESSONS.loss);
    return s;
  }

  // ilişmə
  const openLen = s.depth - lastShoe(s);
  let pStuck = s.holeLoad > 65 ? ((s.holeLoad - 65) / 100) * 0.9 : 0;
  if (s.mw - pore > 1.5 && openLen > 800) pStuck += 0.05 * (s.mw - pore - 1.4);
  if (pStuck > 0 && rand(s) < pStuck && s.pending === null) {
    s.pending = "stuck";
    s.counts.stuck += 1;
    s.stuckTries = 0;
    log(
      s, "stuck",
      s.holeLoad > 65 ? "Boru ilişdi: quyu çınqıldan təmizlənməyib (sürət yüksək, RPM aşağı idi)." : "Boru ilişdi: diferensial təzyiq (MW məsamə təzyiqindən çox yüksək).",
      LESSONS.stuck
    );
    return s;
  }

  // TD
  if (s.depth >= WELL.td && s.pending === null) s.pending = "td";

  checkLimits(s);
  return s;
}

/* ───────── oyunçu əməlləri ───────── */

export function setControls(s: GameState, c: Partial<Pick<GameState, "wob" | "rpm" | "mw">>): GameState {
  return {
    ...s,
    wob: c.wob !== undefined ? clamp(c.wob, 5, 45) : s.wob,
    rpm: c.rpm !== undefined ? clamp(c.rpm, 40, 180) : s.rpm,
    mw: c.mw !== undefined ? clamp(Math.round(c.mw * 10) / 10, 8.4, 15.5) : s.mw,
  };
}

export function tripTime(depth: number) {
  return 4 + (2 * depth) / 450;
}
export function tripBit(prev: GameState, bit: BitType): GameState {
  if (prev.status !== "running") return prev;
  const s = clone(prev);
  const hrs = tripTime(s.depth);
  s.hours += hrs;
  s.spend += hrs * WELL.rigRate + BITS[bit].cost;
  s.bit = bit;
  s.bitHealth = 100;
  s.holeLoad = Math.min(s.holeLoad, 20);
  s.counts.bits += 1;
  checkLimits(s);
  return s;
}

export function circulate(prev: GameState): GameState {
  if (prev.status !== "running" || prev.pending) return prev;
  const s = clone(prev);
  s.hours += 3;
  s.spend += 3 * WELL.rigRate + 2;
  s.holeLoad = Math.min(s.holeLoad, 10);
  checkLimits(s);
  return s;
}

export const MAX_CASINGS = 2;
export function casingCost(depth: number) {
  return Math.round(250 + depth * 0.28);
}
export function canSetCasing(s: GameState): { ok: boolean; why?: string } {
  if (s.shoes.length >= MAX_CASINGS) return { ok: false, why: "Maksimum 2 aralıq casing endirmək olar." };
  if (s.depth < 300) return { ok: false, why: "Casing üçün ən azı 300 m qazın." };
  if (s.depth < lastShoe(s) + 200) return { ok: false, why: "Əvvəlki shoe ilə ən azı 200 m fərq olmalıdır." };
  return { ok: true };
}
export function setCasing(prev: GameState): GameState {
  const chk = canSetCasing(prev);
  if (!chk.ok || prev.status !== "running" || prev.pending) return prev;
  const s = clone(prev);
  const hrs = 6 + s.depth / 200;
  s.hours += hrs;
  s.spend += hrs * WELL.rigRate + casingCost(s.depth);
  s.shoes.push(Math.round(s.depth));
  s.holeLoad = 0;
  s.loss = 0;
  log(s, "info", `Casing shoe ${Math.round(s.depth)} m-də endirildi. Çatlama limiti ${fracLimit(s).toFixed(1)} ppg oldu.`, LESSONS.casing);
  checkLimits(s);
  return s;
}

/* kick: quyunu bağla və öldürücü MW ilə dövr et */
export function killWell(prev: GameState, killMw: number): GameState {
  if (prev.pending !== "kick") return prev;
  const s = clone(prev);
  const pore = poreAt(s.depth);
  const frac = fracLimit(s);
  s.hours += 8;
  s.spend += 8 * WELL.rigRate + 120;
  const km = Math.round(killMw * 10) / 10;
  if (km < pore + 0.1) {
    s.counts.wellControlFails += 1;
    s.kick = clamp(s.kick + 30, 0, 150);
    log(s, "kick", `Öldürücü MW (${km.toFixed(1)} ppg) çatmadı: məsamə təzyiqi ${pore.toFixed(1)} ppg idi.`, LESSONS.kick);
    if (s.kick >= 100) {
      lose(s, "Blowout! Öldürücü məhlul çəkisi kifayət etmədi.");
      return s;
    }
    s.pending = "kick";
  } else if (km > frac - 0.1) {
    s.counts.wellControlFails += 1;
    s.mw = km;
    s.kick = 0;
    s.loss = 55;
    log(s, "loss", `Öldürücü MW (${km.toFixed(1)} ppg) çatlama limitinə (${frac.toFixed(1)} ppg) çox yaxın idi.`, LESSONS.loss);
    s.pending = "loss";
    s.counts.loss += 1;
  } else {
    s.mw = km;
    s.kick = 0;
    s.pending = null;
    log(s, "info", `Quyu uğurla öldürüldü, MW ${km.toFixed(1)} ppg.`, LESSONS.kick);
  }
  checkLimits(s);
  return s;
}

/* itki dövriyyəsi */
export function fixLoss(prev: GameState, how: "lcm" | "lower"): GameState {
  if (prev.pending !== "loss") return prev;
  const s = clone(prev);
  const frac = fracLimit(s);
  const pore = poreAt(s.depth);
  if (how === "lcm") {
    s.hours += 6;
    s.spend += 6 * WELL.rigRate + 80;
    if (s.mw <= frac + 0.2) {
      s.loss = 0;
      s.pending = null;
    } else {
      s.loss = 90;
      s.pending = "loss";
      log(s, "loss", "LCM pilli kömək etmədi: MW çatlama limitindən çox yüksəkdir.", LESSONS.loss);
    }
  } else {
    s.hours += 1;
    s.mw = Math.round((frac - 0.2) * 10) / 10;
    s.loss = 0;
    s.pending = null;
    if (s.mw < pore) log(s, "info", "MW azaldıldı, amma məsamə təzyiqindən aşağıdır. Kick riski var. Casing lazım ola bilər.", LESSONS.casing);
  }
  checkLimits(s);
  return s;
}

/* ilişmə */
export function freePipe(prev: GameState, how: "jar" | "pill"): GameState {
  if (prev.pending !== "stuck") return prev;
  const s = clone(prev);
  if (how === "jar") {
    s.hours += 6;
    s.spend += 6 * WELL.rigRate + 20;
    s.stuckTries += 1;
    if (rand(s) < 0.6) {
      s.pending = null;
      s.holeLoad = Math.min(s.holeLoad, 40);
    } else if (s.stuckTries >= 2) {
      s.hours += 40;
      s.spend += 40 * WELL.rigRate + 400;
      s.pending = null;
      s.holeLoad = 10;
      log(s, "stuck", "Boru azad olmadı: sidetrack qazılmalı oldu (+40 saat, +400 k$ əlavə).", LESSONS.stuck);
    }
  } else {
    s.hours += 12;
    s.spend += 12 * WELL.rigRate + 180;
    if (rand(s) < 0.9) {
      s.pending = null;
      s.holeLoad = Math.min(s.holeLoad, 30);
    } else {
      s.hours += 40;
      s.spend += 40 * WELL.rigRate + 400;
      s.pending = null;
      s.holeLoad = 10;
      log(s, "stuck", "Pill kömək etmədi: sidetrack lazım oldu (+40 saat, +400 k$).", LESSONS.stuck);
    }
  }
  checkLimits(s);
  return s;
}

export const PROD_CASING_COST = 900;
export function completeWell(prev: GameState): GameState {
  if (prev.pending !== "td") return prev;
  const s = clone(prev);
  s.hours += 20;
  s.spend += 20 * WELL.rigRate + PROD_CASING_COST;
  s.pending = null;
  if (s.spend >= WELL.afe || s.hours >= WELL.deadline) {
    lose(s, s.spend >= WELL.afe ? "TD-yə çatdın, amma büdcə tamamlamağa çatmadı." : "TD-yə çatdın, amma vaxt tamamlamağa çatmadı.");
    return s;
  }
  s.status = "won";
  s.endReason = "TD-yə çatdın və production casing endirildi.";
  log(s, "info", "Quyu tamamlandı: production casing endirildi.", LESSONS.casing);
  return s;
}

/* ───────── hesab ───────── */

export interface Result {
  score: number;
  stars: 1 | 2 | 3;
  parts: { label: string; value: number; max: number }[];
}
export function scoreOf(s: GameState): Result {
  const depthPart = Math.round((clamp(s.depth / WELL.td, 0, 1)) * (s.status === "won" ? 500 : 250));
  const won = s.status === "won";
  const budgetPart = won ? Math.round(clamp(1 - s.spend / WELL.afe, 0, 1) * 200) : 0;
  const timePart = won ? Math.round(clamp(1 - s.hours / WELL.deadline, 0, 1) * 150) : 0;
  const c = s.counts;
  const penalty = c.kick * 25 + c.stuck * 30 + c.loss * 20 + c.wellControlFails * 25;
  const safetyPart = won ? clamp(150 - penalty, 0, 150) : 0;
  const score = depthPart + budgetPart + timePart + safetyPart;
  return {
    score,
    stars: won ? (score >= 800 ? 3 : score >= 600 ? 2 : 1) : 1,
    parts: [
      { label: "Dərinlik", value: depthPart, max: won ? 500 : 250 },
      { label: "Büdcə qənaəti", value: budgetPart, max: 200 },
      { label: "Vaxt qənaəti", value: timePart, max: 150 },
      { label: "Təhlükəsizlik", value: safetyPart, max: 150 },
    ],
  };
}
