"use client";

import { useMemo } from "react";
import type { ReactNode } from "react";
import type { LogData, ZoneType } from "@/lib/well-log-types";
import { findCurve } from "@/lib/petrophysics";
import type { PetroParams } from "@/lib/petrophysics";
import { zoneLabel } from "@/lib/well-log-explain";
import styles from "./well-log.module.css";

const ZONE_COLOR: Record<ZoneType, string> = {
  oil: "#FBBF24",
  gas: "#F87171",
  water: "#38BDF8",
  shale: "#6B82A0",
  tight: "#2DD4BF",
  unknown: "#475569",
};

const W = 360;
const H = 300;
const M = { l: 48, r: 14, t: 14, b: 40 };
const PW = W - M.l - M.r;
const PH = H - M.t - M.b;
const MUTED = "#6B82A0";
const GRID = "rgba(255,255,255,0.07)";
const AMBER = "#F59E0B";

interface Pt {
  x: number;
  y: number;
  z: ZoneType;
  i: number;
}

function Frame({ xLabel, yLabel, children }: { xLabel: string; yLabel: string; children: ReactNode }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={styles.xplotSvg} role="img" aria-label={`${yLabel} / ${xLabel} crossplot`}>
      <rect x={M.l} y={M.t} width={PW} height={PH} fill="#0A1121" stroke="rgba(255,255,255,0.09)" />
      {children}
      <text x={M.l + PW / 2} y={H - 6} textAnchor="middle" fontSize="10" fill={MUTED} fontFamily="ui-monospace, monospace">
        {xLabel}
      </text>
      <text
        x={12}
        y={M.t + PH / 2}
        textAnchor="middle"
        fontSize="10"
        fill={MUTED}
        fontFamily="ui-monospace, monospace"
        transform={`rotate(-90 12 ${M.t + PH / 2})`}
      >
        {yLabel}
      </text>
    </svg>
  );
}

function Dots({ pts, sel }: { pts: Pt[]; sel: number | null }) {
  return (
    <>
      {pts.map((p) => (
        <circle key={p.i} cx={p.x} cy={p.y} r={2.6} fill={ZONE_COLOR[p.z]} fillOpacity={0.75} />
      ))}
      {pts
        .filter((p) => p.i === sel)
        .map((p) => (
          <circle key={`s${p.i}`} cx={p.x} cy={p.y} r={6} fill="none" stroke={AMBER} strokeWidth={2} />
        ))}
    </>
  );
}

interface Props {
  log: LogData;
  params: PetroParams;
  selectedDepth: number | null;
}

export default function Crossplots({ log, params, selectedDepth }: Props) {
  const data = useMemo(() => {
    const nKey = findCurve(log, ["NPHI", "NPHI_LS", "TNPH", "CNL", "PHIN", "NPOR"]);
    const rKey = findCurve(log, ["RHOB", "RHOZ", "DEN", "RHO", "ZDEN"]);
    const tKey = findCurve(log, ["RESD", "RT", "ILD", "RD", "LLD", "AT90", "RESISTIVITY"]);
    const phie = log.curves.PHIE;
    const dep = log.curves[log.depth_key] ?? [];
    const n = log.zones.length;
    const stride = Math.max(1, Math.ceil(n / 1200));

    let sel: number | null = null;
    if (selectedDepth != null) {
      let best = Infinity;
      for (let i = 0; i < n; i++) {
        const d = dep[i];
        if (d != null && Math.abs(d - selectedDepth) < best) {
          best = Math.abs(d - selectedDepth);
          sel = i;
        }
      }
    }

    const nd: Pt[] = [];
    if (nKey && rKey) {
      const nv = log.curves[nKey];
      const pct = nv.reduce<number>((m, v) => (v != null && v > m ? v : m), 0) > 1.5;
      for (let i = 0; i < n; i += stride) {
        const a = nv[i];
        const b = log.curves[rKey][i];
        if (a == null || b == null) continue;
        const nx = pct ? a / 100 : a;
        nd.push({ x: M.l + (nx / 0.45) * PW, y: M.t + ((b - 1.9) / 1.0) * PH, z: log.zones[i], i });
      }
    }

    const pk: Pt[] = [];
    if (tKey && phie) {
      const tv = log.curves[tKey];
      const lx = (v: number) => (Math.log10(v) - Math.log10(0.3)) / (Math.log10(300) - Math.log10(0.3));
      const ly = (v: number) => (Math.log10(v) - Math.log10(0.02)) / (Math.log10(0.5) - Math.log10(0.02));
      for (let i = 0; i < n; i += stride) {
        const r = tv[i];
        const p = phie[i];
        if (r == null || p == null || r <= 0 || p < 0.02 || log.zones[i] === "shale") continue;
        pk.push({
          x: M.l + Math.min(1, Math.max(0, lx(r))) * PW,
          y: M.t + (1 - Math.min(1, Math.max(0, ly(p)))) * PH,
          z: log.zones[i],
          i,
        });
      }
    }
    return { nd, pk, sel, hasND: !!(nKey && rKey), hasPK: !!(tKey && phie) };
  }, [log, selectedDepth]);

  const lxp = (v: number) => M.l + ((Math.log10(v) - Math.log10(0.3)) / (Math.log10(300) - Math.log10(0.3))) * PW;
  const lyp = (v: number) => M.t + (1 - (Math.log10(v) - Math.log10(0.02)) / (Math.log10(0.5) - Math.log10(0.02))) * PH;

  // Pickett Sw xətləri
  const swLines = useMemo(() => {
    const levels = [
      { s: 1, label: "Sw 100%" },
      { s: params.swCut, label: `Sw ${Math.round(params.swCut * 100)}%` },
      { s: 0.3, label: "Sw 30%" },
    ];
    return levels.map((L) => {
      const pts: [number, number][] = [];
      for (let k = 0; k <= 60; k++) {
        const phi = Math.pow(10, Math.log10(0.02) + (k / 60) * (Math.log10(0.5) - Math.log10(0.02)));
        const rt = (params.a * params.rw) / (Math.pow(phi, params.m) * Math.pow(L.s, params.n));
        if (rt >= 0.3 && rt <= 300) pts.push([lxp(rt), lyp(phi)]);
      }
      return { ...L, pts };
    });
  }, [params.a, params.rw, params.m, params.n, params.swCut]);

  const zonesPresent = useMemo(() => Array.from(new Set(log.zones)).filter((z) => z !== "unknown"), [log.zones]);

  if (!data.hasND && !data.hasPK) return null;

  const sand = [0, 0.4].map((phi) => ({
    x: M.l + (phi / 0.45) * PW,
    y: M.t + ((params.rhoMa - (params.rhoMa - params.rhoFl) * phi - 1.9) / 1.0) * PH,
  }));

  return (
    <section className={styles.reportSection}>
      <div className={styles.panelHead}>
        <div className={styles.panelTitle}>🔬 Crossplot-lar</div>
        <div className={styles.legend}>
          {zonesPresent.map((z) => (
            <div key={z} className={styles.legendItem}>
              <div className={styles.legendDot} style={{ background: ZONE_COLOR[z] }} />
              {zoneLabel(z)}
            </div>
          ))}
        </div>
      </div>

      <div className={styles.xplotGrid}>
        {data.hasND && (
          <figure className={styles.xplotFig}>
            <figcaption className={styles.xplotTitle}>Neytron – Sıxlıq</figcaption>
            <Frame xLabel="NPHI (v/v)" yLabel="RHOB (g/cc)">
              {[0, 0.1, 0.2, 0.3, 0.4].map((v) => (
                <g key={v}>
                  <line x1={M.l + (v / 0.45) * PW} x2={M.l + (v / 0.45) * PW} y1={M.t} y2={M.t + PH} stroke={GRID} />
                  <text x={M.l + (v / 0.45) * PW} y={M.t + PH + 13} textAnchor="middle" fontSize="9" fill={MUTED} fontFamily="ui-monospace, monospace">
                    {v.toFixed(1)}
                  </text>
                </g>
              ))}
              {[2.0, 2.2, 2.4, 2.6, 2.8].map((v) => (
                <g key={v}>
                  <line x1={M.l} x2={M.l + PW} y1={M.t + ((v - 1.9) / 1.0) * PH} y2={M.t + ((v - 1.9) / 1.0) * PH} stroke={GRID} />
                  <text x={M.l - 6} y={M.t + ((v - 1.9) / 1.0) * PH + 3} textAnchor="end" fontSize="9" fill={MUTED} fontFamily="ui-monospace, monospace">
                    {v.toFixed(1)}
                  </text>
                </g>
              ))}
              <line x1={sand[0].x} y1={sand[0].y} x2={sand[1].x} y2={sand[1].y} stroke="#F0F4FF" strokeOpacity={0.55} strokeDasharray="5 4" />
              <text x={sand[1].x - 4} y={sand[1].y - 6} textAnchor="end" fontSize="9" fill="#B7C5DD" fontFamily="ui-monospace, monospace">
                qumdaşı xətti
              </text>
              <text x={M.l + 8} y={M.t + 14} fontSize="9" fill="#F87171" fontFamily="ui-monospace, monospace">
                ↖ qaz effekti
              </text>
              <Dots pts={data.nd} sel={data.sel} />
            </Frame>
            <p className={styles.xplotNote}>
              Maye ilə dolu qum qumdaşı xətti üstündə yerləşir. Şist sağ-aşağıda toplanır, qaz nöqtələri isə xəttin yuxarı-solunda görünür.
            </p>
          </figure>
        )}

        {data.hasPK && (
          <figure className={styles.xplotFig}>
            <figcaption className={styles.xplotTitle}>Pickett (Rt – φe)</figcaption>
            <Frame xLabel="Rt (Ω·m, log)" yLabel="φe (log)">
              <defs>
                <clipPath id="pk-clip">
                  <rect x={M.l} y={M.t} width={PW} height={PH} />
                </clipPath>
              </defs>
              {[1, 10, 100].map((v) => (
                <g key={v}>
                  <line x1={lxp(v)} x2={lxp(v)} y1={M.t} y2={M.t + PH} stroke={GRID} />
                  <text x={lxp(v)} y={M.t + PH + 13} textAnchor="middle" fontSize="9" fill={MUTED} fontFamily="ui-monospace, monospace">
                    {v}
                  </text>
                </g>
              ))}
              {[0.02, 0.05, 0.1, 0.2, 0.5].map((v) => (
                <g key={v}>
                  <line x1={M.l} x2={M.l + PW} y1={lyp(v)} y2={lyp(v)} stroke={GRID} />
                  <text x={M.l - 6} y={lyp(v) + 3} textAnchor="end" fontSize="9" fill={MUTED} fontFamily="ui-monospace, monospace">
                    {v}
                  </text>
                </g>
              ))}
              <g clipPath="url(#pk-clip)">
                {swLines.map((L, idx) =>
                  L.pts.length > 1 ? (
                    <g key={L.label}>
                      <polyline
                        points={L.pts.map((p) => p.join(",")).join(" ")}
                        fill="none"
                        stroke={idx === 0 ? "#38BDF8" : idx === 1 ? "#F59E0B" : "#34D399"}
                        strokeOpacity={0.8}
                        strokeDasharray={idx === 1 ? "4 3" : undefined}
                      />
                      <text
                        x={L.pts[Math.floor(L.pts.length * 0.3)][0] + 6}
                        y={L.pts[Math.floor(L.pts.length * 0.3)][1] - 5}
                        textAnchor="start"
                        fontSize="9"
                        fill={idx === 0 ? "#38BDF8" : idx === 1 ? "#F59E0B" : "#34D399"}
                        fontFamily="ui-monospace, monospace"
                      >
                        {L.label}
                      </text>
                    </g>
                  ) : null,
                )}
              </g>
              <Dots pts={data.pk} sel={data.sel} />
            </Frame>
            <p className={styles.xplotNote}>
              Eyni Sw xətti üzərindəki nöqtələrin su doyumu bərabərdir. 100% xəttinə yaxın nöqtələr su, xəttdən sağa (yüksək Rt) uzaqlaşanlar hidrokarbondur. Xətlər Rw, m və n-ə görə dəyişir.
            </p>
          </figure>
        )}
      </div>
    </section>
  );
}
