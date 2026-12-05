import type { LogData, ZoneType } from "./well-log-types";
import { zoneLabel } from "./well-log-explain";

export interface Interval {
  zone: ZoneType;
  top: number;
  base: number;
  thickness: number;
  samples: number;
  vsh: number | null;
  phie: number | null;
  sw: number | null;
}

export interface WellStats {
  gross: number;
  netReservoir: number;
  netPay: number;
  netToGross: number;
  avgPhiPay: number | null;
  avgSwPay: number | null;
  /** Σ φ·(1−Sw)·h — hidrokarbon məsamə qalınlığı (depth vahidi ilə) */
  hcpv: number;
  byZone: Record<string, number>;
  step: number;
}

const isNum = (v: number | null | undefined): v is number => v != null && Number.isFinite(v);

function depthArray(log: LogData): number[] {
  const raw = log.curves[log.depth_key] ?? [];
  const out: number[] = [];
  let last = 0;
  for (let i = 0; i < raw.length; i++) {
    const v = raw[i];
    if (isNum(v)) last = v;
    out.push(last);
  }
  return out;
}

function medianStep(dep: number[]): number {
  const d: number[] = [];
  for (let i = 1; i < dep.length; i++) d.push(Math.abs(dep[i] - dep[i - 1]));
  if (!d.length) return 1;
  d.sort((a, b) => a - b);
  return d[Math.floor(d.length / 2)] || 1;
}

function mean(values: (number | null | undefined)[]): number | null {
  const v = values.filter(isNum);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

export function buildIntervals(log: LogData): { intervals: Interval[]; step: number } {
  const dep = depthArray(log);
  const step = medianStep(dep);
  const zones = log.zones;
  const out: Interval[] = [];
  let s = 0;
  for (let i = 1; i <= zones.length; i++) {
    if (i === zones.length || zones[i] !== zones[s]) {
      const idx: number[] = [];
      for (let k = s; k < i; k++) idx.push(k);
      const col = (name: string) => (log.curves[name] ? idx.map((k) => log.curves[name][k]) : []);
      out.push({
        zone: zones[s],
        top: Math.min(dep[s], dep[i - 1]),
        base: Math.max(dep[s], dep[i - 1]),
        thickness: Math.abs(dep[i - 1] - dep[s]) + step,
        samples: i - s,
        vsh: mean(col("VSH")),
        phie: mean(col("PHIE")),
        sw: mean(col("SW")),
      });
      s = i;
    }
  }
  return { intervals: out, step };
}

export function buildStats(log: LogData): WellStats {
  const dep = depthArray(log);
  const step = medianStep(dep);
  const n = log.zones.length;
  const gross = n ? Math.abs(dep[n - 1] - dep[0]) + step : 0;

  const byZone: Record<string, number> = {};
  let netReservoir = 0;
  let netPay = 0;
  let hcpv = 0;
  const phiPay: number[] = [];
  const swPay: number[] = [];
  const phie = log.curves.PHIE;
  const sw = log.curves.SW;

  for (let i = 0; i < n; i++) {
    const z = log.zones[i];
    byZone[z] = (byZone[z] ?? 0) + step;
    if (z === "oil" || z === "gas" || z === "water") netReservoir += step;
    if (z === "oil" || z === "gas") {
      netPay += step;
      const p = phie?.[i];
      const s = sw?.[i];
      if (isNum(p)) phiPay.push(p);
      if (isNum(s)) swPay.push(s);
      if (isNum(p) && isNum(s)) hcpv += p * (1 - s) * step;
    }
  }

  return {
    gross,
    netReservoir,
    netPay,
    netToGross: gross ? netReservoir / gross : 0,
    avgPhiPay: mean(phiPay),
    avgSwPay: mean(swPay),
    hcpv,
    byZone,
    step,
  };
}

const num = (v: number | null | undefined, d: number) => (isNum(v) ? v.toFixed(d) : "");

export function buildLogCsv(log: LogData): string {
  const names = [log.depth_key, ...log.curve_names.filter((k) => k !== log.depth_key)];
  const lines = [[...names, "ZONE"].join(",")];
  const n = log.zones.length;
  for (let i = 0; i < n; i++) {
    const row = names.map((k) => {
      const v = log.curves[k]?.[i];
      return isNum(v) ? String(v) : "";
    });
    lines.push([...row, log.zones[i]].join(","));
  }
  return lines.join("\n");
}

export function buildIntervalsCsv(log: LogData): string {
  const { intervals } = buildIntervals(log);
  const lines = ["top,base,thickness,zone,samples,vsh,phie,sw"];
  intervals.forEach((r) =>
    lines.push(
      [
        r.top.toFixed(1),
        r.base.toFixed(1),
        r.thickness.toFixed(1),
        zoneLabel(r.zone),
        r.samples,
        num(r.vsh, 3),
        num(r.phie, 3),
        num(r.sw, 3),
      ].join(","),
    ),
  );
  return lines.join("\n");
}

export function downloadText(filename: string, text: string, mime = "text/csv") {
  const blob = new Blob(["\ufeff" + text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
