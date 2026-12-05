"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { LogData, ZoneType } from "@/lib/well-log-types";
import { zoneLabel } from "@/lib/well-log-explain";
import { GAS_SEPARATION } from "@/lib/petrophysics";
import styles from "./well-log.module.css";

// ─── Dizayn tokenləri (Drilling modulu ilə eyni) ──────────────────────────
const C = {
  bg: "#080C18",
  panel: "#0D1525",
  body: "#0A1121",
  line: "rgba(255,255,255,0.09)",
  grid: "rgba(255,255,255,0.055)",
  text: "#F0F4FF",
  muted: "#6B82A0",
  amber: "#F59E0B",
};

const ZONE_FILL: Record<ZoneType, string> = {
  oil: "#FBBF24",
  gas: "#F87171",
  water: "#38BDF8",
  shale: "#6B82A0",
  tight: "#2DD4BF",
  unknown: "transparent",
};

const SANS = "'Space Grotesk', Inter, system-ui, sans-serif";
const MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";

// ─── Layout ───────────────────────────────────────────────────────────────
const DEPTH_W = 62;
const ZONE_W = 12;
const MM_W = 30;
const GAP = 8;
const HEADER_H = 74;
const PAD_B = 10;
const PAD_R = 8;

// ─── Trek təriflərı (standart loq şkalaları) ──────────────────────────────
type Scale = [number, number];
type TrackKind = "gr" | "nd" | "plain";

interface CurveDef {
  aliases: string[];
  label: string;
  unit: string;
  color: string;
  dash?: number[];
  log?: boolean;
  scale: (maxVal: number) => Scale;
}

interface TrackFill {
  label: string;
  color: string;
}

interface TrackDef {
  id: string;
  title: string;
  short: string;
  kind: TrackKind;
  curves: CurveDef[];
  fill?: TrackFill;
  derived?: boolean;
}

const TRACK_DEFS: TrackDef[] = [
  {
    id: "gr",
    title: "Gamma Ray",
    short: "GR",
    kind: "gr",
    fill: { label: "GR", color: "rgba(52,211,153,0.13)" },
    curves: [
      {
        aliases: ["GR", "GR_EDIT", "CGR", "GRC", "GR_1"],
        label: "GR",
        unit: "GAPI",
        color: "#34D399",
        scale: () => [0, 150],
      },
    ],
  },
  {
    id: "res",
    title: "Resistivity",
    short: "RES",
    kind: "plain",
    curves: [
      {
        aliases: ["RESD", "RT", "ILD", "RD", "LLD", "AT90", "RESISTIVITY"],
        label: "RESD",
        unit: "OHMM",
        color: "#FB923C",
        log: true,
        scale: () => [0.2, 2000],
      },
    ],
  },
  {
    id: "nd",
    title: "Neutron – Density",
    short: "N–D",
    kind: "nd",
    curves: [
      {
        aliases: ["NPHI", "NPHI_LS", "TNPH", "CNL", "PHIN", "NPOR"],
        label: "NPHI",
        unit: "V/V",
        color: "#38BDF8",
        dash: [5, 3],
        scale: (m) => (m > 1.5 ? [45, -15] : [0.45, -0.15]),
      },
      {
        aliases: ["RHOB", "RHOZ", "DEN", "RHO", "ZDEN"],
        label: "RHOB",
        unit: "G/C3",
        color: "#F87171",
        scale: () => [1.95, 2.95],
      },
    ],
  },
  {
    id: "dt",
    title: "Sonic",
    short: "DT",
    kind: "plain",
    curves: [
      {
        aliases: ["DT", "DTC", "AC", "DT24", "DTCO"],
        label: "DT",
        unit: "US/F",
        color: "#A78BFA",
        scale: () => [140, 40],
      },
    ],
  },
  {
    id: "vsh",
    title: "Vsh (hesablanmış)",
    short: "VSH",
    kind: "plain",
    derived: true,
    fill: { label: "VSH", color: "rgba(214,163,107,0.28)" },
    curves: [
      {
        aliases: ["VSH"],
        label: "VSH",
        unit: "V/V",
        color: "#D6A36B",
        scale: () => [0, 1],
      },
    ],
  },
  {
    id: "phisw",
    title: "φe · Sw (hesablanmış)",
    short: "φ · Sw",
    kind: "plain",
    derived: true,
    fill: { label: "SW", color: "rgba(52,211,153,0.30)" },
    curves: [
      {
        aliases: ["PHIE"],
        label: "PHIE",
        unit: "V/V",
        color: "#2DD4BF",
        dash: [5, 3],
        scale: () => [0.4, 0],
      },
      {
        aliases: ["SW"],
        label: "SW",
        unit: "V/V",
        color: "#60A5FA",
        scale: () => [1, 0],
      },
    ],
  },
];

const OTHER_PALETTE = ["#FBBF24", "#2DD4BF", "#F472B6", "#A3E635", "#FB7185"];

interface BuiltCurve {
  key: string;
  label: string;
  unit: string;
  color: string;
  dash?: number[];
  left: number;
  right: number;
  log: boolean;
  fitted: boolean;
  data: (number | null)[];
}

interface BuiltTrack {
  id: string;
  title: string;
  short: string;
  kind: TrackKind;
  curves: BuiltCurve[];
  defaultOn: boolean;
  fill?: TrackFill;
  derived?: boolean;
}

// ─── "Bu nədir?" izahları ─────────────────────────────────────────────────
const TRACK_HELP: Record<string, { title: string; body: string; tip: string }> = {
  gr: {
    title: "Gamma Ray (GR)",
    body: "Formasiyanın təbii radioaktivliyini GAPI vahidi ilə ölçür. Şist tərkibində K, U və Th olduğuna görə yüksək, təmiz qum isə aşağı göstərir.",
    tip: "GR aşağı → təmiz qum (potensial kollektor). GR yüksək → şist. Vsh məhz bu əyridən hesablanır.",
  },
  res: {
    title: "Dərin rezistivlik (RESD / RT)",
    body: "Layın elektrik müqavimətini Ω·m ilə ölçür. Duzlu su elektriki keçirir (aşağı müqavimət); neft və qaz isə izolyatordur (yüksək müqavimət). Şkala loqaritmikdir.",
    tip: "Eyni məsaməlikdə rezistivlik artırsa, su doyumu azalır → hidrokarbon ehtimalı. Archie düsturu buna əsaslanır.",
  },
  nd: {
    title: "Neytron – Sıxlıq (NPHI / RHOB)",
    body: "Neytron əyrisi hidrogen indeksini, sıxlıq əyrisi isə bulk sıxlığı ölçür. Mayeylə dolu qumda iki əyri bir-birinə yaxın gedir.",
    tip: "Qazda neytron azalır (az hidrogen), sıxlıq da azalır → əyrilər aralanır və sarı 'krossover' yaranır. Şistdə neytron yüksək, sıxlıq böyük olur → boz sahə.",
  },
  dt: {
    title: "Sonic (DT)",
    body: "Səs dalğasının 1 ft-i keçmə vaxtını (µs/ft) ölçür. Süxur sıxdırsa DT kiçikdir; məsaməlik və qaz artdıqca DT böyüyür (Wyllie düsturu).",
    tip: "Seysmik data ilə bağlamada (well-tie) və məsaməliyin üçüncü qiymətləndirməsində istifadə olunur.",
  },
  vsh: {
    title: "Vsh — şist həcmi (hesablanmış)",
    body: "GR indeksindən Larionov (Tertiary) düzəlişi ilə hesablanır: 0 = təmiz qum, 1 = təmiz şist.",
    tip: "Vsh kəsim həddindən (standart 0.4) böyükdürsə, interval kollektor sayılmır və 'şist' kimi rənglənir.",
  },
  phisw: {
    title: "φe və Sw (hesablanmış)",
    body: "φe — şist düzəlişli effektiv məsaməlik (sıxlıq və neytrondan). Sw — Archie düsturu ilə su doyumu: Sw = (a·Rw / (φe^m · Rt))^(1/n). Yaşıl sahə hidrokarbon doyumunu (1−Sw) göstərir.",
    tip: "Yüksək φe + aşağı Sw = potensial pay. Rw, m, n parametrlərini sağ paneldə dəyişib nəticəyə təsirini izlə.",
  },
};
const OTHER_HELP = {
  title: "Əlavə əyri",
  body: "Bu əyri standart trekə daxil deyil. Şkala məlumatın özünə görə avtomatik seçilib.",
  tip: "Mnemonikanın mənasını LAS faylındakı ~Curve bölməsində tapa bilərsən.",
};

// ─── Köməkçilər ───────────────────────────────────────────────────────────
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const p = (sorted.length - 1) * q;
  const lo = Math.floor(p);
  const hi = Math.ceil(p);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (p - lo);
}

function niceStep(raw: number): number {
  const r = raw > 0 && Number.isFinite(raw) ? raw : 1;
  const e = Math.pow(10, Math.floor(Math.log10(r)));
  const f = r / e;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e;
}

function fmtScale(v: number): string {
  return Number(v.toPrecision(3)).toString();
}

function buildCurve(
  def: CurveDef,
  key: string,
  data: (number | null)[],
  forceFit = false,
): BuiltCurve {
  const vals = data.filter(
    (v): v is number => v != null && Number.isFinite(v) && (!def.log || v > 0),
  );
  const maxVal = vals.reduce((m, v) => (v > m ? v : m), vals.length ? vals[0] : 0);
  const [a, b] = def.scale(maxVal);
  const reversed = a > b;
  let lo = Math.min(a, b);
  let hi = Math.max(a, b);
  let fitted = false;

  if (vals.length) {
    const outside = vals.filter((v) => v < lo || v > hi).length / vals.length;
    if (forceFit || outside > 0.15) {
      fitted = true;
      const s = [...vals].sort((x, y) => x - y);
      const p1 = quantile(s, 0.01);
      const p99 = quantile(s, 0.99);
      if (def.log) {
        lo = Math.pow(10, Math.floor(Math.log10(Math.max(p1, 1e-3))));
        hi = Math.pow(10, Math.ceil(Math.log10(Math.max(p99, 1e-2))));
        if (hi <= lo) hi = lo * 10;
      } else {
        const step = niceStep((p99 - p1) / 4);
        lo = Math.floor(p1 / step) * step;
        hi = Math.ceil(p99 / step) * step;
        if (hi <= lo) hi = lo + step;
      }
    }
  }

  return {
    key,
    label: def.label,
    unit: def.unit,
    color: def.color,
    dash: def.dash,
    left: reversed ? hi : lo,
    right: reversed ? lo : hi,
    log: !!def.log,
    fitted,
    data,
  };
}

function curveT(c: BuiltCurve, v: number): number {
  if (c.log) {
    const l = Math.log10(c.left);
    return (Math.log10(v) - l) / (Math.log10(c.right) - l);
  }
  return (v - c.left) / (c.right - c.left);
}

function zoomAround(
  a: number,
  b: number,
  frac: number,
  factor: number,
  n: number,
): [number, number] {
  const full = Math.max(1, n - 1);
  const minSpan = Math.min(full, Math.max(10, full * 0.02));
  const span = b - a;
  const next = clamp(span * factor, minSpan, full);
  const anchor = a + frac * span;
  let na = anchor - frac * next;
  na = clamp(na, 0, full - next);
  return [na, na + next];
}

interface WellChartProps {
  logData: LogData;
  onDepthSelect: (depth: number) => void;
  selectedDepth: number | null;
  /** Neytron–sıxlıq ayrılmasını hesablamaq üçün matriks/maye sıxlığı */
  petro?: { rhoMa: number; rhoFl: number };
}

interface DragState {
  mode: "pan" | "mm";
  startY: number;
  startView: [number, number];
  moved: boolean;
}

export default function WellChart({ logData, onDepthSelect, selectedDepth, petro }: WellChartProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<DragState | null>(null);

  const { curves, depth_key, curve_names, zones } = logData;

  // Dərinlik massivi (null-lar doldurulur)
  const dep = useMemo(() => {
    const raw = curves[depth_key] ?? [];
    const out: number[] = new Array(raw.length);
    let last = NaN;
    for (let i = 0; i < raw.length; i++) {
      const v = raw[i];
      if (v != null && Number.isFinite(v)) last = v;
      out[i] = last;
    }
    const firstValid = out.find((v) => !Number.isNaN(v)) ?? 0;
    for (let i = 0; i < out.length && Number.isNaN(out[i]); i++) out[i] = firstValid;
    return out;
  }, [curves, depth_key]);

  const n = dep.length;
  const full = Math.max(1, n - 1);

  const geo = useMemo(() => {
    const asc = n < 2 || dep[n - 1] >= dep[0];
    return {
      idxToDepth(i: number): number {
        if (n === 0) return 0;
        const c = clamp(i, 0, n - 1);
        const i0 = Math.floor(c);
        const i1 = Math.min(i0 + 1, n - 1);
        return dep[i0] + (dep[i1] - dep[i0]) * (c - i0);
      },
      depthToIdx(d: number): number {
        if (n < 2) return 0;
        const f = (x: number) => (asc ? dep[x] : -dep[x]);
        const t = asc ? d : -d;
        if (t <= f(0)) return 0;
        if (t >= f(n - 1)) return n - 1;
        let lo = 0;
        let hi = n - 1;
        while (hi - lo > 1) {
          const m = (lo + hi) >> 1;
          if (f(m) <= t) lo = m;
          else hi = m;
        }
        const a = f(lo);
        const b = f(hi);
        return lo + (b === a ? 0 : (t - a) / (b - a));
      },
    };
  }, [dep, n]);

  // Zona intervalları
  const runs = useMemo(() => {
    const r: { s: number; e: number; z: ZoneType }[] = [];
    let s = 0;
    for (let i = 1; i <= zones.length; i++) {
      if (i === zones.length || zones[i] !== zones[s]) {
        r.push({ s, e: i - 1, z: zones[s] });
        s = i;
      }
    }
    return r;
  }, [zones]);

  // Trekləri qur
  const tracks = useMemo<BuiltTrack[]>(() => {
    const used = new Set<string>();
    const out: BuiltTrack[] = [];
    for (const td of TRACK_DEFS) {
      const built: BuiltCurve[] = [];
      for (const cd of td.curves) {
        const key = curve_names.find((k) => !used.has(k) && cd.aliases.includes(k.toUpperCase()));
        if (key && curves[key]) {
          used.add(key);
          built.push(buildCurve(cd, key, curves[key]));
        }
      }
      if (built.length)
        out.push({
          id: td.id,
          title: td.title,
          short: td.short,
          kind: td.kind,
          curves: built,
          defaultOn: !td.derived,
          fill: td.fill && built.some((b) => b.label === td.fill!.label) ? td.fill : undefined,
          derived: td.derived,
        });
    }
    const noStandard = out.length === 0;
    curve_names
      .filter((k) => !used.has(k) && curves[k])
      .forEach((k, i) => {
        const def: CurveDef = {
          aliases: [k],
          label: k,
          unit: "",
          color: OTHER_PALETTE[i % OTHER_PALETTE.length],
          scale: () => [0, 1],
        };
        out.push({
          id: `x-${k}`,
          title: k,
          short: k,
          kind: "plain",
          curves: [buildCurve(def, k, curves[k], true)],
          defaultOn: noStandard && i < 3,
        });
      });
    return out;
  }, [curves, curve_names]);

  // ─── State ──────────────────────────────────────────────────────────────
  const [size, setSize] = useState({ w: 800, h: 640 });
  const [view, setView] = useState<[number, number]>([0, full]);
  const [hover, setHover] = useState<{ idx: number; x: number; y: number } | null>(null);
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [dragging, setDragging] = useState(false);
  const [helpId, setHelpId] = useState<string | null>(null);

  const isOn = useCallback(
    (t: BuiltTrack) => overrides[t.id] ?? (t.derived ? size.w >= 760 : t.defaultOn),
    [overrides, size.w],
  );
  const visibleTracks = useMemo(
    () => tracks.filter((t) => isOn(t)),
    [tracks, isOn],
  );

  const chartH = size.h - HEADER_H - PAD_B;
  const mmX0 = size.w - MM_W - PAD_R;

  // Resize
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = Math.floor(entries[0].contentRect.width);
      if (w > 0) setSize((p) => (p.w === w ? p : { w, h: w < 560 ? 520 : 640 }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Wheel zoom (non-passive)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const frac = clamp((e.clientY - rect.top - HEADER_H) / chartH, 0, 1);
      const factor = Math.exp(e.deltaY * 0.0015);
      setView(([a, b]) => zoomAround(a, b, frac, factor, n));
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, [chartH, n]);

  // ─── Çəkmə ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || n === 0) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(size.w * dpr);
    canvas.height = Math.round(size.h * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const W = size.w;
    const H = size.h;
    const top = HEADER_H;
    const [v0, v1] = view;
    const span = Math.max(1e-6, v1 - v0);
    const yOf = (i: number) => top + ((i - v0) / span) * chartH;

    const tracksX0 = DEPTH_W + ZONE_W + 4;
    const tracksX1 = mmX0 - GAP;
    const vt = visibleTracks;
    const trackW = vt.length ? (tracksX1 - tracksX0) / vt.length : tracksX1 - tracksX0;

    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = C.panel;
    ctx.fillRect(0, 0, W, HEADER_H);

    if (vt.length === 0) {
      ctx.fillStyle = C.muted;
      ctx.font = `13px ${SANS}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Ən azı bir trek seçin", W / 2, H / 2);
      return;
    }

    // Seçilmiş aralıq + stride
    const iS = Math.max(0, Math.floor(v0) - 1);
    const iE = Math.min(n - 1, Math.ceil(v1) + 1);
    const stride = Math.max(1, Math.floor((iE - iS) / (chartH * 1.2)));

    // ── Gövdə (clip) ──
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top, tracksX1 + 1, chartH);
    ctx.clip();

    // Trek fonları
    vt.forEach((_, ti) => {
      ctx.fillStyle = C.body;
      ctx.fillRect(tracksX0 + ti * trackW, top, trackW, chartH);
    });

    // Zona tinti (trek fonunda) və zona sütunu
    for (const r of runs) {
      if (r.z === "unknown") continue;
      const ya = yOf(r.s - 0.5);
      const yb = yOf(r.e + 0.5);
      if (yb < top || ya > top + chartH) continue;
      ctx.globalAlpha = 0.07;
      ctx.fillStyle = ZONE_FILL[r.z];
      ctx.fillRect(tracksX0, ya, tracksX1 - tracksX0, Math.max(1, yb - ya));
      ctx.globalAlpha = 0.9;
      ctx.fillRect(DEPTH_W, ya, ZONE_W, Math.max(1, yb - ya));
    }
    ctx.globalAlpha = 1;

    // Dərinlik şəbəkəsi + etiketlər
    const dA = geo.idxToDepth(v0);
    const dB = geo.idxToDepth(v1);
    const dLo = Math.min(dA, dB);
    const dHi = Math.max(dA, dB);
    const step = niceStep((dHi - dLo) / Math.max(4, Math.floor(chartH / 60)));
    const decimals = step >= 1 ? 0 : step >= 0.1 ? 1 : 2;
    const depthLabels: { y: number; text: string }[] = [];
    for (let m = Math.ceil(dLo / step), guard = 0; m * step <= dHi + 1e-9 && guard < 400; m++, guard++) {
      const d = m * step;
      const y = yOf(geo.depthToIdx(d));
      if (y < top - 1 || y > top + chartH + 1) continue;
      ctx.strokeStyle = C.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tracksX0, y + 0.5);
      ctx.lineTo(tracksX1, y + 0.5);
      ctx.stroke();
      depthLabels.push({ y, text: d.toFixed(decimals) });
    }

    // Trek daxili: şaquli şəbəkə + əyrilər
    vt.forEach((track, ti) => {
      const x0 = tracksX0 + ti * trackW;

      // Şaquli şəbəkə
      ctx.strokeStyle = C.grid;
      ctx.lineWidth = 1;
      const first = track.curves[0];
      const vlines: number[] = [];
      if (first.log) {
        const lo = Math.floor(Math.log10(Math.min(first.left, first.right)));
        const hi = Math.ceil(Math.log10(Math.max(first.left, first.right)));
        for (let k = lo; k <= hi; k++) {
          const t = curveT(first, Math.pow(10, k));
          if (t >= 0 && t <= 1) vlines.push(t);
        }
      } else {
        [0.25, 0.5, 0.75].forEach((t) => vlines.push(t));
      }
      vlines.forEach((t) => {
        const x = Math.round(x0 + t * trackW) + 0.5;
        ctx.beginPath();
        ctx.moveTo(x, top);
        ctx.lineTo(x, top + chartH);
        ctx.stroke();
      });

      // Nöqtələr
      const pts = track.curves.map((c) => {
        const arr: ({ x: number; y: number } | null)[] = [];
        const idxs: number[] = [];
        for (let i = iS; i <= iE; i += stride) {
          const v = c.data[i];
          idxs.push(i);
          if (v == null || !Number.isFinite(v) || (c.log && v <= 0)) {
            arr.push(null);
          } else {
            const t = clamp(curveT(c, v), -0.03, 1.03);
            arr.push({ x: x0 + t * trackW, y: yOf(i) });
          }
        }
        return arr;
      });

      // Doldurma: sol kənardan seçilmiş əyriyə qədər (GR, Vsh, 1−Sw)
      if (track.fill) {
        const fi = Math.max(0, track.curves.findIndex((c) => c.label === track.fill!.label));
        ctx.fillStyle = track.fill.color;
        const arr = pts[fi];
        let run: { x: number; y: number }[] = [];
        const flush = () => {
          if (run.length > 1) {
            ctx.beginPath();
            ctx.moveTo(x0, run[0].y);
            run.forEach((p) => ctx.lineTo(p.x, p.y));
            ctx.lineTo(x0, run[run.length - 1].y);
            ctx.closePath();
            ctx.fill();
          }
          run = [];
        };
        arr.forEach((p) => (p ? run.push(p) : flush()));
        flush();
      }

      // Neytron–Sıxlıq kəsişməsi: rəng fiziki ayrılmaya görə (φD − φN > 0.04 → qaz)
      if (track.kind === "nd" && track.curves.length === 2 && !track.curves[0].fitted && !track.curves[1].fitted) {
        const an = pts[0];
        const ar = pts[1];
        const nc = track.curves[0];
        const rc = track.curves[1];
        const pct = Math.max(Math.abs(nc.left), Math.abs(nc.right)) > 1.5;
        const rhoMa = petro?.rhoMa ?? 2.65;
        const rhoFl = petro?.rhoFl ?? 1.0;
        const sepAt = (i: number): number | null => {
          const nv = nc.data[i];
          const rv = rc.data[i];
          if (nv == null || rv == null) return null;
          return (rhoMa - rv) / (rhoMa - rhoFl) - (pct ? nv / 100 : nv);
        };
        for (let k = 0; k < an.length - 1; k++) {
          const n1 = an[k], n2 = an[k + 1], r1 = ar[k], r2 = ar[k + 1];
          if (!n1 || !n2 || !r1 || !r2) continue;
          const s1 = sepAt(iS + k * stride);
          const s2 = sepAt(iS + (k + 1) * stride);
          if (s1 == null || s2 == null) continue;
          ctx.fillStyle = (s1 + s2) / 2 > GAS_SEPARATION ? "rgba(251,191,36,0.42)" : "rgba(148,163,184,0.14)";
          ctx.beginPath();
          ctx.moveTo(r1.x, r1.y);
          ctx.lineTo(n1.x, n1.y);
          ctx.lineTo(n2.x, n2.y);
          ctx.lineTo(r2.x, r2.y);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Əyrilər
      track.curves.forEach((c, ci) => {
        ctx.strokeStyle = c.color;
        ctx.lineWidth = 1.6;
        ctx.lineJoin = "round";
        ctx.setLineDash(c.dash ?? []);
        ctx.beginPath();
        let started = false;
        pts[ci].forEach((p) => {
          if (!p) {
            started = false;
            return;
          }
          if (!started) {
            ctx.moveTo(p.x, p.y);
            started = true;
          } else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
        ctx.setLineDash([]);
      });
    });

    // Seçilmiş dərinlik
    if (selectedDepth !== null) {
      const y = yOf(geo.depthToIdx(selectedDepth));
      if (y >= top && y <= top + chartH) {
        ctx.strokeStyle = C.amber;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(DEPTH_W, y);
        ctx.lineTo(tracksX1, y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = C.amber;
        ctx.beginPath();
        ctx.moveTo(DEPTH_W - 2, y - 5);
        ctx.lineTo(DEPTH_W + 5, y);
        ctx.lineTo(DEPTH_W - 2, y + 5);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Crosshair
    if (hover) {
      const y = yOf(hover.idx);
      if (y >= top && y <= top + chartH) {
        ctx.strokeStyle = "rgba(240,244,255,0.5)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(DEPTH_W, y + 0.5);
        ctx.lineTo(tracksX1, y + 0.5);
        ctx.stroke();
        const label = dep[hover.idx].toFixed(decimals || 1);
        ctx.font = `600 10px ${MONO}`;
        const tw = ctx.measureText(label).width + 10;
        ctx.fillStyle = C.amber;
        ctx.fillRect(DEPTH_W - 4 - tw, y - 8, tw, 16);
        ctx.fillStyle = C.bg;
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(label, DEPTH_W - 9, y);
      }
    }
    ctx.restore();

    // Dərinlik etiketləri (klipdən kənarda — kənar etiketlər kəsilməsin)
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top - 8, DEPTH_W, chartH + 16);
    ctx.clip();
    ctx.font = `10px ${MONO}`;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillStyle = C.muted;
    depthLabels.forEach((l) => ctx.fillText(l.text, DEPTH_W - 6, l.y));
    ctx.restore();

    // Çərçivələr
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    vt.forEach((_, ti) => {
      ctx.strokeRect(Math.round(tracksX0 + ti * trackW) + 0.5, top + 0.5, Math.round(trackW) - 1, chartH - 1);
    });
    ctx.strokeRect(DEPTH_W + 0.5, top + 0.5, ZONE_W - 1, chartH - 1);

    // ── Başlıqlar ──
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = C.muted;
    ctx.font = `600 9px ${MONO}`;
    ctx.textAlign = "left";
    ctx.fillText(depth_key.toUpperCase(), 8, HEADER_H - 8);
    ctx.textAlign = "center";
    ctx.fillText("Z", DEPTH_W + ZONE_W / 2, HEADER_H - 8);

    vt.forEach((track, ti) => {
      const x0 = tracksX0 + ti * trackW;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, 0, trackW, HEADER_H);
      ctx.clip();
      ctx.strokeStyle = C.line;
      ctx.strokeRect(Math.round(x0) + 0.5, 0.5, Math.round(trackW) - 1, HEADER_H - 1);

      const compact = trackW < 125;
      ctx.fillStyle = C.muted;
      ctx.font = `600 9px ${MONO}`;
      ctx.textAlign = "left";
      ctx.fillText((compact ? track.short : track.title).toUpperCase(), x0 + 6, 13);

      track.curves.forEach((c, ci) => {
        const ry = 30 + ci * 24;
        ctx.strokeStyle = c.color;
        ctx.lineWidth = 2;
        ctx.setLineDash(c.dash ?? []);
        ctx.fillStyle = c.color;
        if (compact) {
          // dar trek: ad + xətt + aşağıda şkala
          ctx.font = `700 10px ${SANS}`;
          ctx.textAlign = "center";
          ctx.fillText(c.label, x0 + trackW / 2, ry);
          ctx.beginPath();
          ctx.moveTo(x0 + 5, ry + 4);
          ctx.lineTo(x0 + trackW - 5, ry + 4);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.font = `7.5px ${MONO}`;
          ctx.textAlign = "left";
          ctx.fillText(fmtScale(c.left), x0 + 5, ry + 14);
          ctx.textAlign = "right";
          ctx.fillText(fmtScale(c.right), x0 + trackW - 5, ry + 14);
        } else {
          ctx.font = `9px ${MONO}`;
          ctx.textAlign = "left";
          ctx.fillText(fmtScale(c.left), x0 + 6, ry);
          ctx.textAlign = "right";
          ctx.fillText(fmtScale(c.right), x0 + trackW - 6, ry);
          ctx.font = `700 11px ${SANS}`;
          ctx.textAlign = "center";
          ctx.fillText(c.unit ? `${c.label} · ${c.unit}` : c.label, x0 + trackW / 2, ry);
          ctx.beginPath();
          ctx.moveTo(x0 + 6, ry + 7);
          ctx.lineTo(x0 + trackW - 6, ry + 7);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      });
      ctx.restore();
    });

    // ── Minimap ──
    ctx.fillStyle = C.panel;
    ctx.fillRect(mmX0, top, MM_W, chartH);
    const mmY = (i: number) => top + (i / full) * chartH;
    for (const r of runs) {
      if (r.z === "unknown") continue;
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = ZONE_FILL[r.z];
      const ya = mmY(Math.max(0, r.s - 0.5));
      const yb = mmY(Math.min(full, r.e + 0.5));
      ctx.fillRect(mmX0, ya, MM_W, Math.max(1, yb - ya));
    }
    ctx.globalAlpha = 1;
    const ref = vt[0].curves[0];
    const mmStride = Math.max(1, Math.floor(n / (chartH * 1.2)));
    ctx.strokeStyle = "rgba(240,244,255,0.75)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    let st = false;
    for (let i = 0; i < n; i += mmStride) {
      const v = ref.data[i];
      if (v == null || !Number.isFinite(v) || (ref.log && v <= 0)) {
        st = false;
        continue;
      }
      const x = mmX0 + clamp(curveT(ref, v), 0, 1) * MM_W;
      if (!st) {
        ctx.moveTo(x, mmY(i));
        st = true;
      } else ctx.lineTo(x, mmY(i));
    }
    ctx.stroke();
    const vy1 = mmY(v0);
    const vy2 = mmY(v1);
    ctx.fillStyle = "rgba(245,158,11,0.18)";
    ctx.fillRect(mmX0, vy1, MM_W, Math.max(2, vy2 - vy1));
    ctx.strokeStyle = C.amber;
    ctx.strokeRect(mmX0 + 0.5, vy1 + 0.5, MM_W - 1, Math.max(2, vy2 - vy1) - 1);
    ctx.strokeStyle = C.line;
    ctx.strokeRect(mmX0 + 0.5, top + 0.5, MM_W - 1, chartH - 1);
    ctx.fillStyle = C.muted;
    ctx.font = `600 9px ${MONO}`;
    ctx.textAlign = "center";
    ctx.fillText("XƏRİTƏ", mmX0 + MM_W / 2, HEADER_H - 8);
  }, [size, view, hover, visibleTracks, runs, geo, dep, n, full, chartH, mmX0, selectedDepth, depth_key, petro]);

  // ─── Hadisələr ──────────────────────────────────────────────────────────
  const localPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const centerOnMinimap = useCallback(
    (y: number) => {
      const idx = clamp(((y - HEADER_H) / chartH) * full, 0, full);
      setView(([a, b]) => {
        const sp = b - a;
        const na = clamp(idx - sp / 2, 0, full - sp);
        return [na, na + sp];
      });
    },
    [chartH, full],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    const { x, y } = localPos(e);
    if (y < HEADER_H) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const mode = x >= mmX0 ? "mm" : "pan";
    dragRef.current = { mode, startY: y, startView: view, moved: mode === "mm" };
    setHover(null);
    setDragging(true);
    if (mode === "mm") centerOnMinimap(y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = localPos(e);
    const d = dragRef.current;
    if (d) {
      if (d.mode === "mm") {
        centerOnMinimap(y);
      } else {
        const dy = y - d.startY;
        if (Math.abs(dy) > 3) d.moved = true;
        if (d.moved) {
          const sp = d.startView[1] - d.startView[0];
          const na = clamp(d.startView[0] - (dy / chartH) * sp, 0, full - sp);
          setView([na, na + sp]);
        }
      }
      return;
    }
    if (y >= HEADER_H && y <= HEADER_H + chartH && x < mmX0) {
      const idx = clamp(Math.round(view[0] + ((y - HEADER_H) / chartH) * (view[1] - view[0])), 0, n - 1);
      setHover({ idx, x, y });
    } else {
      setHover(null);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current;
    dragRef.current = null;
    setDragging(false);
    if (d && d.mode === "pan" && !d.moved) {
      const { y } = localPos(e);
      const idx = clamp(Math.round(view[0] + ((y - HEADER_H) / chartH) * (view[1] - view[0])), 0, n - 1);
      if (Number.isFinite(dep[idx])) onDepthSelect(dep[idx]);
    }
  };

  const resetView = () => setView([0, full]);
  const zoomBy = (factor: number) => setView(([a, b]) => zoomAround(a, b, 0.5, factor, n));

  const toggleTrack = (t: BuiltTrack) =>
    setOverrides((prev) => ({ ...prev, [t.id]: !isOn(t) }));

  // ─── Tooltip ────────────────────────────────────────────────────────────
  const tip = hover
    ? {
        depth: dep[hover.idx],
        zone: zones[hover.idx],
        rows: visibleTracks.flatMap((t) =>
          t.curves.map((c) => ({ label: c.label, color: c.color, v: c.data[hover.idx] })),
        ),
      }
    : null;
  const flip = hover ? hover.x > size.w * 0.55 : false;

  return (
    <div className={styles.chartWrap}>
      <div className={styles.chartToolbar}>
        <div className={styles.logToggles}>
          {tracks.map((t) => {
            const on = isOn(t);
            const tone = { "--tone": t.curves[0].color } as CSSProperties;
            return (
              <span key={t.id} className={styles.logToggleGroup} style={tone}>
                <button
                  type="button"
                  className={`${styles.logToggle} ${styles.logToggleMain} ${on ? styles.logToggleActive : ""}`}
                  onClick={() => toggleTrack(t)}
                  aria-pressed={on}
                >
                  {t.derived ? "Σ " : ""}
                  {t.curves.map((c) => c.label).join(" · ")}
                </button>
                <button
                  type="button"
                  className={`${styles.logToggle} ${styles.logToggleInfo} ${helpId === t.id ? styles.logToggleActive : ""}`}
                  onClick={() => setHelpId((h) => (h === t.id ? null : t.id))}
                  aria-label={`${t.title}: bu nədir?`}
                  aria-pressed={helpId === t.id}
                  title="Bu nədir?"
                >
                  ?
                </button>
              </span>
            );
          })}
        </div>

        {helpId && (() => {
          const h = TRACK_HELP[helpId] ?? OTHER_HELP;
          return (
            <div className={styles.helpCard}>
              <div className={styles.helpTitle}>{h.title}</div>
              <p className={styles.helpBody}>{h.body}</p>
              <p className={styles.helpTip}>💡 {h.tip}</p>
            </div>
          );
        })()}

        <div className={styles.toolbarRow}>
          <div className={styles.legend}>
            {(["oil", "gas", "water", "tight", "shale"] as ZoneType[]).map((z) => (
              <div key={z} className={styles.legendItem}>
                <div className={styles.legendDot} style={{ background: ZONE_FILL[z] }} />
                {zoneLabel(z)}
              </div>
            ))}
            <div className={styles.legendItem}>
              <div className={styles.legendDot} style={{ background: "rgba(251,191,36,0.55)", border: "1px solid #FBBF24" }} />
              Qaz kəsişməsi
            </div>
          </div>
          <div className={styles.zoomBtns}>
            <span className={styles.rangeLabel}>
              {geo.idxToDepth(view[0]).toFixed(1)} – {geo.idxToDepth(view[1]).toFixed(1)} {depth_key}
            </span>
            <button type="button" className={styles.zoomBtn} onClick={() => zoomBy(0.6)} aria-label="Yaxınlaşdır">
              +
            </button>
            <button type="button" className={styles.zoomBtn} onClick={() => zoomBy(1 / 0.6)} aria-label="Uzaqlaşdır">
              −
            </button>
            <button type="button" className={`${styles.zoomBtn} ${styles.zoomBtnWide}`} onClick={resetView}>
              Sıfırla
            </button>
          </div>
        </div>
      </div>

      <div ref={wrapRef} className={styles.canvasWrap}>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="Quyu loq qrafiki: çox-trek görünüş"
          className={`${styles.chartCanvas} ${dragging ? styles.chartCanvasGrab : ""}`}
          style={{ height: size.h }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={() => {
            if (!dragRef.current) setHover(null);
          }}
          onDoubleClick={resetView}
        />
        {tip && hover && (
          <div
            className={styles.chartTooltip}
            style={{
              left: hover.x + (flip ? -16 : 16),
              top: Math.max(8, hover.y - 12),
              transform: flip ? "translateX(-100%)" : undefined,
            }}
          >
            <div className={styles.chartTooltipDepth}>
              {tip.depth.toFixed(1)} {depth_key}
            </div>
            <div className={styles.chartTooltipZone}>
              <span className={styles.legendDot} style={{ background: ZONE_FILL[tip.zone], width: 8, height: 8 }} />
              {zoneLabel(tip.zone)}
            </div>
            {tip.rows.map((r) => (
              <div key={r.label} className={styles.chartTooltipRow}>
                <span style={{ color: r.color }}>{r.label}</span>
                <strong>{r.v == null ? "N/A" : r.v.toFixed(2)}</strong>
              </div>
            ))}
            <div className={styles.chartTooltipHint}>Klik → dərinliyi seç</div>
          </div>
        )}
      </div>

      <p className={styles.chartHint}>
        Scroll — zoom · Sürüşdür — hərəkət · Klik — dərinliyi seç · İki dəfə klik — sıfırla
      </p>
    </div>
  );
}
