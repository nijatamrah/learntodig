"use client";

import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import axios from "axios";
import WellChart from "./WellChart";
import AISummary from "./AISummary";
import WellLogChat from "./WellLogChat";
import { getWellLogApiBase } from "@/lib/well-log-client";
import { buildWellLogExplainPayload } from "@/lib/well-log-explain";
import { parseLasText } from "@/lib/las-parser";
import { applyPetro, paramsFromLog, DEFAULT_PARAMS } from "@/lib/petrophysics";
import type { PetroParams } from "@/lib/petrophysics";
import PetroParamsPanel from "./PetroParamsPanel";
import PetroSummary from "./PetroSummary";
import Crossplots from "./Crossplots";
import type { LogData } from "@/lib/well-log-types";
import styles from "./well-log.module.css";

// ─── Sample LAS faylları ───────────────────────────────────────────────────
const SAMPLE_FILES = [
  {
    id: "absheron-oil",
    name: "Absheron-1",
    field: "Abşeron",
    company: "SOCAR",
    zone: "Neft",
    zoneColor: "#FBBF24",
    zoneBg: "rgba(251,191,36,0.12)",
    depth: "10180–10240 ft",
    desc: "İki neft intervalı (10188–10203 və 10208–10216 ft), altda su (OWC ≈ 10216 ft) və nazik sıx zolaq",
    path: "/las-samples/absheron-oil.las",
    curves: ["GR", "RESD", "NPHI", "RHOB", "DT"],
    highlight: "OWC-dən aşağıda rezistivlik düşür, Sw ≈ 0.3 → 1.0",
  },
  {
    id: "shahdeniz-gas",
    name: "Shah Deniz-3",
    field: "Şah Dəniz",
    company: "BP-SOCAR",
    zone: "Qaz",
    zoneColor: "#F87171",
    zoneBg: "rgba(248,113,113,0.12)",
    depth: "8500–8560 ft",
    desc: "Neytron–sıxlıq krossoveri (qaz effekti): 8507–8521 və 8527–8536 ft, GWC ≈ 8536 ft",
    path: "/las-samples/shahdeniz-gas.las",
    curves: ["GR", "RESD", "NPHI", "RHOB", "DT"],
    highlight: "Sarı krossover sahəsi = qaz; GWC-dən aşağıda əyrilər birləşir",
  },
  {
    id: "guneshli-water",
    name: "Günəşli-7",
    field: "Günəşli",
    company: "SOCAR",
    zone: "Su",
    zoneColor: "#38BDF8",
    zoneBg: "rgba(56,189,248,0.12)",
    depth: "6200–6260 ft",
    desc: "Su ilə dolu qumlar (Sw ≈ 100%), aşağı rezistivlik; 6221–6224 ft-də sıx zolaq",
    path: "/las-samples/guneshli-water.las",
    curves: ["GR", "RESD", "NPHI", "RHOB", "DT"],
    highlight: "Sw ≈ 1.0 → pay yoxdur; sıx zolaqda φe < 0.08",
  },
];

// ─── LAS fayl strukturunu parse et (modal üçün) ───────────────────────────
interface LasField {
  key: string;    // STRT
  unit: string;   // FT
  value: string;  // 10180.0
  desc: string;   // START DEPTH
}

interface LasSection {
  name: string;
  fields: LasField[];
}

function parseLasPreview(text: string) {
  const lines = text.split("\n");
  const sections: LasSection[] = [];
  let current: LasSection | null = null;
  const dataLines: string[] = [];
  const curveNames: string[] = [];
  let inData = false;
  let inCurve = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    if (trimmed.startsWith("~A")) {
      inData = true;
      inCurve = false;
      current = null;
      continue;
    }

    if (inData) {
      dataLines.push(trimmed);
      continue;
    }

    if (trimmed.startsWith("~")) {
      if (current) sections.push(current);
      inCurve = trimmed.toUpperCase().includes("CURVE");
      current = { name: trimmed, fields: [] };
      continue;
    }

    if (current) {
      // Format: " KEY.UNIT   VALUE : DESCRIPTION"
      const colonIdx = trimmed.indexOf(":");
      const dotIdx = trimmed.indexOf(".");
      if (colonIdx === -1) continue;

      const leftPart = trimmed.slice(0, colonIdx).trim();
      const desc = trimmed.slice(colonIdx + 1).trim();

      let key = leftPart;
      let unit = "";
      let value = "";

      if (dotIdx !== -1 && dotIdx < colonIdx) {
        key = leftPart.slice(0, dotIdx).trim();
        const afterDot = leftPart.slice(dotIdx + 1).trim();
        // afterDot = "FT   10180.0" — unit + value boşluqla ayrılır
        const spaceIdx = afterDot.search(/\s/);
        if (spaceIdx !== -1) {
          unit = afterDot.slice(0, spaceIdx).trim();
          value = afterDot.slice(spaceIdx).trim();
        } else {
          unit = afterDot;
        }
      }

      if (inCurve && key) curveNames.push(key);

      current.fields.push({ key, unit, value, desc });
    }
  }
  if (current) sections.push(current);

  return {
    sections,
    curveNames,
    dataLines: dataLines.slice(0, 10),
  };
}

// ─── Modal: LAS faylının içi ──────────────────────────────────────────────
function LasPreviewModal({
  sample,
  onClose,
  onConvert,
}: {
  sample: (typeof SAMPLE_FILES)[0];
  onClose: () => void;
  onConvert: () => void;
}) {
  const [content, setContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useState(() => {
    fetch(sample.path)
      .then((r) => r.text())
      .then((t) => { setContent(t); setLoading(false); })
      .catch(() => { setContent(null); setLoading(false); });
  });

  const preview = content ? parseLasPreview(content) : null;

  return (
    <div
      style={{
        position: "fixed", inset: 0, zIndex: 50,
        background: "rgba(0,0,0,0.75)", backdropFilter: "blur(4px)",
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: "20px",
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: "#0A1121", border: "1px solid rgba(255,255,255,0.09)",
          borderRadius: 16, width: "100%", maxWidth: 720,
          maxHeight: "85vh", display: "flex", flexDirection: "column",
          overflow: "hidden",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal header */}
        <div style={{
          padding: "16px 20px", borderBottom: "1px solid rgba(255,255,255,0.09)",
          display: "flex", alignItems: "center", justifyContent: "space-between",
        }}>
          <div>
            <div style={{ fontSize: "0.95rem", fontWeight: 700, color: "#F59E0B" }}>
              📄 {sample.name} — LAS Fayl Strukturu
            </div>
            <div style={{ fontSize: "0.78rem", color: "#6B82A0", marginTop: 2 }}>
              {sample.path}
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: "transparent", border: "1px solid rgba(255,255,255,0.09)",
              borderRadius: 8, padding: "6px 12px", color: "#8DA2BF",
              cursor: "pointer", fontSize: "0.82rem",
            }}
          >
            ✕ Bağla
          </button>
        </div>

        {/* Modal body */}
        <div style={{ flex: 1, overflow: "auto", padding: "16px 20px" }}>
          {loading && (
            <div style={{ color: "#6B82A0", textAlign: "center", padding: 32 }}>
              Yüklənir...
            </div>
          )}
          {!loading && !preview && (
            <div style={{ color: "#f87171", textAlign: "center", padding: 32 }}>
              Fayl oxunarkən xəta baş verdi
            </div>
          )}
          {preview && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {/* Sections */}
              {preview.sections.map((sec) => (
                <div key={sec.name}>
                  <div style={{
                    fontSize: "0.72rem", fontWeight: 700,
                    color: "#F59E0B", letterSpacing: "0.08em",
                    textTransform: "uppercase", marginBottom: 6,
                  }}>
                    {sec.name}
                  </div>
                  <div style={{
                    background: "#080C18", borderRadius: 8,
                    padding: "10px 14px", fontFamily: "ui-monospace, monospace",
                    fontSize: "0.78rem", color: "#8DA2BF", lineHeight: 1.7,
                  }}>
                    {sec.fields.map((f, i) => (
                      <div key={i} style={{ display: "flex", gap: 12 }}>
                        <span style={{ color: "#F59E0B", minWidth: 160 }}>
                          {f.key}
                          {f.unit ? `.${f.unit}` : ""}
                        </span>
                        <span style={{ color: "#B7C5DD" }}>
                          {f.desc || f.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              {/* Data preview */}
              <div>
                <div style={{
                  fontSize: "0.72rem", fontWeight: 700,
                  color: "#34d399", letterSpacing: "0.08em",
                  textTransform: "uppercase", marginBottom: 6,
                }}>
                  ~A — Məlumat (ilk 8 sətir)
                </div>
                <div style={{
                  background: "#080C18", borderRadius: 8, padding: "10px 14px",
                  fontFamily: "ui-monospace, monospace", fontSize: "0.75rem",
                  color: "#8DA2BF", lineHeight: 1.8, overflowX: "auto",
                }}>
                  <div style={{ color: "#F59E0B", marginBottom: 4 }}>
                    DEPT{"        "}GR{"          "}RESD{"        "}NPHI{"        "}RHOB{"        "}DT
                  </div>
                  {preview.dataLines.map((line, i) => (
                    <div key={i} style={{ color: i % 2 === 0 ? "#B7C5DD" : "#8DA2BF" }}>
                      {line}
                    </div>
                  ))}
                  <div style={{ color: "#F59E0B", marginTop: 4 }}>
                    ... ({sample.depth} aralığında davam edir)
                  </div>
                </div>
              </div>

              {/* Highlight */}
              <div style={{
                background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.2)",
                borderRadius: 10, padding: "12px 16px",
                fontSize: "0.82rem", color: "#F59E0B", lineHeight: 1.6,
              }}>
                💡 <strong>Əsas işarə:</strong> {sample.highlight}
              </div>
            </div>
          )}
        </div>

        {/* Modal footer */}
        <div style={{
          padding: "14px 20px", borderTop: "1px solid rgba(255,255,255,0.09)",
          display: "flex", gap: 10, justifyContent: "flex-end",
        }}>
          <button onClick={onClose} style={{
            background: "transparent", border: "1px solid rgba(255,255,255,0.09)",
            borderRadius: 8, padding: "8px 18px", color: "#8DA2BF",
            cursor: "pointer", fontSize: "0.85rem",
          }}>
            Bağla
          </button>
          <button onClick={onConvert} style={{
            background: "#F59E0B", border: "none", borderRadius: 8,
            padding: "8px 20px", color: "#080C18", cursor: "pointer",
            fontSize: "0.85rem", fontWeight: 600,
          }}>
            ⚡ Loqa Çevir
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Sample Card ──────────────────────────────────────────────────────────
function SampleCard({
  sample,
  onPreview,
  onConvert,
  converting,
}: {
  sample: (typeof SAMPLE_FILES)[0];
  onPreview: () => void;
  onConvert: () => void;
  converting: boolean;
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        background: hovered ? "rgba(255,255,255,0.04)" : "#0D1525",
        border: `1px solid ${hovered ? sample.zoneColor + "60" : "rgba(255,255,255,0.09)"}`,
        borderRadius: 14, padding: "18px 20px",
        transition: "all 0.18s", cursor: "default",
        position: "relative", overflow: "hidden",
      }}
    >
      {/* Top accent */}
      <div style={{
        position: "absolute", top: 0, left: 0, right: 0, height: 2,
        background: `linear-gradient(90deg, ${sample.zoneColor}, transparent)`,
      }} />

      {/* Zone badge */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
        <span style={{
          fontSize: "0.7rem", fontWeight: 700, letterSpacing: "0.08em",
          textTransform: "uppercase", padding: "3px 10px", borderRadius: 6,
          background: sample.zoneBg, color: sample.zoneColor,
          border: `1px solid ${sample.zoneColor}40`,
        }}>
          {sample.zone}
        </span>
        <span style={{ fontSize: "0.72rem", color: "#6B82A0" }}>{sample.depth}</span>
      </div>

      {/* Well name */}
      <div style={{ fontSize: "1rem", fontWeight: 700, color: "#F0F4FF", marginBottom: 2 }}>
        {sample.name}
      </div>
      <div style={{ fontSize: "0.78rem", color: "#6B82A0", marginBottom: 10 }}>
        {sample.field} · {sample.company}
      </div>

      {/* Curves */}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
        {sample.curves.map((c) => (
          <span key={c} style={{
            fontSize: "0.68rem", fontWeight: 600, padding: "2px 8px",
            borderRadius: 4, background: "rgba(245,158,11,0.2)",
            color: "#F59E0B", border: "1px solid rgba(245,158,11,0.3)",
          }}>{c}</span>
        ))}
      </div>

      {/* Description */}
      <div style={{
        fontSize: "0.78rem", color: "#8DA2BF", lineHeight: 1.55, marginBottom: 16,
      }}>
        {sample.desc}
      </div>

      {/* Action buttons */}
      <div style={{ display: "flex", gap: 8 }}>
        <button
          onClick={onPreview}
          style={{
            flex: 1, background: "transparent",
            border: "1px solid rgba(255,255,255,0.09)", borderRadius: 8,
            padding: "8px 12px", color: "#8DA2BF", cursor: "pointer",
            fontSize: "0.8rem", fontWeight: 500,
            transition: "all 0.15s",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = "#F59E0B";
            e.currentTarget.style.color = "#F59E0B";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = "rgba(255,255,255,0.09)";
            e.currentTarget.style.color = "#8DA2BF";
          }}
        >
          🔍 İçinə bax
        </button>
        <button
          onClick={onConvert}
          disabled={converting}
          style={{
            flex: 1, background: converting ? "rgba(255,255,255,0.09)" : "#F59E0B",
            border: "none", borderRadius: 8,
            padding: "8px 12px", color: "#080C18", cursor: converting ? "not-allowed" : "pointer",
            fontSize: "0.8rem", fontWeight: 600,
            transition: "background 0.15s",
            opacity: converting ? 0.7 : 1,
          }}
        >
          {converting ? "Yüklənir..." : "⚡ Loqa çevir"}
        </button>
      </div>
    </div>
  );
}

// ─── Ana Modul ────────────────────────────────────────────────────────────
export default function WellLogModule() {
  const apiBase = getWellLogApiBase();
  const [logData, setLogData] = useState<LogData | null>(null);
  const [params, setParams] = useState<PetroParams>(DEFAULT_PARAMS);
  const lasDefaults = useMemo(() => (logData ? paramsFromLog(logData) : DEFAULT_PARAMS), [logData]);
  const petroView = useMemo(() => (logData ? applyPetro(logData, params) : null), [logData, params]);
  const viewLog: LogData | null = petroView ? petroView.log : null;
  const [loading, setLoading] = useState(false);
  const [convertingId, setConvertingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [selectedDepth, setSelectedDepth] = useState<number | null>(null);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [aiExplainLoading, setAiExplainLoading] = useState(false);
  const [aiExplainError, setAiExplainError] = useState<string | null>(null);
  const [showAiExplain, setShowAiExplain] = useState(false);
  const [previewSample, setPreviewSample] = useState<(typeof SAMPLE_FILES)[0] | null>(null);
  const [summaryStatus, setSummaryStatus] = useState<"idle" | "loading" | "error">("idle");
  const summaryReq = useRef(0);

  // Render (free tier) yatır — səhifə açılan kimi backend-i oyat
  useEffect(() => {
    fetch(`${apiBase}/health`, { cache: "no-store" }).catch(() => {});
  }, [apiBase]);

  // AI xülasəsini arxa planda yüklə (qrafik bundan asılı deyil)
  const loadSummary = useCallback(
    async (data: LogData) => {
      const id = ++summaryReq.current;
      setSummaryStatus("loading");
      const p = buildWellLogExplainPayload(data, null);
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const res = await axios.post<{ summary: string }>(
            `${apiBase}/summary`,
            { wellInfo: p.wellInfo, zonesCount: p.zonesCount, sampleTable: p.sampleTable },
            { timeout: 45000 },
          );
          if (id !== summaryReq.current) return;
          setLogData((prev) => (prev ? { ...prev, ai_summary: res.data.summary } : prev));
          setSummaryStatus("idle");
          return;
        } catch {
          if (id !== summaryReq.current) return;
          if (attempt < 2) await new Promise((r) => setTimeout(r, 4000));
        }
      }
      if (id === summaryReq.current) setSummaryStatus("error");
    },
    [apiBase],
  );

  const doUpload = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      setLoading(true);
      setError("");
      setLogData(null);
      setSelectedDepth(null);
      setExplanation(null);
      setAiExplainError(null);
      setShowAiExplain(false);
      summaryReq.current++;
      setSummaryStatus("idle");
      let data: LogData | null = null;

      // 1) Brauzerdə parse et — dərhal, serverdən asılı deyil
      try {
        data = parseLasText(await file.text());
      } catch {
        data = null;
      }

      // 2) Fallback: serverdə parse (məs. WRAP=YES fayllar)
      if (!data) {
        try {
          const form = new FormData();
          form.append("file", file);
          const res = await axios.post<LogData>(`${apiBase}/upload`, form, { timeout: 60000 });
          data = res.data;
        } catch (err) {
          if (axios.isAxiosError(err)) {
            const detail = err.response?.data?.detail;
            setError(typeof detail === "string" ? detail : "Fayl yüklənərkən xəta baş verdi");
          } else {
            setError("Fayl yüklənərkən xəta baş verdi");
          }
        }
      }

      setLoading(false);
      setConvertingId(null);
      if (data) {
        const p0 = paramsFromLog(data);
        setParams(p0);
        setLogData(data);
        void loadSummary(applyPetro(data, p0).log);
      }
    },
    [apiBase, loadSummary],
  );

  // Sample faylı fetch edib upload et
  const handleSampleConvert = useCallback(
    async (sample: (typeof SAMPLE_FILES)[0]) => {
      setConvertingId(sample.id);
      setPreviewSample(null);
      try {
        const res = await fetch(sample.path);
        const blob = await res.blob();
        const file = new File([blob], `${sample.id}.las`, { type: "text/plain" });
        await doUpload(file);
      } catch {
        setError("Nümunə fayl yüklənərkən xəta baş verdi");
        setConvertingId(null);
      }
    },
    [doUpload],
  );

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    void doUpload(e.target.files?.[0]);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    void doUpload(e.dataTransfer.files[0]);
  };

  const handleExplain = async () => {
    if (!viewLog) return;
    setShowAiExplain(true);
    setAiExplainLoading(true);
    setAiExplainError(null);
    try {
      const res = await fetch("/api/well-log/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildWellLogExplainPayload(viewLog, selectedDepth)),
      });
      const data = (await res.json()) as { explanation?: string; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Xəta baş verdi");
      setExplanation(data.explanation ?? "");
    } catch (err) {
      setExplanation(null);
      setAiExplainError(err instanceof Error ? err.message : "İzah alınarkən xəta baş verdi");
    } finally {
      setAiExplainLoading(false);
    }
  };

  return (
    <div className={styles.wellLog}>
      <div className={styles.hero}>
        <Link href="/modules" className={styles.backLink}>← Modullar</Link>
        <p className={styles.eyebrow}>{"// TECHLOG · INTERACTIVE PETROPHYSICS"}</p>
        <h1 className={styles.title}>📋 Loq analizi laboratoriyası</h1>
        <p className={styles.subtitle}>
          LAS faylını yüklə, quyu loqlarını çox-trek görünüşdə araşdır (zoom, hərəkət, kəsişmə) və AI-dan intervallar haqqında sual ver.
        </p>
      </div>

      <main className={styles.main}>
        {!logData || !viewLog ? (
          <div className={styles.workspace} style={{ maxWidth: 900 }}>

            {/* Sample fayllar */}
            <div style={{ marginBottom: 32 }}>
              <div style={{
                display: "flex", alignItems: "center", gap: 12, marginBottom: 16,
              }}>
                <span style={{
                  fontSize: "0.72rem", fontWeight: 700, letterSpacing: "0.1em",
                  textTransform: "uppercase", color: "#6B82A0",
                }}>
                  Nümunə LAS Faylları
                </span>
                <div style={{ flex: 1, height: 1, background: "rgba(255,255,255,0.09)" }} />
              </div>

              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                gap: 12,
              }}>
                {SAMPLE_FILES.map((sample) => (
                  <SampleCard
                    key={sample.id}
                    sample={sample}
                    onPreview={() => setPreviewSample(sample)}
                    onConvert={() => void handleSampleConvert(sample)}
                    converting={convertingId === sample.id}
                  />
                ))}
              </div>
            </div>

            {/* Öz faylını yüklə */}
            <div style={{ marginBottom: 16 }}>
              <div style={{
                display: "flex", alignItems: "center", gap: 12, marginBottom: 16,
              }}>
                <span style={{
                  fontSize: "0.72rem", fontWeight: 700, letterSpacing: "0.1em",
                  textTransform: "uppercase", color: "#6B82A0",
                }}>
                  Öz Faylını Yüklə
                </span>
                <div style={{ flex: 1, height: 1, background: "rgba(255,255,255,0.09)" }} />
              </div>

              <div
                className={styles.uploadZone}
                onDrop={handleDrop}
                onDragOver={(e) => e.preventDefault()}
                style={{ padding: "32px 48px" }}
              >
                <div className={styles.uploadIcon}>📂</div>
                <p style={{ color: "#8DA2BF", fontSize: "0.9rem" }}>
                  LAS faylını buraya sürüşdür və ya seç
                </p>
                <label className={styles.btn}>
                  Fayl seç
                  <input type="file" accept=".las" onChange={handleFileInput} hidden />
                </label>
                {loading && (
                  <p className={styles.status}>Analiz edilir, zəhmət olmasa gözləyin...</p>
                )}
                {error && <p className={styles.error}>{error}</p>}
              </div>
            </div>
          </div>
        ) : (
          // ─── Workspace: loq yükləndikdən sonra ───────────────────────────
          <div className={styles.workspace}>
            <div className={styles.topBar}>
              <div className={styles.wellInfo}>
                <strong>{logData.well_info?.well || "Quyu"}</strong>
                {logData.well_info?.field && <span> · {logData.well_info.field}</span>}
                {logData.well_info?.company && <span> · {logData.well_info.company}</span>}
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  className={`${styles.btn} ${styles.btnSmall}`}
                  onClick={() => setLogData(null)}
                  style={{ background: "transparent", border: "1px solid rgba(255,255,255,0.09)", color: "#8DA2BF" }}
                >
                  ← Geri
                </button>
                <label className={`${styles.btn} ${styles.btnSmall}`}>
                  Yeni fayl
                  <input type="file" accept=".las" onChange={handleFileInput} hidden />
                </label>
              </div>
            </div>

            <div className={styles.contentGrid}>
              <div className={styles.chartPanel}>
                <WellChart
                  key={`${viewLog.well_info?.well ?? ""}|${viewLog.zones.length}|${viewLog.curve_names.join(",")}`}
                  logData={viewLog}
                  onDepthSelect={setSelectedDepth}
                  selectedDepth={selectedDepth}
                  petro={{ rhoMa: params.rhoMa, rhoFl: params.rhoFl }}
                />
              </div>
              <div className={styles.sidePanel}>
                <AISummary
                  summary={logData.ai_summary}
                  status={summaryStatus}
                  onRetry={() => void loadSummary(viewLog)}
                />
                <button
                  type="button"
                  className={styles.btn}
                  onClick={() => void handleExplain()}
                  disabled={aiExplainLoading}
                >
                  {aiExplainLoading ? "Yüklənir…" : "AI ilə izah et"}
                </button>
                <PetroParamsPanel params={params} defaults={lasDefaults} onChange={setParams} />
              </div>
            </div>

            <PetroSummary log={viewLog} unit="ft" />
            <Crossplots log={viewLog} params={params} selectedDepth={selectedDepth} />

            {showAiExplain && (
              <section className={styles.aiExplainSection}>
                <div className={styles.aiExplainTitle}>AI izahı</div>
                {aiExplainLoading && (
                  <div className={styles.aiExplainLoading}>
                    <span className={styles.aiExplainSpinner} aria-hidden />
                    AI izah hazırlanır…
                  </div>
                )}
                {!aiExplainLoading && aiExplainError && (
                  <p className={styles.aiExplainError}>{aiExplainError}</p>
                )}
                {!aiExplainLoading && !aiExplainError && explanation && (
                  <p className={styles.aiExplainText}>{explanation}</p>
                )}
              </section>
            )}

            <WellLogChat logData={viewLog} selectedDepth={selectedDepth} />
          </div>
        )}
      </main>

      {/* Modal */}
      {previewSample && (
        <LasPreviewModal
          sample={previewSample}
          onClose={() => setPreviewSample(null)}
          onConvert={() => void handleSampleConvert(previewSample)}
        />
      )}
    </div>
  );
}