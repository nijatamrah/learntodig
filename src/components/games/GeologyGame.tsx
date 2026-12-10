"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpen, Check, Coins, Compass, RotateCcw, Star, Target, Trophy, X } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import {
  DATA, FACTORS, GAME, SEIS, drillWell, estimate, makeScenario, noData, pos, recoverable, scoreGame, seismicSection, stoiip, trueEv,
  type Bought, type DataKey, type DrillResult, type Prospect, type Scenario,
} from "@/lib/games/geology/engine";

const ORANGE = "#FF6B2B";
const GREEN = "#34D399";
const RED = "#F87171";
const AMBER = "#FBBF24";
const HORIZON_Y = 0.53;

interface LbRow { full_name: string; score: number; stars: number }
type Screen = "intro" | "play" | "result";

const fmt = (n: number, d = 0) => n.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d });
const sign = (n: number) => `${n >= 0 ? "+" : "−"}${fmt(Math.abs(n))}`;

export default function GeologyGame() {
  const supabase = useMemo(() => createClient(), []);
  const [screen, setScreen] = useState<Screen>("intro");
  const [sc, setSc] = useState<Scenario | null>(null);
  const [bought, setBought] = useState<Bought>(noData());
  const [selId, setSelId] = useState<string>("A");
  const [confirm, setConfirm] = useState(false);
  const [res, setRes] = useState<{ result: DrillResult; prospect: Prospect } | null>(null);
  const [lb, setLb] = useState<LbRow[]>([]);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error" | "login">("idle");

  const loadLb = useCallback(async () => {
    const { data } = await supabase.from("game_runs").select("full_name, score, stars").eq("game", "geology").order("score", { ascending: false }).limit(10);
    setLb((data as LbRow[] | null) ?? []);
  }, [supabase]);
  useEffect(() => { loadLb(); }, [loadLb]);

  const spent = useMemo(() => (Object.keys(bought) as DataKey[]).reduce((a, k) => a + (bought[k] ? DATA[k].cost : 0), 0), [bought]);
  const remaining = GAME.budget - spent;

  const start = () => {
    const seed = Math.floor(Math.random() * 90000) + 1;
    setSc(makeScenario(seed));
    setBought(noData());
    setSelId("A");
    setConfirm(false);
    setRes(null);
    setSaveState("idle");
    setScreen("play");
  };

  const buy = (k: DataKey) => {
    if (bought[k] || remaining < DATA[k].cost) return;
    setBought((b) => ({ ...b, [k]: true }));
  };

  const drill = () => {
    if (!sc) return;
    const p = sc.prospects.find((x) => x.id === selId)!;
    setRes({ result: drillWell(sc, p), prospect: p });
    setConfirm(false);
    setScreen("result");
  };

  const score = useMemo(() => (sc && res ? scoreGame(sc, res.prospect, spent, res.result) : null), [sc, res, spent]);

  async function save() {
    if (!score) return;
    setSaveState("saving");
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSaveState("login"); return; }
    const { error } = await supabase.rpc("submit_game_score", {
      p_game: "geology", p_score: score.score, p_stars: score.stars,
      p_stats: { spent, chosen: res?.prospect.id, success: res?.result.success, data: Object.keys(bought).filter((k) => bought[k as DataKey]) },
    });
    if (error) { setSaveState("error"); return; }
    setSaveState("saved");
    loadLb();
  }

  if (screen === "intro") return <Intro lb={lb} onStart={start} />;
  if (!sc) return null;
  if (screen === "result" && res && score) return <ResultView sc={sc} bought={bought} res={res} score={score} lb={lb} saveState={saveState} onSave={save} onRetry={start} />;

  const sel = sc.prospects.find((p) => p.id === selId)!;
  const est = estimate(sc, sel, bought);

  return (
    <div className="ld-page relative min-h-[calc(100dvh-4rem)] pb-16">
      <div className="mx-auto max-w-[1180px] px-4 pt-5">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Link href="/game" className="flex items-center gap-1.5 text-[13px] text-white/45 transition hover:text-white"><ArrowLeft size={15} /> Oyunlar</Link>
          <h1 className="ld-heading text-[1.15rem] font-bold">Kəşfiyyatçı</h1>
          <div className="ml-auto flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2 text-[13px]">
            <Coins size={15} className="text-[#FBBF24]" />
            <span className="font-bold tabular-nums">{remaining}</span><span className="text-white/40">/ {GAME.budget} M$</span>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <div className="space-y-4">
            <div className="ld-glass overflow-hidden rounded-3xl p-3 sm:p-4">
              <Seismic sc={sc} bought={bought} selId={selId} onSelect={setSelId} />
              <p className="mt-2 px-1 text-[11.5px] text-white/35">
                Sintetik seysmik kəsim (qırmızı və mavi: müsbət və mənfi amplitud). Hər prospektə toxun. {bought.avo ? "AVO parlaq nöqtələri göstərir." : "AVO alanda parlaq amplitud anomaliyaları görünəcək."} {bought.seismic3d ? "3D tələ konturlarını göstərir." : ""}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {sc.prospects.map((p) => {
                const e = estimate(sc, p, bought);
                const active = p.id === selId;
                return (
                  <button key={p.id} onClick={() => setSelId(p.id)} aria-pressed={active} className={`ld-card ld-card-hover rounded-2xl p-4 text-left ${active ? "!border-[#FF6B2B] bg-white/[0.05]" : ""}`}>
                    <div className="flex items-center justify-between">
                      <span className="ld-heading text-[1.1rem] font-bold">{p.id}</span>
                      <span className="text-[11px] text-white/40">{p.trapLabel}</span>
                    </div>
                    <p className="mt-2 text-[12px] text-white/50">POS: <b className="text-white/85">{pct(e.posMin)}–{pct(e.posMax)}</b></p>
                    <p className="text-[12px] text-white/50">Ehtiyat: <b className="text-white/85">{fmt(e.recMin)}–{fmt(e.recMax)} MMbbl</b></p>
                    <p className="mt-1 text-[12px] text-white/50">EV: <b style={{ color: e.evMax < 0 ? RED : e.evMin > 0 ? GREEN : AMBER }}>{sign(e.evMin)} … {sign(e.evMax)} M$</b></p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-4">
            <div className="ld-card rounded-2xl p-4">
              <p className="mb-3 text-[13px] font-bold text-white/70">Məlumat al (qeyri-müəyyənliyi azaldır)</p>
              <div className="grid grid-cols-2 gap-2.5">
                {(Object.keys(DATA) as DataKey[]).map((k) => {
                  const d = DATA[k];
                  const has = bought[k];
                  const cant = !has && remaining < d.cost;
                  return (
                    <button key={k} onClick={() => buy(k)} disabled={has || cant} className={`rounded-xl border p-3 text-left transition ${has ? "border-[#34D399]/40 bg-[#34D399]/[0.07]" : "border-white/[0.1] bg-white/[0.02] hover:bg-white/[0.06]"} disabled:cursor-not-allowed ${cant ? "opacity-40" : ""}`}>
                      <div className="flex items-center justify-between"><span className="text-[13px] font-semibold">{d.name}</span>{has ? <Check size={14} className="text-[#34D399]" /> : <span className="text-[12px] font-bold text-[#FBBF24]">{d.cost} M$</span>}</div>
                      <p className="mt-1 text-[11.5px] leading-snug text-white/45">{d.text}</p>
                      <p className="mt-1.5 text-[10.5px] text-white/30">{d.informs.join(" · ")}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="ld-card rounded-2xl p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-[13px] font-bold text-white/70">Prospekt {sel.id}: {sel.trapLabel}</p>
                <span className="text-[12px] text-white/40">Quyu: {sel.drillCost} M$</span>
              </div>
              <div className="space-y-2.5">
                {FACTORS.map((f) => (
                  <FactorRow key={f.key} label={f.label} hint={f.hint} v={est.p[f.key].v} u={est.p[f.key].u} />
                ))}
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <Mini label="Sahə" v={`${fmt(est.area.v, 1)} km²`} u={`±${Math.round(est.area.u * 100)}%`} />
                <Mini label="Qalınlıq" v={`${fmt(est.h.v)} m`} u={`±${Math.round(est.h.u * 100)}%`} />
                <Mini label="RF" v={`${Math.round(est.rf.v * 100)}%`} u={`±${Math.round(est.rf.u * 50)}%`} />
              </div>
              <p className="mt-3 rounded-xl bg-white/[0.04] px-3.5 py-2.5 text-[11.5px] leading-relaxed text-white/45">
                STOIIP = 6.29 × A × h × φ × (1−Sw) ÷ Bo. Qazanc (EV) = POS × ehtiyat × {GAME.valuePerMMbbl} M$/MMbbl − quyu xərci.
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2 text-center">
                <Mini label="Müvəffəqiyyət ehtimalı" v={pct(est.posMid)} u={`${pct(est.posMin)}–${pct(est.posMax)}`} />
                <Mini label="Gözlənilən qazanc (EV)" v={`${sign(est.evMid)} M$`} u={`${sign(est.evMin)} … ${sign(est.evMax)}`} color={est.evMid >= 0 ? GREEN : RED} />
              </div>
              <button onClick={() => setConfirm(true)} disabled={remaining < sel.drillCost} className="ld-btn ld-btn-primary mt-4 flex w-full items-center justify-center gap-2 py-3 text-[14px] disabled:opacity-40"><Target size={16} /> Prospekt {sel.id} üçün quyu qaz</button>
              {remaining < sel.drillCost && <p className="mt-2 text-center text-[11.5px] text-[#F87171]">Büdcə bu quyu üçün kifayət etmir.</p>}
            </div>
          </div>
        </div>
      </div>

      {confirm && (
        <div className="ld-pop fixed inset-0 z-[90] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm" onClick={() => setConfirm(false)}>
          <div className="relative w-full max-w-[460px] rounded-3xl border border-white/[0.12] bg-[#0D1220] p-6" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <button onClick={() => setConfirm(false)} className="absolute right-4 top-4 rounded-full p-2 text-white/40 hover:bg-white/10 hover:text-white" aria-label="Bağla"><X size={17} /></button>
            <p className="ld-eyebrow mb-2">Son qərar</p>
            <h2 className="text-[1.2rem] font-bold">Prospekt {sel.id} üçün quyu qazılsın?</h2>
            <p className="mt-2 text-[13.5px] leading-relaxed text-white/55">Bu qərar geri qaytarılmır. Gözlənilən qazanc: <b className="text-white/85">{sign(est.evMin)} … {sign(est.evMax)} M$</b>, müvəffəqiyyət ehtimalı <b className="text-white/85">{pct(est.posMin)}–{pct(est.posMax)}</b>. Quyu {sel.drillCost} M$ başa gəlir.</p>
            {(est.evMax - est.evMin) > 150 && <p className="mt-2 text-[12.5px] text-[#FBBF24]">Qeyri-müəyyənlik hələ böyükdür. Əlavə məlumat almaq istəmirsən?</p>}
            <div className="mt-5 flex gap-2.5">
              <button onClick={() => setConfirm(false)} className="ld-btn ld-btn-ghost flex-1 py-3 text-[14px] !font-semibold">Geri</button>
              <button onClick={drill} className="ld-btn ld-btn-primary flex-1 py-3 text-[14px]">Quyunu qaz</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

/* ───────── seysmik kəsim ───────── */

function Seismic({ sc, bought, selId, onSelect, revealAll }: { sc: Scenario; bought: Bought; selId: string; onSelect?: (id: string) => void; revealAll?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const showHc = bought.avo || !!revealAll;
  const show3d = bought.seismic3d || !!revealAll;
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const data = seismicSection(sc, showHc, show3d);
    const img = ctx.createImageData(SEIS.w, SEIS.h);
    for (let i = 0; i < data.length; i++) {
      const v = data[i];
      const a = Math.pow(Math.abs(v), 0.8);
      const col = v >= 0 ? [255, 120, 50] : [40, 120, 230];
      img.data[i * 4] = 10 + (col[0] - 10) * a;
      img.data[i * 4 + 1] = 14 + (col[1] - 14) * a;
      img.data[i * 4 + 2] = 28 + (col[2] - 28) * a;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, [sc, showHc, show3d]);

  return (
    <div className="relative overflow-hidden rounded-2xl" style={{ aspectRatio: `${SEIS.w} / ${SEIS.h}` }}>
      <canvas ref={ref} width={SEIS.w} height={SEIS.h} className="h-full w-full" aria-label="Seysmik kəsim" />
      {/* TWT şkalası */}
      {[0.2, 0.4, 0.6, 0.8].map((t) => (
        <span key={t} className="pointer-events-none absolute left-1.5 text-[9px] text-white/40" style={{ top: `${t * 100}%` }}>{Math.round(t * 2000)} ms</span>
      ))}
      {sc.prospects.map((p) => {
        const active = p.id === selId;
        const rx = (0.02 + 0.016 * Math.sqrt(p.truth.area)) * 100;
        return (
          <div key={p.id}>
            {show3d && (
              <div className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-[50%] border border-dashed" style={{ left: `${p.x * 100}%`, top: `${HORIZON_Y * 100}%`, width: `${rx * 2}%`, height: "9%", borderColor: active ? ORANGE : "rgba(255,255,255,0.55)" }} />
            )}
            <button
              onClick={() => onSelect?.(p.id)}
              disabled={!onSelect}
              aria-label={`Prospekt ${p.id}`}
              className={`absolute -translate-x-1/2 rounded-full border px-2.5 py-0.5 text-[12px] font-bold transition ${active ? "border-[#FF6B2B] bg-[#FF6B2B] text-white" : "border-white/40 bg-black/50 text-white/85 hover:bg-black/70"}`}
              style={{ left: `${p.x * 100}%`, top: "3%" }}
            >{p.id}</button>
            <span className="pointer-events-none absolute w-px border-l border-dashed" style={{ left: `${p.x * 100}%`, top: "11%", height: `${(HORIZON_Y - 0.11) * 100}%`, borderColor: active ? ORANGE : "rgba(255,255,255,0.3)" }} />
            <span className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-[18px]" style={{ left: `${p.x * 100}%`, top: `${HORIZON_Y * 100}%`, color: active ? ORANGE : "rgba(255,255,255,0.7)" }}>⌖</span>
          </div>
        );
      })}
    </div>
  );
}

/* ───────── kiçik komponentlər ───────── */

function FactorRow({ label, hint, v, u }: { label: string; hint: string; v: number; u: number }) {
  const lo = Math.max(0, v - u);
  const hi = Math.min(1, v + u);
  const c = v > 0.7 ? GREEN : v > 0.4 ? AMBER : RED;
  return (
    <div title={hint}>
      <div className="mb-1 flex items-center justify-between text-[12px]">
        <span className="text-white/65">{label}</span>
        <span className="font-semibold tabular-nums" style={{ color: c }}>{pct(v)} <span className="font-normal text-white/30">±{Math.round(u * 100)}</span></span>
      </div>
      <div className="relative h-2 rounded-full bg-white/[0.07]">
        <div className="absolute h-full rounded-full opacity-30" style={{ left: `${lo * 100}%`, width: `${(hi - lo) * 100}%`, background: c }} />
        <div className="absolute top-[-2px] h-3 w-[3px] rounded" style={{ left: `calc(${v * 100}% - 1px)`, background: c }} />
      </div>
    </div>
  );
}
function Mini({ label, v, u, color }: { label: string; v: string; u?: string; color?: string }) {
  return (
    <div className="rounded-xl bg-white/[0.04] px-2.5 py-2.5">
      <p className="text-[10px] uppercase tracking-wider text-white/35">{label}</p>
      <p className="mt-1 text-[14px] font-bold" style={color ? { color } : undefined}>{v}</p>
      {u && <p className="text-[10.5px] text-white/35">{u}</p>}
    </div>
  );
}
function Stars({ n }: { n: number }) {
  return <span className="flex gap-0.5">{[1, 2, 3].map((i) => <Star key={i} size={12} className={i <= n ? "text-[#FBBF24]" : "text-white/15"} fill={i <= n ? "currentColor" : "none"} />)}</span>;
}

/* ───────── giriş ───────── */

function Intro({ lb, onStart }: { lb: LbRow[]; onStart: () => void }) {
  return (
    <div className="ld-page relative min-h-[calc(100dvh-4rem)] overflow-hidden pb-20">
      <div className="ld-aurora pointer-events-none absolute inset-x-0 top-0 h-[460px] opacity-70" />
      <div className="relative mx-auto max-w-[980px] px-5 pt-10">
        <Link href="/game" className="mb-6 inline-flex items-center gap-1.5 text-[13px] text-white/45 transition hover:text-white"><ArrowLeft size={15} /> Oyunlar</Link>
        <p className="ld-eyebrow mb-3" style={{ ["--ld-accent" as string]: GREEN }}>Geologiya oyunu</p>
        <h1 className="text-[clamp(2rem,4.6vw,3rem)] font-bold leading-[1.08]">Kəşfiyyatçı</h1>
        <p className="mt-4 max-w-[640px] text-[15.5px] leading-relaxed text-white/55">
          Üç prospekt, bir quyu və {GAME.budget} M$ büdcə. Seysmik kəsimi araşdır, məlumat al, riski hesabla və yalnız bir prospektdə quyu qaz. Ən böyük prospekt həmişə ən yaxşısı deyil.
        </p>
        <div className="mt-8 grid gap-4 md:grid-cols-[1.2fr_1fr]">
          <div className="ld-card rounded-3xl p-6">
            <p className="mb-3 text-[13px] font-bold text-white/70">Neft sistemi: 5 şərt eyni anda ödənməlidir</p>
            <ul className="space-y-2.5 text-[13.5px] text-white/55">
              {FACTORS.map((f) => <li key={f.key} className="flex gap-2.5"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#34D399]" /><span><b className="text-white/80">{f.label}:</b> {f.hint}</span></li>)}
            </ul>
            <p className="mt-4 rounded-xl bg-white/[0.04] px-4 py-3 text-[12.5px] leading-relaxed text-white/50">
              POS = Source × Kollektor × Tələ × Örtük × Miqrasiya. Bir halqa zəifdirsə, ümumi şans da zəifdir.
            </p>
            <Link href="/learn/geology/petroleum-system" className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#00D4FF] hover:underline"><BookOpen size={13} /> Petroleum system dərsi</Link>
          </div>
          <div className="space-y-4">
            <div className="ld-card rounded-3xl p-6">
              <p className="mb-3 text-[13px] font-bold text-white/70">Necə oynanır</p>
              <ol className="space-y-2 text-[13px] text-white/55">
                <li><b className="text-white/80">1.</b> Prospektlərin qeyri-müəyyənliyinə bax.</li>
                <li><b className="text-white/80">2.</b> Məlumat al: hər biri müəyyən faktorun dəqiqliyini artırır, amma pul aparır.</li>
                <li><b className="text-white/80">3.</b> EV və riskə görə prospekt seç.</li>
                <li><b className="text-white/80">4.</b> Quyunu qaz və nəticəni gör.</li>
              </ol>
            </div>
            <div className="ld-card rounded-3xl p-6">
              <p className="mb-3 flex items-center gap-2 text-[13px] font-bold text-white/70"><Trophy size={14} className="text-[#FBBF24]" /> Liderlər</p>
              {lb.length === 0 ? <p className="text-[12.5px] text-white/35">Hələ nəticə yoxdur.</p> : (
                <ol className="space-y-1.5 text-[13px]">{lb.slice(0, 5).map((r, i) => <li key={i} className="flex items-center gap-2"><span className="w-5 text-white/35">{i + 1}</span><span className="flex-1 truncate">{r.full_name}</span><Stars n={r.stars} /><span className="w-10 text-right font-bold text-[#FF6B2B]">{r.score}</span></li>)}</ol>
              )}
            </div>
          </div>
        </div>
        <button onClick={onStart} className="ld-btn ld-btn-primary mt-8 px-8 py-4 text-[15px]"><Compass size={17} /> Kəşfiyyata başla <ArrowRight size={17} /></button>
      </div>
    </div>
  );
}

/* ───────── nəticə ───────── */

function ResultView({ sc, bought, res, score, lb, saveState, onSave, onRetry }: {
  sc: Scenario; bought: Bought; res: { result: DrillResult; prospect: Prospect }; score: ReturnType<typeof scoreGame>; lb: LbRow[];
  saveState: "idle" | "saving" | "saved" | "error" | "login"; onSave: () => void; onRetry: () => void;
}) {
  const { result, prospect } = res;
  const failedLabel = FACTORS.find((f) => f.key === result.failed)?.label;
  const best = sc.prospects.find((p) => p.id === score.bestId)!;
  return (
    <div className="ld-page relative min-h-[calc(100dvh-4rem)] overflow-hidden pb-20">
      <div className="ld-aurora pointer-events-none absolute inset-x-0 top-0 h-[420px] opacity-60" />
      <div className="relative mx-auto max-w-[1000px] px-5 pt-10">
        <p className="ld-eyebrow mb-3" style={{ ["--ld-accent" as string]: result.success ? GREEN : RED }}>{result.success ? "Kəşf!" : "Quru quyu"}</p>
        <h1 className="text-[clamp(1.8rem,4vw,2.6rem)] font-bold leading-tight">{result.success ? `Prospekt ${prospect.id}-də neft tapıldı` : `Prospekt ${prospect.id} quru çıxdı`}</h1>
        <p className="mt-3 max-w-[660px] text-[15px] leading-relaxed text-white/55">
          {result.success
            ? `Quyu ~${fmt(result.found)} MMbbl çıxarıla bilən ehtiyat tapdı. Xalis nəticə: ${sign(result.net)} M$.`
            : `Uğursuzluğun səbəbi: ${failedLabel}. Əvvəldən ehtimalı ${pct(prospect.truth.p[result.failed!])} idi. Quyu xərci ${prospect.drillCost} M$ itirildi.`}
          {" "}Qərar keyfiyyəti nəticədən ayrı qiymətləndirilir: şans bəzən əksinə işləyir.
        </p>

        <div className="mt-7 grid gap-4 md:grid-cols-2">
          <div className="ld-glass rounded-3xl p-6">
            <div className="flex items-end justify-between">
              <div><p className="text-[12px] uppercase tracking-wider text-white/35">Xal</p><p className="ld-heading text-[3rem] font-bold leading-none text-[#FF6B2B]">{score.score}</p></div>
              <div className="flex gap-1">{[1, 2, 3].map((i) => <Star key={i} size={26} className={i <= score.stars ? "text-[#FBBF24]" : "text-white/15"} fill={i <= score.stars ? "currentColor" : "none"} />)}</div>
            </div>
            <div className="mt-5 space-y-3">
              {score.parts.map((p) => (
                <div key={p.label}>
                  <div className="mb-1 flex justify-between text-[12px] text-white/50"><span>{p.label}</span><span className="tabular-nums">{p.value}/{p.max}</span></div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.07]"><div className="h-full rounded-full bg-[#00D4FF]" style={{ width: `${(p.value / p.max) * 100}%` }} /></div>
                </div>
              ))}
            </div>
            <p className="mt-5 text-[12.5px] leading-relaxed text-white/45">
              {best.id === prospect.id ? "Ən yüksək həqiqi EV-yə malik prospekti seçdin." : `Ən yüksək həqiqi EV Prospekt ${best.id}-də idi (${sign(trueEv(best))} M$).`}
            </p>
          </div>

          <div className="ld-card rounded-3xl p-6">
            <p className="mb-3 text-[13px] font-bold text-white/70">Həqiqi dəyərlər (hamısı açıldı)</p>
            <div className="ld-scroll overflow-x-auto">
              <table className="w-full min-w-[320px] text-left text-[12.5px]">
                <thead><tr className="text-white/35"><th className="py-1.5 font-medium" />{sc.prospects.map((p) => <th key={p.id} className="font-medium" style={{ color: p.id === prospect.id ? ORANGE : undefined }}>{p.id}{p.id === score.bestId ? " ★" : ""}</th>)}</tr></thead>
                <tbody className="[&_td]:py-1.5 [&_tr]:border-t [&_tr]:border-white/[0.06]">
                  {FACTORS.map((f) => <tr key={f.key}><td className="text-white/55">{f.label}</td>{sc.prospects.map((p) => <td key={p.id} style={{ color: p.truth.p[f.key] < 0.4 ? RED : undefined }}>{pct(p.truth.p[f.key])}</td>)}</tr>)}
                  <tr><td className="text-white/55">POS</td>{sc.prospects.map((p) => <td key={p.id} className="font-semibold">{pct(pos(p.truth.p))}</td>)}</tr>
                  <tr><td className="text-white/55">Ehtiyat, MMbbl</td>{sc.prospects.map((p) => <td key={p.id}>{fmt(recoverable(p.truth))}</td>)}</tr>
                  <tr><td className="text-white/55">STOIIP, MMbbl</td>{sc.prospects.map((p) => <td key={p.id}>{fmt(stoiip(p.truth.area, p.truth.h, p.truth.phi, p.truth.sw, p.truth.bo))}</td>)}</tr>
                  <tr><td className="text-white/55">Həqiqi EV, M$</td>{sc.prospects.map((p) => <td key={p.id} className="font-semibold" style={{ color: trueEv(p) >= 0 ? GREEN : RED }}>{sign(trueEv(p))}</td>)}</tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="ld-glass mt-4 overflow-hidden rounded-3xl p-3 sm:p-4">
          <Seismic sc={sc} bought={bought} selId={prospect.id} revealAll />
          <p className="mt-2 px-1 text-[11.5px] text-white/35">Hər prospekt üçün AVO anomaliyası və tələ konturları açıldı. Parlaq anomaliya yüksək dolma ehtimalını göstərir, amma örtük zəifdirsə, neft yenə də itir.</p>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button onClick={onRetry} className="ld-btn ld-btn-primary px-6 py-3 text-[14px]"><RotateCcw size={15} /> Yeni kəşfiyyat</button>
          {saveState !== "saved" && <button onClick={onSave} disabled={saveState === "saving"} className="ld-btn ld-btn-ghost px-6 py-3 text-[14px] !font-semibold disabled:opacity-60"><Trophy size={15} /> {saveState === "saving" ? "Göndərilir..." : "Liderbordda saxla"}</button>}
          {saveState === "saved" && <span className="flex items-center gap-1.5 text-[13px] text-[#34D399]"><Check size={15} /> Nəticə saxlanıldı</span>}
          {saveState === "login" && <span className="text-[13px] text-[#FBBF24]">Nəticəni saxlamaq üçün <Link href="/login" className="underline">daxil ol</Link>.</span>}
          {saveState === "error" && <span className="text-[13px] text-[#F87171]">Göndərilmədi. Bir az sonra yenidən cəhd et.</span>}
          <Link href="/learn/geology/risk-analysis" className="ml-auto flex items-center gap-1.5 text-[13px] text-[#00D4FF] hover:underline"><BookOpen size={13} /> Risk analizi dərsi</Link>
        </div>

        {lb.length > 0 && (
          <div className="ld-card mt-8 rounded-3xl p-6">
            <p className="mb-3 flex items-center gap-2 text-[13px] font-bold text-white/70"><Trophy size={14} className="text-[#FBBF24]" /> Liderlər</p>
            <ol className="space-y-2 text-[13.5px]">{lb.map((r, i) => <li key={i} className="flex items-center gap-3"><span className="w-5 text-white/35">{i + 1}</span><span className="flex-1 truncate">{r.full_name}</span><Stars n={r.stars} /><span className="w-12 text-right font-bold text-[#FF6B2B]">{r.score}</span></li>)}</ol>
          </div>
        )}
      </div>
    </div>
  );
}
