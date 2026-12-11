"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, BookOpen, Check, ChevronsRight, Droplets, MousePointer2, Pause, Play, RotateCcw, Star, Trash2, Trophy } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { CFG, NX, NY, N, SCENARIOS, Sim, applyScenario, referenceNpv, scoreSim, type Well } from "@/lib/games/reservoir/engine";
import ScenarioPicker, { CompareLine } from "@/components/games/ScenarioPicker";
import { track } from "@/lib/analytics";
import { loadProgress, recordAttempt, type Attempt, type GameProgress } from "@/lib/games/progress";

const ORANGE = "#FF6B2B";
const CYAN = "#00D4FF";
const GREEN = "#34D399";
const RED = "#F87171";

type Screen = "intro" | "play" | "result";
type Tool = "I" | "P" | "select";
type Layer = "sw" | "k" | "so";
interface LbRow { full_name: string; score: number; stars: number }

const f0 = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 0 });
const f1 = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1, minimumFractionDigits: 1 });

export default function ReservoirGame() {
  const supabase = useMemo(() => createClient(), []);
  const simRef = useRef<Sim | null>(null);
  const [screen, setScreen] = useState<Screen>("intro");
  const [, setTick] = useState(0);
  const bump = useCallback(() => setTick((t) => t + 1), []);
  const [tool, setTool] = useState<Tool>("I");
  const [layer, setLayer] = useState<Layer>("sw");
  const [sel, setSel] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [toast, setToast] = useState<string | null>(null);
  const [refNpv, setRefNpv] = useState(0);
  const [lb, setLb] = useState<LbRow[]>([]);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error" | "login">("idle");
  const [scenId, setScenId] = useState("channel");
  const [progress, setProgress] = useState<GameProgress>({});
  const [prev, setPrev] = useState<Attempt | undefined>(undefined);
  const [tipOpen, setTipOpen] = useState(false);
  useEffect(() => { setProgress(loadProgress("reservoir")); }, []);

  const loadLb = useCallback(async (sc: string = scenId) => {
    let q = supabase.from("game_runs").select("full_name, score, stars").eq("game", "reservoir");
    q = q.eq("scenario", sc);
    const { data } = await q.order("score", { ascending: false }).limit(10);
    setLb((data as LbRow[] | null) ?? []);
  }, [supabase, scenId]);
  useEffect(() => { loadLb(scenId); }, [loadLb, scenId]);

  const flash = useCallback((t: string) => {
    setToast(t);
    setTimeout(() => setToast((c) => (c === t ? null : c)), 2600);
  }, []);

  const start = (id: string = scenId, seed?: number) => {
    applyScenario(id);
    setScenId(id);
    track("game_start", "reservoir", id);
    simRef.current = new Sim(seed ?? Math.floor(Math.random() * 90000) + 1);
    setTool("I"); setLayer("sw"); setSel(null); setRunning(false); setSpeed(1); setSaveState("idle"); setTipOpen(false);
    setScreen("play");
  };

  const sim = simRef.current;

  /* simulyasiya dövrü */
  useEffect(() => {
    if (screen !== "play" || !running) return;
    const id = setInterval(() => {
      const s = simRef.current;
      if (!s) return;
      s.step(1 / 12);
      bump();
      if (s.done) setRunning(false);
    }, 220 / speed);
    return () => clearInterval(id);
  }, [screen, running, speed, bump]);

  /* bitəndə nəticə */
  useEffect(() => {
    if (screen === "play" && sim?.done) {
      const t = setTimeout(() => {
        applyScenario(scenId);
        const rn = referenceNpv(sim.seed);
        setRefNpv(rn);
        const r = scoreSim(sim, rn);
        setPrev(recordAttempt("reservoir", scenId, r.score, r.stars));
        track("game_finish", "reservoir", scenId, { score: r.score, stars: r.stars });
        setProgress(loadProgress("reservoir"));
        setScreen("result");
      }, 900);
      return () => clearTimeout(t);
    }
  }, [screen, sim, sim?.done, scenId]);

  const placeAt = (x: number, y: number) => {
    const s = simRef.current;
    if (!s) return;
    if (tool === "select") {
      let best: Well | null = null, bd = 1.8;
      for (const w of s.wells) { const d = Math.hypot(w.x - x, w.y - y); if (d < bd) { bd = d; best = w; } }
      setSel(best ? best.id : null);
      return;
    }
    const chk = s.canPlace(tool, x, y);
    if (!chk.ok) { flash(chk.why ?? "Yerləşdirmək olmur."); return; }
    const w = s.addWell(tool, x, y);
    if (w) setSel(w.id);
    bump();
  };

  const finishNow = () => {
    const s = simRef.current;
    if (!s) return;
    setRunning(false);
    while (!s.done) s.step(1 / 12);
    bump();
  };

  async function save(score: number, stars: number) {
    const s = simRef.current;
    if (!s) return;
    setSaveState("saving");
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSaveState("login"); return; }
    const { error } = await supabase.rpc("submit_game_score", {
      p_game: "reservoir", p_score: score, p_stars: stars,
      p_stats: { scenario: scenId, npv: Math.round(s.npv), rf: Math.round(s.recovery * 1000) / 10, wells: s.wells.length, yearsBelowPb: Math.round(s.yearsBelowPb * 10) / 10 },
    });
    if (error) { setSaveState("error"); return; }
    setSaveState("saved");
    loadLb();
  }

  if (screen === "intro") return <Intro lb={lb} progress={progress} scenId={scenId} onPick={(id) => start(id)} onLb={loadLb} />;
  if (!sim) return null;
  if (screen === "result") return <ResultView sim={sim} refNpv={refNpv} lb={lb} saveState={saveState} onSave={save} scenId={scenId} prev={prev} onSame={() => start(scenId, sim.seed)} onNew={() => start(scenId)} onMenu={() => setScreen("intro")} onNext={(id) => start(id)} />;;

  const selWell = sim.wells.find((w) => w.id === sel) ?? null;
  const last = sim.history[sim.history.length - 1];
  const started = sim.t > 0;
  const prodCount = sim.wells.filter((w) => w.type === "P").length;
  const injCount = sim.wells.filter((w) => w.type === "I").length;
  const canRun = prodCount > 0;
  const pLow = sim.p < CFG.pb;

  return (
    <div className="ld-page relative min-h-[calc(100dvh-4rem)] pb-16">
      <div className="mx-auto max-w-[1180px] px-4 pt-5">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Link href="/game" className="flex items-center gap-1.5 text-[13px] text-white/45 transition hover:text-white"><ArrowLeft size={15} /> Oyunlar</Link>
          <h1 className="ld-heading text-[1.15rem] font-bold">Rezervuar Mühəndisi</h1>
          <span className="rounded-full px-2.5 py-1 text-[11.5px] font-semibold" style={{ background: `${CYAN}1c`, color: CYAN }}>{SCENARIOS.find((x) => x.id === scenId)?.title}</span>
          <span className="rounded-full border border-white/10 px-2.5 py-1 text-[11.5px] text-white/50">İl {f1(sim.t)} / {CFG.years}</span>
          <div className="ml-auto flex items-center gap-2">
            <button onClick={() => (canRun ? setRunning((r) => !r) : flash("Ən azı 1 hasilat quyusu lazımdır."))} disabled={sim.done} className={`ld-btn flex items-center gap-2 px-5 py-2.5 text-[13.5px] disabled:opacity-40 ${running ? "ld-btn-ghost !font-semibold" : "ld-btn-primary"}`}>
              {running ? <><Pause size={15} /> Dayan</> : <><Play size={15} /> {started ? "Davam et" : "Başlat"}</>}
            </button>
            <div className="flex overflow-hidden rounded-xl border border-white/10" role="group" aria-label="Sürət">
              {[1, 2, 4].map((x) => <button key={x} onClick={() => setSpeed(x)} aria-pressed={speed === x} className={`px-3 py-2.5 text-[12.5px] font-bold transition ${speed === x ? "bg-white/15 text-white" : "text-white/40 hover:text-white"}`}>{x}x</button>)}
            </div>
            {started && <button onClick={finishNow} className="ld-btn ld-btn-ghost flex items-center gap-1.5 px-3.5 py-2.5 text-[13px] !font-semibold" title="Sonadək sürətləndir"><ChevronsRight size={15} /> Sona qədər</button>}
          </div>
        </div>

        {pLow && started && <div className="mb-3 flex items-center gap-2 rounded-xl border border-[#FBBF24]/50 bg-[#FBBF24]/10 px-3.5 py-2 text-[12.5px] font-medium text-[#FBBF24]"><AlertTriangle size={14} /> Təzyiq ({f0(sim.p)} bar) doyma təzyiqinin ({CFG.pb} bar) altındadır: qaz ayrılır, hasilat düşür. Vurmanı artır.</div>}

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <ToolBtn active={tool === "I"} onClick={() => setTool("I")} color={CYAN}><Droplets size={14} /> İnjektor · {CFG.injectorCost} M$</ToolBtn>
              <ToolBtn active={tool === "P"} onClick={() => setTool("P")} color={ORANGE}>▲ Hasilat · {CFG.producerCost} M$</ToolBtn>
              <ToolBtn active={tool === "select"} onClick={() => setTool("select")} color="#A78BFA"><MousePointer2 size={14} /> Seç</ToolBtn>
              <span className="ml-auto flex gap-1.5">
                {(["sw", "so", "k"] as Layer[]).map((l) => (
                  <button key={l} onClick={() => setLayer(l)} aria-pressed={layer === l} className={`rounded-full border px-3 py-1.5 text-[12px] font-semibold transition ${layer === l ? "border-white/40 bg-white/12 text-white" : "border-white/10 text-white/45 hover:text-white"}`}>{l === "sw" ? "Doyma" : l === "so" ? "Qalıq neft" : "Keçiricilik"}</button>
                ))}
              </span>
            </div>

            <div className="ld-glass overflow-hidden rounded-3xl p-3 sm:p-4">
              <ReservoirMap sim={sim} layer={layer} tool={tool} sel={sel} onCell={placeAt} onSelect={(id) => { setTool("select"); setSel(id); }} />
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-[11px] text-white/40">
                <LayerLegend layer={layer} />
                <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-0 border-l-2 border-dashed border-white/60" /> Qırılma (yalnız boşluqdan keçid)</span>
                <span>Budcə: <b className="text-white/70">{f0(sim.budgetLeft)}</b> / {CFG.budget} M$ · Quyu: {sim.wells.length}/{CFG.maxWells}</span>
              </div>
            </div>
            <div className="ld-card rounded-2xl p-3.5">
              <button onClick={() => setTipOpen((o) => !o)} aria-expanded={tipOpen} className="flex w-full items-center justify-between text-[12.5px] font-semibold text-white/65"><span>Məsləhətçi</span><span className="text-white/35">{tipOpen ? "Gizlət" : "Göstər"}</span></button>
              {tipOpen && <p className="mt-2 text-[12.5px] leading-relaxed text-white/55">{advice(sim, scenId)}</p>}
            </div>
            {!started && <p className="rounded-2xl bg-white/[0.04] px-4 py-3 text-[12.5px] leading-relaxed text-white/50">Xəritəyə toxunaraq quyu yerləşdir. <b className="text-white/70">Qaydalar:</b> quyular arasında ən azı {CFG.minSpacing} xana, yüksək keçiricilikli kanaldan (sarı zolaq) və qırılmadan ehtiyatla istifadə et. Simulyasiya başlayandan sonra da yeni quyu qazmaq (infill) və vurma sürətini dəyişmək olar.</p>}
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2.5">
              <Stat label="Yığılmış neft" value={`${f1(sim.cumOilMMbbl)}`} sub="MMbbl" color={ORANGE} />
              <Stat label="Çıxarma (RF)" value={`${f1(sim.recovery * 100)}%`} sub={`OOIP ${f0(sim.ooipMMbbl)} MMbbl`} color={GREEN} />
              <Stat label="Su payı" value={`${f0((last?.waterCut ?? 0) * 100)}%`} sub="istehsalda" color={CYAN} />
              <Stat label="Təzyiq" value={`${f0(sim.p)}`} sub={`bar · pb ${CFG.pb}`} color={pLow ? RED : GREEN} />
              <Stat label="Hasilat" value={`${f1(last?.oilRate ?? 0)}`} sub="MMbbl/il" color={ORANGE} />
              <Stat label="NPV" value={`${sim.npv >= 0 ? "+" : "−"}${f0(Math.abs(sim.npv))}`} sub="M$ (10% diskont)" color={sim.npv >= 0 ? GREEN : RED} />
            </div>

            <Chart history={sim.history} />

            <div className="ld-card rounded-2xl p-4">
              <div className="mb-2 flex items-center justify-between text-[13px] font-bold text-white/70">
                <span>Quyular ({injCount} inj · {prodCount} hasilat)</span>
              </div>
              {sim.wells.length === 0 ? <p className="py-3 text-center text-[12.5px] text-white/35">Hələ quyu yoxdur.</p> : (
                <ul className="ld-scroll max-h-[230px] space-y-1.5 overflow-y-auto pr-1">
                  {sim.wells.map((w) => (
                    <li key={w.id}>
                      <button onClick={() => { setTool("select"); setSel(w.id); }} className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left text-[12.5px] transition ${sel === w.id ? "border-white/40 bg-white/[0.07]" : "border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.05]"}`}>
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold" style={{ background: w.type === "I" ? `${CYAN}22` : `${ORANGE}22`, color: w.type === "I" ? CYAN : ORANGE }}>{w.type === "I" ? "I" : "P"}{w.id}</span>
                        <span className="flex-1 text-white/55">({w.x},{w.y}){w.type === "P" && !w.open ? " · bağlı" : ""}</span>
                        {w.type === "P" ? <span className="tabular-nums text-white/70">{f1(w.cumOil * CFG.mmbblPerUnit)} MMbbl · su {f0(w.fw * 100)}%</span> : <span className="tabular-nums text-white/70">{f1(w.q * CFG.mmbblPerUnit)} MMbbl/il</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {selWell && (
                <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
                  <p className="mb-2 text-[12.5px] font-semibold">{selWell.type === "I" ? "İnjektor" : "Hasilat quyusu"} {selWell.type === "I" ? "I" : "P"}{selWell.id}</p>
                  {selWell.type === "I" ? (
                    <label className="block text-[12px] text-white/55">
                      <span className="mb-1.5 flex justify-between"><span>Vurma sürəti</span><b style={{ color: CYAN }}>{f1(selWell.rate * CFG.mmbblPerUnit)} MMbbl/il</b></span>
                      <input type="range" min={0} max={4} step={0.1} value={selWell.rate} onChange={(e) => { selWell.rate = Number(e.target.value); bump(); }} className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/10" style={{ accentColor: CYAN }} />
                    </label>
                  ) : (
                    <button onClick={() => { selWell.open = !selWell.open; bump(); }} className="ld-btn ld-btn-ghost px-4 py-2 text-[12.5px] !font-semibold">{selWell.open ? "Quyunu bağla (shut-in)" : "Quyunu aç"}</button>
                  )}
                  {!started && <button onClick={() => { sim.removeWell(selWell.id); setSel(null); bump(); }} className="mt-2.5 flex items-center gap-1.5 text-[12px] text-white/40 hover:text-[#F87171]"><Trash2 size={13} /> Sil (yalnız başlamazdan əvvəl)</button>}
                  {selWell.type === "P" && selWell.breakthrough !== null && <p className="mt-2 text-[11.5px] text-white/40">Su çıxışı: il {f1(selWell.breakthrough)}</p>}
                </div>
              )}
            </div>

            {sim.events.length > 0 && (
              <div className="ld-card rounded-2xl p-4">
                <p className="mb-2 text-[12.5px] font-semibold text-white/60">Hadisələr</p>
                <ul className="space-y-1.5">{sim.events.slice(-4).reverse().map((e, i) => <li key={i} className="text-[12px] leading-snug text-white/55"><span className="text-white/35">il {f1(e.t)} ·</span> {e.msg}</li>)}</ul>
              </div>
            )}
          </div>
        </div>
      </div>
      {toast && <div className="ld-pop fixed bottom-6 left-1/2 z-[95] -translate-x-1/2 rounded-full border border-white/10 bg-[#141B2E] px-5 py-2.5 text-[13px] shadow-xl" role="status">{toast}</div>}
    </div>
  );
}

/* ───────── xəritə ───────── */

function ReservoirMap({ sim, layer, tool, sel, onCell, onSelect }: { sim: Sim; layer: Layer; tool: Tool; sel: number | null; onCell: (x: number, y: number) => void; onSelect: (id: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const t = sim.t;
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const img = ctx.createImageData(NX, NY);
    const { k, phi } = sim.field;
    for (let i = 0; i < N; i++) {
      let r = 0, g = 0, b = 0;
      if (layer === "sw") {
        const a = Math.min(1, Math.max(0, (sim.sw[i] - CFG.swc) / (1 - CFG.swc - CFG.sor)));
        r = 120 - 120 * a; g = 62 + 98 * a; b = 24 + 231 * a;
      } else if (layer === "so") {
        const so = (1 - sim.sw[i]) * phi[i];
        const a = Math.min(1, Math.max(0, (so - 0.04) / 0.2));
        r = 16 + 239 * a; g = 14 + 93 * a; b = 30 - 4 * a;
      } else {
        const a = Math.min(1, Math.max(0, Math.log(k[i] / 2) / Math.log(450)));
        r = 40 + 215 * a; g = 20 + 200 * a * a; b = 90 - 50 * a;
      }
      img.data[i * 4] = r; img.data[i * 4 + 1] = g; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, [sim, layer, t]);

  const handle = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.min(NX - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * NX)));
    const y = Math.min(NY - 1, Math.max(0, Math.floor(((e.clientY - r.top) / r.height) * NY)));
    onCell(x, y);
  };
  const { faultX, faultGap, fault2 } = sim.field;
  const px = (v: number, n: number) => `${((v + 0.5) / n) * 100}%`;

  return (
    <div className={`relative overflow-hidden rounded-2xl ${tool === "select" ? "cursor-pointer" : "cursor-crosshair"}`} style={{ aspectRatio: `${NX} / ${NY}` }} onClick={handle} role="application" aria-label="Rezervuar xəritəsi">
      <canvas ref={ref} width={NX} height={NY} className="h-full w-full" style={{ imageRendering: "auto" }} />
      {/* qırılmalar */}
      {[faultX >= 0 ? { x: faultX, gap: faultGap } : null, fault2 ?? null].map((f, i) => f && (
        <div key={i}>
          <div className="pointer-events-none absolute border-l-2 border-dashed border-white/60" style={{ left: px(f.x, NX), top: 0, height: `${(f.gap[0] / NY) * 100}%` }} />
          <div className="pointer-events-none absolute border-l-2 border-dashed border-white/60" style={{ left: px(f.x, NX), top: `${((f.gap[1] + 1) / NY) * 100}%`, bottom: 0 }} />
        </div>
      ))}
      {/* şəbəkə nöqtələri */}
      {sim.wells.map((w) => {
        const inj = w.type === "I";
        const c = inj ? CYAN : w.open ? ORANGE : "#8b93a7";
        return (
          <button key={w.id} onClick={(e) => { e.stopPropagation(); onSelect(w.id); }} aria-label={`${inj ? "İnjektor" : "Hasilat quyusu"} ${w.id}`}
            className="absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 text-[11px] font-bold shadow-lg transition-transform hover:scale-110"
            style={{ left: px(w.x, NX), top: px(w.y, NY), background: "#0b1020", borderColor: c, color: c, boxShadow: sel === w.id ? `0 0 0 3px ${c}55` : undefined }}>
            {inj ? "↓" : "↑"}
          </button>
        );
      })}
      {/* ox: id etiketləri */}
    </div>
  );
}

function LayerLegend({ layer }: { layer: Layer }) {
  const grad = layer === "sw" ? "linear-gradient(90deg,#783e18,#00a0ff)" : layer === "so" ? "linear-gradient(90deg,#100e1e,#ff6b1a)" : "linear-gradient(90deg,#281458,#ffdc28)";
  const [a, b] = layer === "sw" ? ["Neft", "Su"] : layer === "so" ? ["Az neft", "Çox neft"] : ["Aşağı k", "Yüksək k"];
  return <span className="flex items-center gap-1.5">{a}<span className="inline-block h-2 w-20 rounded-full" style={{ background: grad }} />{b}</span>;
}

/* ───────── qrafik ───────── */

function Chart({ history }: { history: { t: number; oilRate: number; waterCut: number; p: number }[] }) {
  const W = 420;
  const H = 120;
  const pad = 22;
  const x = (t: number) => pad + (t / CFG.years) * (W - pad - 6);
  const maxOil = Math.max(2, ...history.map((h) => h.oilRate)) * 1.1;
  const line = (fn: (h: (typeof history)[number]) => number) => history.map((h, i) => `${i ? "L" : "M"}${x(h.t).toFixed(1)} ${fn(h).toFixed(1)}`).join(" ");
  const yOil = (v: number) => H - 14 - (v / maxOil) * (H - 24);
  const yWc = (v: number) => H - 14 - v * (H - 24);
  const yP = (v: number) => H - 14 - ((v - 50) / (CFG.pInjMax - 50)) * (H - 24);
  return (
    <div className="ld-card rounded-2xl p-4">
      <div className="mb-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-white/45">
        <span className="font-semibold text-white/60">Dinamika</span>
        <span className="flex items-center gap-1.5"><span className="inline-block h-0 w-4 border-t-2" style={{ borderColor: ORANGE }} />Hasilat</span>
        <span className="flex items-center gap-1.5"><span className="inline-block h-0 w-4 border-t-2" style={{ borderColor: CYAN }} />Su payı</span>
        <span className="flex items-center gap-1.5"><span className="inline-block h-0 w-4 border-t-2" style={{ borderColor: GREEN }} />Təzyiq</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Hasilat, su payı və təzyiq qrafiki">
        {[0, 5, 10, 15, 20].map((t) => <g key={t}><line x1={x(t)} x2={x(t)} y1="6" y2={H - 14} stroke="rgba(255,255,255,0.06)" /><text x={x(t)} y={H - 2} fontSize="9" textAnchor="middle" fill="rgba(255,255,255,0.35)">{t}</text></g>)}
        <line x1={pad} x2={W - 6} y1={yP(CFG.pb)} y2={yP(CFG.pb)} stroke={GREEN} strokeOpacity="0.4" strokeDasharray="3 3" />
        <text x={W - 8} y={yP(CFG.pb) - 3} fontSize="8" textAnchor="end" fill={GREEN} fillOpacity="0.7">pb</text>
        {history.length > 1 && (
          <>
            <path d={line((h) => yP(h.p))} fill="none" stroke={GREEN} strokeWidth="1.6" />
            <path d={line((h) => yWc(h.waterCut))} fill="none" stroke={CYAN} strokeWidth="1.8" />
            <path d={line((h) => yOil(h.oilRate))} fill="none" stroke={ORANGE} strokeWidth="2" />
          </>
        )}
      </svg>
    </div>
  );
}

/* ───────── kiçik komponentlər ───────── */

function Stat({ label, value, sub, color }: { label: string; value: string; sub: string; color: string }) {
  return (
    <div className="ld-card rounded-2xl px-3.5 py-3">
      <p className="text-[10.5px] font-semibold uppercase tracking-wider text-white/35">{label}</p>
      <p className="ld-heading mt-1 text-[1.35rem] font-bold leading-none" style={{ color }}>{value}</p>
      <p className="mt-1.5 text-[10.5px] text-white/35">{sub}</p>
    </div>
  );
}
function ToolBtn({ active, onClick, color, children }: { active: boolean; onClick: () => void; color: string; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={active} className="flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-[12.5px] font-semibold transition"
      style={active ? { background: `${color}20`, borderColor: `${color}80`, color } : { background: "rgba(255,255,255,0.03)", borderColor: "rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.6)" }}>{children}</button>
  );
}
function Stars({ n }: { n: number }) {
  return <span className="flex gap-0.5">{[1, 2, 3].map((i) => <Star key={i} size={12} className={i <= n ? "text-[#FBBF24]" : "text-white/15"} fill={i <= n ? "currentColor" : "none"} />)}</span>;
}
const Mini = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-xl bg-white/[0.04] px-3 py-2.5 text-center"><p className="text-[10.5px] uppercase tracking-wider text-white/35">{label}</p><p className="mt-1 text-[14px] font-bold">{value}</p></div>
);

/* ───────── giriş ───────── */

function Intro({ lb, progress, scenId, onPick, onLb }: { lb: LbRow[]; progress: GameProgress; scenId: string; onPick: (id: string) => void; onLb: (id: string) => void }) {
  return (
    <div className="ld-page relative min-h-[calc(100dvh-4rem)] overflow-hidden pb-20">
      <div className="ld-aurora pointer-events-none absolute inset-x-0 top-0 h-[460px] opacity-70" />
      <div className="relative mx-auto max-w-[980px] px-5 pt-10">
        <Link href="/game" className="mb-6 inline-flex items-center gap-1.5 text-[13px] text-white/45 transition hover:text-white"><ArrowLeft size={15} /> Oyunlar</Link>
        <p className="ld-eyebrow mb-3" style={{ ["--ld-accent" as string]: CYAN }}>Rezervuar oyunu</p>
        <h1 className="text-[clamp(2rem,4.6vw,3rem)] font-bold leading-[1.08]">Rezervuar Mühəndisi</h1>
        <p className="mt-4 max-w-[640px] text-[15.5px] leading-relaxed text-white/55">
          Yeni kəşf olunmuş yatağı 20 il ərzində işlət. İnjektor və hasilat quyularını yerləşdir, vurma sürətini idarə et, təzyiqi qoru və suyun neftə nə vaxt çatdığını izlə. Məqsəd: ən yüksək xalis cari dəyər (NPV).
        </p>
        <div className="mt-8 grid gap-4 md:grid-cols-[1.2fr_1fr]">
          <div className="ld-card rounded-3xl p-6">
            <p className="mb-3 text-[13px] font-bold text-white/70">Nələri nəzərə almalısan</p>
            <ul className="space-y-3 text-[13.5px] leading-relaxed text-white/55">
              <Li><b className="text-white/80">Keçiricilik xəritəsi:</b> yüksək keçiricilikli kanal suyu tez ötürür. İnjektoru onun yanında yerləşdirsən, su hasilat quyusuna tez çatar.</Li>
              <Li><b className="text-white/80">Qırılma:</b> axını bloklayır. Yalnız boşluqdan keçid var.</Li>
              <Li><b className="text-white/80">Təzyiq:</b> vurma çıxarışdan az olarsa təzyiq düşür. {CFG.pb} bar-dan aşağıda qaz ayrılır və hasilat azalır.</Li>
              <Li><b className="text-white/80">Su payı:</b> su quyuya çatdıqca neft azalır, su istehsalı isə xərc yaradır.</Li>
              <Li><b className="text-white/80">Büdcə:</b> {CFG.budget} M$. Hər quyu bahadır, çox quyu həmişə yaxşı deyil.</Li>
            </ul>
            <Link href="/learn/reservoir/recovery-factor-eor" className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#00D4FF] hover:underline"><BookOpen size={13} /> Neft çıxarma əmsalı dərsi</Link>
          </div>
          <div className="space-y-4">
            <div className="ld-card rounded-3xl p-6">
              <p className="mb-3 text-[13px] font-bold text-white/70">Xal necə hesablanır</p>
              <ul className="space-y-2 text-[13px] text-white/55">
                <Li>NPV, tipik sxemlərin ən yaxşısı ilə müqayisədə (650)</Li>
                <Li>Neft çıxarma əmsalı (200)</Li>
                <Li>Təzyiq idarəsi: pb-dən yuxarı qalma müddəti (150)</Li>
              </ul>
            </div>
            <div className="ld-card rounded-3xl p-6">
              <p className="mb-2 flex items-center gap-2 text-[13px] font-bold text-white/70"><Trophy size={14} className="text-[#FBBF24]" /> Liderlər</p>
              <div className="mb-3 flex flex-wrap gap-1.5">{SCENARIOS.map((x) => <button key={x.id} onClick={() => onLb(x.id)} aria-pressed={scenId === x.id} className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${scenId === x.id ? "border-white/40 bg-white/12 text-white" : "border-white/10 text-white/45 hover:text-white"}`}>{x.title}</button>)}</div>
              {lb.length === 0 ? <p className="text-[12.5px] text-white/35">Bu ssenarida hələ nəticə yoxdur.</p> : (
                <ol className="space-y-1.5 text-[13px]">{lb.slice(0, 5).map((r, i) => <li key={i} className="flex items-center gap-2"><span className="w-5 text-white/35">{i + 1}</span><span className="flex-1 truncate">{r.full_name}</span><Stars n={r.stars} /><span className="w-10 text-right font-bold text-[#FF6B2B]">{r.score}</span></li>)}</ol>
              )}
            </div>
          </div>
        </div>
        <div className="mt-10"><ScenarioPicker scenarios={SCENARIOS} progress={progress} accent={CYAN} onStart={onPick} /></div>
      </div>
    </div>
  );
}
const Li = ({ children }: { children: React.ReactNode }) => <li className="flex gap-2.5"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#00D4FF]" /><span>{children}</span></li>;

/* ───────── nəticə ───────── */

function ResultView({ sim, refNpv, lb, saveState, onSave, scenId, prev, onSame, onNew, onMenu, onNext }: { sim: Sim; refNpv: number; lb: LbRow[]; saveState: "idle" | "saving" | "saved" | "error" | "login"; onSave: (score: number, stars: number) => void; scenId: string; prev?: Attempt; onSame: () => void; onNew: () => void; onMenu: () => void; onNext: (id: string) => void }) {
  const r = useMemo(() => scoreSim(sim, refNpv), [sim, refNpv]);
  const sc = SCENARIOS.find((x) => x.id === scenId) ?? SCENARIOS[1];
  const nextSc = SCENARIOS[(SCENARIOS.indexOf(sc) + 1) % SCENARIOS.length];
  const producers = sim.wells.filter((w) => w.type === "P");
  const early = producers.filter((w) => w.breakthrough !== null && w.breakthrough - w.drilledAt < 3);
  const lessons: string[] = [];
  if (sim.yearsBelowPb > 1) lessons.push(`Təzyiq ${f1(sim.yearsBelowPb)} il ərzində doyma təzyiqinin altında qaldı. Vurma həcmini hasilata yaxınlaşdır (voidage replacement ≈ 1).`);
  if (early.length) lessons.push(`${early.map((w) => `P${w.id}`).join(", ")} quyusunda su çox tez çıxdı. Çox güman ki, injektora yaxın və ya yüksək keçiricilikli kanalda yerləşirdi.`);
  if (producers.length === 0) lessons.push("Heç bir hasilat quyusu yox idi.");
  if (sim.wells.filter((w) => w.type === "I").length === 0) lessons.push("Injektor olmadan təzyiq tədricən düşür və ultimate recovery aşağı qalır.");
  if (sim.recovery < 0.3 && sim.wells.some((w) => w.type === "I")) lessons.push("Süpürmə zəif oldu: neftin böyük hissəsi quyulardan kənarda qaldı. Quyuları xəritədə neft qalan zonalara yaxınlaşdır.");
  if (sim.capex > CFG.budget * 0.9 && r.score < 650) lessons.push("Büdcənin çoxunu xərclədin, amma nəticə uyğun olmadı. Daha az, amma daha yaxşı yerləşdirilmiş quyu bəzən daha sərfəlidir.");
  if (lessons.length === 0) lessons.push("Yaxşı idarə etdin: təzyiqi qorudun və quyuları məntiqli yerləşdirdin.");
  return (
    <div className="ld-page relative min-h-[calc(100dvh-4rem)] overflow-hidden pb-20">
      <div className="ld-aurora pointer-events-none absolute inset-x-0 top-0 h-[420px] opacity-60" />
      <div className="relative mx-auto max-w-[960px] px-5 pt-10">
        <p className="ld-eyebrow mb-3" style={{ ["--ld-accent" as string]: sim.npv >= 0 ? GREEN : RED }}>20 il tamamlandı</p>
        <h1 className="text-[clamp(1.8rem,4vw,2.6rem)] font-bold leading-tight">Layihə NPV: {sim.npv >= 0 ? "+" : "−"}{f0(Math.abs(sim.npv))} M$</h1>
        <p className="mt-3 max-w-[640px] text-[15px] leading-relaxed text-white/55">Tipik sxemlərin (xətti, nöqtəvi, blok) ən yaxşısının NPV-si {f0(refNpv)} M$ idi. Sən {f1(sim.recovery * 100)}% neft çıxardın ({f1(sim.cumOilMMbbl)} MMbbl, OOIP {f0(sim.ooipMMbbl)} MMbbl).</p>

        <div className="mt-7 grid gap-4 md:grid-cols-2">
          <div className="ld-glass rounded-3xl p-6">
            <div className="flex items-end justify-between">
              <div><p className="text-[12px] uppercase tracking-wider text-white/35">Xal</p><p className="ld-heading text-[3rem] font-bold leading-none text-[#FF6B2B]">{r.score}</p></div>
              <div className="flex gap-1">{[1, 2, 3].map((i) => <Star key={i} size={26} className={i <= r.stars ? "text-[#FBBF24]" : "text-white/15"} fill={i <= r.stars ? "currentColor" : "none"} />)}</div>
            </div>
            <div className="mt-5 space-y-3">
              {r.parts.map((p) => (
                <div key={p.label}>
                  <div className="mb-1 flex justify-between text-[12px] text-white/50"><span>{p.label}</span><span className="tabular-nums">{p.value}/{p.max}</span></div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.07]"><div className="h-full rounded-full bg-[#00D4FF]" style={{ width: `${(p.value / p.max) * 100}%` }} /></div>
                </div>
              ))}
            </div>
            <CompareLine prev={prev} score={r.score} />
            <div className="mt-5 grid grid-cols-3 gap-2">
              <Mini label="Quyu" value={`${sim.wells.length}`} />
              <Mini label="Xərc" value={`${f0(sim.capex)} M$`} />
              <Mini label="pb altında" value={`${f1(sim.yearsBelowPb)} il`} />
            </div>
          </div>
          <div className="ld-card rounded-3xl p-6">
            <p className="mb-3 text-[13px] font-bold text-white/70">Nələr baş verdi</p>
            <ul className="space-y-2.5 text-[13px] leading-relaxed text-white/60">{lessons.map((l, i) => <li key={i} className="flex gap-2.5"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#FBBF24]" /><span>{l}</span></li>)}</ul>
            <p className="mb-2 mt-4 text-[12px] font-bold uppercase tracking-wider text-white/40">Növbəti cəhd üçün</p>
            <ul className="space-y-2 text-[13px] leading-relaxed text-white/60">{sc.tips.map((t) => <li key={t} className="flex gap-2.5"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#00D4FF]" /><span>{t}</span></li>)}</ul>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-white/[0.07] pt-3">
              {[["/learn/reservoir/recovery-factor-eor", "Çıxarma əmsalı"], ["/learn/reservoir/relative-permeability-saturation", "Nisbi keçiricilik"], ["/learn/reservoir/reservoir-pressure-temperature", "Təzyiq və temperatur"]].map(([h, l]) => (
                <Link key={h} href={h} className="rounded-full border border-[#00D4FF]/30 bg-[#00D4FF]/[0.06] px-3 py-1 text-[12px] font-medium text-[#00D4FF] hover:bg-[#00D4FF]/15">{l}</Link>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4"><Chart history={sim.history} /></div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button onClick={onSame} className="ld-btn ld-btn-primary px-6 py-3 text-[14px]"><RotateCcw size={15} /> Eyni yatağı yenidən</button>
          <button onClick={onNew} className="ld-btn ld-btn-ghost px-5 py-3 text-[14px] !font-semibold">Yeni yataq</button>
          <button onClick={() => onNext(nextSc.id)} className="ld-btn ld-btn-ghost px-5 py-3 text-[14px] !font-semibold">Növbəti: {nextSc.title}</button>
          {saveState !== "saved" && <button onClick={() => onSave(r.score, r.stars)} disabled={saveState === "saving"} className="ld-btn ld-btn-ghost px-6 py-3 text-[14px] !font-semibold disabled:opacity-60"><Trophy size={15} /> {saveState === "saving" ? "Göndərilir..." : "Liderbordda saxla"}</button>}
          {saveState === "saved" && <span className="flex items-center gap-1.5 text-[13px] text-[#34D399]"><Check size={15} /> Nəticə saxlanıldı</span>}
          {saveState === "login" && <span className="text-[13px] text-[#FBBF24]">Nəticəni saxlamaq üçün <Link href="/login" className="underline">daxil ol</Link>.</span>}
          {saveState === "error" && <span className="text-[13px] text-[#F87171]">Göndərilmədi. Bir az sonra yenidən cəhd et.</span>}
          <button onClick={onMenu} className="ml-auto text-[13px] text-white/45 hover:text-white">Ssenarilər</button>
        </div>

        {lb.length > 0 && (
          <div className="ld-card mt-8 rounded-3xl p-6">
            <p className="mb-3 flex items-center gap-2 text-[13px] font-bold text-white/70"><Trophy size={14} className="text-[#FBBF24]" /> Liderlər</p>
            <ol className="space-y-2 text-[13.5px]">{lb.map((x, i) => <li key={i} className="flex items-center gap-3"><span className="w-5 text-white/35">{i + 1}</span><span className="flex-1 truncate">{x.full_name}</span><Stars n={x.stars} /><span className="w-12 text-right font-bold text-[#FF6B2B]">{x.score}</span></li>)}</ol>
          </div>
        )}
      </div>
    </div>
  );
}

/* ───────── məsləhətçi ───────── */

function advice(sim: Sim, scenId: string): string {
  const inj = sim.wells.filter((w) => w.type === "I");
  const prod = sim.wells.filter((w) => w.type === "P");
  if (prod.length === 0) return "Əvvəlcə ən azı bir hasilat quyusu yerləşdir. Neft yalnız hasilat quyularından çıxır.";
  if (inj.length === 0) return "Injektor yoxdur: təzyiq tez düşəcək və neftin çoxu qalacaq. Hasilat quyularından uzaqda bir injektor əlavə et.";
  if (sim.p < CFG.pb) return `Təzyiq doyma təzyiqinin (${CFG.pb} bar) altındadır. Injektorların vurma sürətini artır və ya əlavə injektor qaz.`;
  const early = prod.filter((w) => w.breakthrough !== null && w.fw > 0.6);
  if (early.length) return `${early.map((w) => `P${w.id}`).join(", ")} quyusunda su payı yüksəkdir (${Math.round(early[0].fw * 100)}%). Ona yaxın injektorun sürətini azalt və ya quyunu bağla, qalan neft zonasına yeni quyu qaz.`;
  if (sim.t > 3 && sim.wells.length < 4 && sim.budgetLeft > CFG.producerCost) return "Büdcənin böyük hissəsi xərclənməyib. \"Qalıq neft\" qatına bax və süpürülməmiş zonaya infill quyu qaz.";
  return SCENARIOS.find((x) => x.id === scenId)?.tips[0] ?? "Qalıq neft qatına baxıb süpürülməmiş zonaları axtar.";
}
