import type { LogData, WellInfo, ZoneType } from "./well-log-types";

/**
 * Brauzerdə LAS 1.2/2.0 parser (WRAP=NO).
 * Uğursuz olarsa (məs. WRAP=YES) xəta atır — çağıran tərəf serverə fallback edir.
 */

const DEPTH_NAMES = ["DEPT", "DEPTH", "MD"];
const GR_NAMES = ["GR", "GR_EDIT"];
const RES_NAMES = ["RESD", "RT", "ILD", "RD", "RESISTIVITY"];

// "MNEM .UNIT   VALUE : DESCRIPTION"
const LINE_RE = /^\s*([^.\s]+)\s*\.([^\s]*)\s+(.*?)\s*:\s*(.*)$/;

// Qeyd: hazırkı server məntiqi ilə eynidir. Mərhələ 3-də elmi cəhətdən düzəldiləcək.
export function classifyZone(gr: number | null, res: number | null): ZoneType {
  if (gr == null || res == null) return "unknown";
  if (gr > 80) return "shale";
  if (res > 200) return "oil";
  if (res > 50) return "gas";
  return "water";
}

export function parseLasText(text: string): LogData {
  const lines = text.split(/\r?\n/);

  let section = "";
  const wellVals: Record<string, string> = {};
  const lasParams: Record<string, number> = {};
  const curveNames: string[] = [];
  const dataRows: number[][] = [];
  let nullValue = -999.25;
  let wrapped = false;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;

    if (line.startsWith("~")) {
      section = line[1]?.toUpperCase() ?? "";
      continue;
    }

    if (section === "V" || section === "W") {
      const m = LINE_RE.exec(line);
      if (!m) continue;
      const mnem = m[1].toUpperCase();
      const value = m[3].trim();
      if (section === "V" && mnem === "WRAP" && value.toUpperCase().startsWith("Y")) {
        wrapped = true;
      }
      if (section === "W") {
        wellVals[mnem] = value;
        if (mnem === "NULL") {
          const n = parseFloat(value);
          if (Number.isFinite(n)) nullValue = n;
        }
      }
    } else if (section === "P") {
      const m = LINE_RE.exec(line);
      if (m) {
        const v = parseFloat(m[3]);
        if (Number.isFinite(v)) lasParams[m[1].toUpperCase()] = v;
      }
    } else if (section === "C") {
      const m = LINE_RE.exec(line);
      if (m) curveNames.push(m[1].trim());
    } else if (section === "A") {
      const parts = line.split(/[\s,]+/);
      dataRows.push(parts.map((p) => parseFloat(p)));
    }
  }

  if (wrapped) throw new Error("WRAP=YES dəstəklənmir (client)");
  if (curveNames.length === 0) throw new Error("~Curve bölməsi tapılmadı");
  if (dataRows.length === 0) throw new Error("~A data bölməsi tapılmadı");

  const depthKey = curveNames.find((c) => DEPTH_NAMES.includes(c.toUpperCase()));
  if (!depthKey) throw new Error("LAS faylında dərinlik (DEPT) sütunu tapılmadı");

  const curves: Record<string, (number | null)[]> = {};
  curveNames.forEach((name, ci) => {
    curves[name] = dataRows.map((row) => {
      const v = row[ci];
      if (v === undefined || !Number.isFinite(v)) return null;
      if (Math.abs(v - nullValue) < 1e-6) return null;
      return v;
    });
  });

  const grKey = curveNames.find((c) => GR_NAMES.includes(c.toUpperCase()));
  const resKey = curveNames.find((c) => RES_NAMES.includes(c.toUpperCase()));
  const n = dataRows.length;
  const zones: ZoneType[] = new Array(n);
  for (let i = 0; i < n; i++) {
    zones[i] = classifyZone(
      grKey ? curves[grKey][i] : null,
      resKey ? curves[resKey][i] : null,
    );
  }

  const well_info: WellInfo = {
    well: wellVals["WELL"] || "Unknown",
    field: wellVals["FLD"] || "",
    company: wellVals["COMP"] || "",
  };

  return {
    well_info,
    depth_key: depthKey,
    curves,
    zones,
    curve_names: curveNames.filter((c) => c !== depthKey),
    las_params: Object.keys(lasParams).length ? lasParams : undefined,
  };
}
