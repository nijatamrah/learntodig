"use client";

import type { PetroParams } from "@/lib/petrophysics";
import styles from "./well-log.module.css";

interface Field {
  key: keyof PetroParams;
  label: string;
  hint: string;
  step: number;
  min: number;
  max: number;
}

const GROUPS: { title: string; fields: Field[] }[] = [
  {
    title: "Archie parametrləri",
    fields: [
      { key: "rw", label: "Rw (Ω·m)", hint: "Formasiya suyunun müqaviməti. Kiçildikcə Sw azalır (daha çox pay).", step: 0.01, min: 0.005, max: 5 },
      { key: "a", label: "a", hint: "Tortuozite əmsalı (qumdaşı üçün adətən 1).", step: 0.05, min: 0.3, max: 2 },
      { key: "m", label: "m", hint: "Sementləşmə göstəricisi (qumdaşı ≈ 2).", step: 0.1, min: 1, max: 3 },
      { key: "n", label: "n", hint: "Doyum göstəricisi (adətən 2).", step: 0.1, min: 1, max: 3 },
    ],
  },
  {
    title: "Matriks və maye",
    fields: [
      { key: "rhoMa", label: "ρma (g/cc)", hint: "Matriks sıxlığı: qumdaşı 2.65, əhəngdaşı 2.71, dolomit 2.87.", step: 0.01, min: 2.4, max: 3 },
      { key: "rhoFl", label: "ρfl (g/cc)", hint: "Maye sıxlığı (məsaməlik üçün). Şirin su 1.0, duzlu su ~1.1.", step: 0.01, min: 0.6, max: 1.3 },
    ],
  },
  {
    title: "Kəsim hədləri (cutoff)",
    fields: [
      { key: "vshCut", label: "Vsh <", hint: "Bu həddən çox şistli intervallar kollektor sayılmır.", step: 0.05, min: 0.1, max: 0.8 },
      { key: "phiCut", label: "φe >", hint: "Bu həddən aşağı məsaməlik → sıx (kollektor deyil).", step: 0.01, min: 0.01, max: 0.25 },
      { key: "swCut", label: "Sw <", hint: "Bu həddən aşağı su doyumu → hidrokarbon (pay).", step: 0.05, min: 0.2, max: 0.95 },
    ],
  },
];

interface Props {
  params: PetroParams;
  defaults: PetroParams;
  onChange: (next: PetroParams) => void;
}

export default function PetroParamsPanel({ params, defaults, onChange }: Props) {
  const changed = (Object.keys(defaults) as (keyof PetroParams)[]).some((k) => params[k] !== defaults[k]);

  const set = (f: Field, raw: string) => {
    const v = parseFloat(raw);
    if (!Number.isFinite(v)) return;
    onChange({ ...params, [f.key]: Math.min(f.max, Math.max(f.min, v)) });
  };

  return (
    <div className={styles.panelCard}>
      <div className={styles.panelHead}>
        <div className={styles.panelTitle}>⚙️ Petrofizik parametrlər</div>
        {changed && (
          <button type="button" className={styles.linkBtn} onClick={() => onChange(defaults)}>
            Sıfırla
          </button>
        )}
      </div>
      <p className={styles.panelNote}>Dəyişdikdə zonalar, Vsh/φe/Sw və qrafik dərhal yenilənir.</p>
      {GROUPS.map((g) => (
        <div key={g.title} className={styles.paramGroup}>
          <div className={styles.paramGroupTitle}>{g.title}</div>
          <div className={styles.paramGrid}>
            {g.fields.map((f) => (
              <label key={f.key} className={styles.paramField} title={f.hint}>
                <span>{f.label}</span>
                <input
                  className={styles.paramInput}
                  type="number"
                  inputMode="decimal"
                  step={f.step}
                  min={f.min}
                  max={f.max}
                  value={params[f.key]}
                  onChange={(e) => set(f, e.target.value)}
                />
              </label>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
