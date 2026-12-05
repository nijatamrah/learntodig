"use client";

import { useMemo } from "react";
import type { LogData, ZoneType } from "@/lib/well-log-types";
import { zoneLabel } from "@/lib/well-log-explain";
import {
  buildIntervals,
  buildIntervalsCsv,
  buildLogCsv,
  buildStats,
  downloadText,
} from "@/lib/well-log-report";
import styles from "./well-log.module.css";

const ZONE_COLOR: Record<ZoneType, string> = {
  oil: "#FBBF24",
  gas: "#F87171",
  water: "#38BDF8",
  shale: "#6B82A0",
  tight: "#2DD4BF",
  unknown: "#475569",
};

const f = (v: number | null, d: number) => (v == null ? "—" : v.toFixed(d));

export default function PetroSummary({ log, unit }: { log: LogData; unit: string }) {
  const stats = useMemo(() => buildStats(log), [log]);
  const { intervals } = useMemo(() => buildIntervals(log), [log]);
  const hasPetro = !!log.curves.PHIE;
  const slug = (log.well_info?.well || "well").toLowerCase().replace(/[^a-z0-9]+/g, "-");

  const rows = intervals.filter((r) => r.zone !== "shale");
  const cards = [
    { label: "Ümumi qalınlıq", value: `${stats.gross.toFixed(1)} ${unit}` },
    { label: "Xalis kollektor", value: `${stats.netReservoir.toFixed(1)} ${unit}`, sub: `N/G ${(stats.netToGross * 100).toFixed(0)}%` },
    { label: "Xalis pay (neft+qaz)", value: `${stats.netPay.toFixed(1)} ${unit}`, accent: true },
    { label: "Orta φe (pay)", value: hasPetro ? f(stats.avgPhiPay, 3) : "—" },
    { label: "Orta Sw (pay)", value: hasPetro ? f(stats.avgSwPay, 2) : "—" },
    { label: "φ·(1−Sw)·h", value: hasPetro ? `${stats.hcpv.toFixed(2)} ${unit}` : "—", sub: "HC məsamə qalınlığı" },
  ];

  return (
    <section className={styles.reportSection}>
      <div className={styles.panelHead}>
        <div className={styles.panelTitle}>📊 Interval hesabatı</div>
        <div className={styles.reportBtns}>
          <button
            type="button"
            className={styles.zoomBtn}
            onClick={() => downloadText(`${slug}-intervals.csv`, buildIntervalsCsv(log))}
          >
            ⬇ İntervallar (CSV)
          </button>
          <button
            type="button"
            className={styles.zoomBtn}
            onClick={() => downloadText(`${slug}-logs.csv`, buildLogCsv(log))}
          >
            ⬇ Bütün data (CSV)
          </button>
        </div>
      </div>

      <div className={styles.statGrid}>
        {cards.map((c) => (
          <div key={c.label} className={`${styles.stat} ${c.accent ? styles.statAccent : ""}`}>
            <div className={styles.statLabel}>{c.label}</div>
            <div className={styles.statValue}>{c.value}</div>
            {c.sub && <div className={styles.statSub}>{c.sub}</div>}
          </div>
        ))}
      </div>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Zona</th>
              <th>Üst</th>
              <th>Alt</th>
              <th>Qalınlıq</th>
              <th>Vsh</th>
              <th>φe</th>
              <th>Sw</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className={styles.tableEmpty}>
                  Kollektor intervalı tapılmadı
                </td>
              </tr>
            )}
            {rows.map((r, i) => (
              <tr key={`${r.top}-${i}`}>
                <td>
                  <span className={styles.zoneChip} style={{ background: `${ZONE_COLOR[r.zone]}22`, color: ZONE_COLOR[r.zone] }}>
                    {zoneLabel(r.zone)}
                  </span>
                </td>
                <td>{r.top.toFixed(1)}</td>
                <td>{r.base.toFixed(1)}</td>
                <td>{r.thickness.toFixed(1)}</td>
                <td>{f(r.vsh, 2)}</td>
                <td>{f(r.phie, 2)}</td>
                <td>{f(r.sw, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
