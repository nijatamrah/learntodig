import type { LogData, ZoneType } from "./well-log-types";

/**
 * Sadələşdirilmiş petrofizik interpretasiya (təhsil məqsədli).
 *
 *  1. Vsh    — GR index → Larionov (Tertiary) düzəlişi
 *  2. φ      — sıxlıq (φD) və neytron (φN) məsaməliyi; qazda kvadrat-orta
 *  3. φe     — şist düzəlişi: φT · (1 − Vsh)
 *  4. Sw     — Archie:  Sw = ( a·Rw / (φe^m · Rt) )^(1/n)
 *  5. Zona   — Vsh / φe / Sw kəsimləri + neytron–sıxlıq ayrılması (qaz)
 */

export interface PetroParams {
  rw: number;
  a: number;
  m: number;
  n: number;
  rhoMa: number;
  rhoFl: number;
  vshCut: number;
  phiCut: number;
  swCut: number;
}

export const DEFAULT_PARAMS: PetroParams = {
  rw: 0.05,
  a: 1,
  m: 2,
  n: 2,
  rhoMa: 2.65,
  rhoFl: 1.0,
  vshCut: 0.4,
  phiCut: 0.08,
  swCut: 0.6,
};

/** Neytron–sıxlıq ayrılması bu həddi keçəndə qaz effekti sayılır (v/v) */
export const GAS_SEPARATION = 0.04;

export const DERIVED_NAMES = ["VSH", "PHIE", "SW"] as const;

const GR_NAMES = ["GR", "GR_EDIT", "CGR", "GRC", "GR_1"];
const RES_NAMES = ["RESD", "RT", "ILD", "RD", "LLD", "AT90", "RESISTIVITY"];
const NPHI_NAMES = ["NPHI", "NPHI_LS", "TNPH", "CNL", "PHIN", "NPOR"];
const RHOB_NAMES = ["RHOB", "RHOZ", "DEN", "RHO", "ZDEN"];

export function findCurve(log: LogData, aliases: string[]): string | undefined {
  return log.curve_names.find((k) => aliases.includes(k.toUpperCase()) && log.curves[k]);
}

export interface PetroResult {
  available: { vsh: boolean; phi: boolean; sw: boolean };
  curves: Record<string, (number | null)[]>;
  names: string[];
  zones: ZoneType[];
  grClean: number | null;
  grShale: number | null;
}

const isNum = (v: number | null | undefined): v is number => v != null && Number.isFinite(v);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function quantile(sorted: number[], q: number): number {
  if (!sorted.length) return 0;
  const p = (sorted.length - 1) * q;
  const lo = Math.floor(p);
  const hi = Math.ceil(p);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (p - lo);
}

/** LAS parametrlərini (RW, RHOMA) standart parametrlərlə birləşdirir */
export function paramsFromLog(log: LogData, base: PetroParams = DEFAULT_PARAMS): PetroParams {
  const lp = log.las_params ?? {};
  return {
    ...base,
    rw: isNum(lp.RW) && lp.RW > 0 ? lp.RW : base.rw,
    rhoMa: isNum(lp.RHOMA) && lp.RHOMA > 1.5 ? lp.RHOMA : base.rhoMa,
  };
}

/** Köhnə (yalnız GR + RES) sadə təsnifat — petrofizika hesablana bilmədikdə fallback */
function fallbackZone(gr: number | null, res: number | null): ZoneType {
  if (gr == null || res == null) return "unknown";
  if (gr > 80) return "shale";
  if (res > 200) return "oil";
  if (res > 50) return "gas";
  return "water";
}


/**
 * Sərhəd (shoulder-bed) təmizləməsi: şist kənarındakı nazik keçid zolaqları şist sayılır,
 * təkcə nümunəlik zolaqlar isə daha uzun qonşuya birləşdirilir.
 */
function cleanZones(zones: ZoneType[], vsh: (number | null)[]): ZoneType[] {
  const out = zones.slice();
  for (let pass = 0; pass < 2; pass++) {
    const runs: { s: number; e: number; z: ZoneType }[] = [];
    let s = 0;
    for (let i = 1; i <= out.length; i++) {
      if (i === out.length || out[i] !== out[s]) {
        runs.push({ s, e: i - 1, z: out[s] });
        s = i;
      }
    }
    runs.forEach((r, k) => {
      if (r.z === "shale" || r.z === "unknown") return;
      const len = r.e - r.s + 1;
      if (len > 2) return;
      const prev = runs[k - 1];
      const next = runs[k + 1];
      let sum = 0;
      for (let i = r.s; i <= r.e; i++) sum += vsh[i] ?? 0;
      const meanV = sum / len;
      let target: ZoneType | null = null;
      if (meanV >= 0.12 && (prev?.z === "shale" || next?.z === "shale")) {
        target = "shale";
      } else if (len === 1) {
        const lp = prev ? prev.e - prev.s + 1 : -1;
        const ln = next ? next.e - next.s + 1 : -1;
        target = lp >= ln ? (prev?.z ?? null) : (next?.z ?? null);
      }
      if (target) for (let i = r.s; i <= r.e; i++) out[i] = target;
    });
  }
  return out;
}

export function computePetro(log: LogData, p: PetroParams): PetroResult {
  const n = log.zones.length;
  const grKey = findCurve(log, GR_NAMES);
  const resKey = findCurve(log, RES_NAMES);
  const nKey = findCurve(log, NPHI_NAMES);
  const rKey = findCurve(log, RHOB_NAMES);

  const gr = grKey ? log.curves[grKey] : null;
  const res = resKey ? log.curves[resKey] : null;
  const nphiRaw = nKey ? log.curves[nKey] : null;
  const rhob = rKey ? log.curves[rKey] : null;

  const nphiPct =
    nphiRaw != null && nphiRaw.reduce<number>((m, v) => (isNum(v) && v > m ? v : m), 0) > 1.5;

  // GR cizgiləri (təmiz qum / şist)
  let grClean: number | null = null;
  let grShale: number | null = null;
  if (gr) {
    const vals = gr.filter(isNum).sort((x, y) => x - y);
    if (vals.length > 3) {
      grClean = quantile(vals, 0.05);
      grShale = quantile(vals, 0.95);
      if (grShale - grClean < 1e-6) {
        grClean = null;
        grShale = null;
      }
    }
  }

  const hasVsh = grClean != null && grShale != null;
  const hasPhi = nphiRaw != null || rhob != null;
  const hasSw = hasPhi && res != null;

  const vsh: (number | null)[] = new Array(n).fill(null);
  const phie: (number | null)[] = new Array(n).fill(null);
  const sw: (number | null)[] = new Array(n).fill(null);
  const zones: ZoneType[] = new Array(n);

  const denom = p.rhoMa - p.rhoFl;

  for (let i = 0; i < n; i++) {
    // Vsh
    let v: number | null = null;
    if (hasVsh && isNum(gr![i])) {
      const igr = clamp((gr![i]! - grClean!) / (grShale! - grClean!), 0, 1);
      v = clamp(0.083 * (Math.pow(2, 3.7 * igr) - 1), 0, 1);
    }
    vsh[i] = v;

    // Məsaməlik
    const phiD = rhob && isNum(rhob[i]) && denom > 0 ? clamp((p.rhoMa - rhob[i]!) / denom, 0, 0.5) : null;
    const phiN =
      nphiRaw && isNum(nphiRaw[i]) ? clamp(nphiPct ? nphiRaw[i]! / 100 : nphiRaw[i]!, 0, 0.6) : null;

    let phiT: number | null = null;
    let sep = 0;
    if (phiD != null && phiN != null) {
      sep = phiD - phiN;
      phiT = sep > GAS_SEPARATION ? Math.sqrt((phiD * phiD + phiN * phiN) / 2) : (phiD + phiN) / 2;
    } else if (phiD != null) {
      phiT = phiD;
    } else if (phiN != null) {
      phiT = phiN;
    }
    const pe = phiT == null ? null : phiT * (1 - (v ?? 0));
    phie[i] = pe;

    // Archie Sw
    let s: number | null = null;
    if (hasSw && pe != null && isNum(res![i]) && res![i]! > 0) {
      if (pe < 0.02) s = 1;
      else s = clamp(Math.pow((p.a * p.rw) / (Math.pow(pe, p.m) * res![i]!), 1 / p.n), 0, 1);
    }
    sw[i] = s;

    // Zona
    if (!hasVsh && !hasPhi) {
      zones[i] = fallbackZone(grKey && isNum(gr![i]) ? gr![i] : null, resKey && isNum(res![i]) ? res![i] : null);
    } else if (v != null && v >= p.vshCut) {
      zones[i] = "shale";
    } else if (pe == null) {
      zones[i] = "unknown";
    } else if (pe < p.phiCut) {
      zones[i] = "tight";
    } else if (s == null) {
      zones[i] = "unknown";
    } else if (s <= p.swCut) {
      zones[i] = sep > GAS_SEPARATION ? "gas" : "oil";
    } else {
      zones[i] = "water";
    }
  }

  const curves: Record<string, (number | null)[]> = {};
  const names: string[] = [];
  const round = (x: number | null) => (x == null ? null : Math.round(x * 10000) / 10000);
  if (hasVsh) {
    curves.VSH = vsh.map(round);
    names.push("VSH");
  }
  if (hasPhi) {
    curves.PHIE = phie.map(round);
    names.push("PHIE");
  }
  if (hasSw) {
    curves.SW = sw.map(round);
    names.push("SW");
  }

  return {
    available: { vsh: hasVsh, phi: hasPhi, sw: hasSw },
    curves,
    names,
    zones: cleanZones(zones, vsh),
    grClean,
    grShale,
  };
}

/** Əsas loqa hesablanmış əyriləri və yeni zonaları əlavə edir */
export function applyPetro(base: LogData, p: PetroParams): { log: LogData; petro: PetroResult } {
  const petro = computePetro(base, p);
  const baseNames = base.curve_names.filter((k) => !(DERIVED_NAMES as readonly string[]).includes(k));
  const baseCurves: Record<string, (number | null)[]> = {};
  Object.keys(base.curves).forEach((k) => {
    if (!(DERIVED_NAMES as readonly string[]).includes(k)) baseCurves[k] = base.curves[k];
  });
  return {
    petro,
    log: {
      ...base,
      curves: { ...baseCurves, ...petro.curves },
      curve_names: [...baseNames, ...petro.names],
      zones: petro.zones,
    },
  };
}
