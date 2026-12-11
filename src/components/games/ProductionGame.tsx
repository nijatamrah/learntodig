"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, BookOpen, Check, ChevronsRight, Pause, Play, Power, RotateCcw, Star, Trophy } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { CFG, DAYS, ProdSim, SCENARIOS, liftGain, nodalCurves, runAutopilot, scoreGame, type Well } from "@/lib/games/production/engine";
import ScenarioPicker, { CompareLine } from "@/components/games/ScenarioPicker";
import { track } from "@/lib/analytics";
import { loadProgress, recordAttempt, type Attempt, type GameProgress } from "@/lib/games/progress";

const ORANGE = "#FF6B2B";
const CYAN = "#00D4FF";
const GREEN = "#34D399";
const RED = "#F87171";
const AMBER = "#FBBF24";
const GOLD = "#FBBF24";

type Screen = "intro" | "play" | "result";
interface LbRow { full_name: string; score: number; stars: number }

const f0 = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 0 });
const f1 = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const stColor = (w: Well) => (w.state === "flowing" ? GREEN : w.state === "loaded" ? RED : "#8b93a7");

export default function ProductionGame() {
  const supabase = useMemo(() => createClient(), []);
  const simRef = useRef<ProdSim | null>(null);
  const [screen, setScreen] = useState<Screen>("intro");
  const [, setTick] = useState(0);
  const bump = useCallback(() => setTick((t) => t + 1), []);
  const [sel, setSel] = useState(0);
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [toast, setToast] = useState<string | null>(null);
  const [ref, setRef] = useState<{ base: number; opt: number }>({ base: 0, opt: 1 });
  const [lb, setLb] = useState<LbRow[]>([]);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error" | "login">("idle");

  const [scenId, setScenId] = useState("standard");
  const [progress, setProgress] = useState<GameProgress>({});
  const [prev, setPrev] = useState<Attempt | undefined>(undefined);
  const [tipOpen, setTipOpen] = useState(false);
  useEffect(() => { setProgress(loadProgress("production")); }, []);

  const loadLb = useCallback(async (sc: string = scenId) => {
    let q = supabase.from("game_runs").select("full_name, score, stars").eq("game", "production");
    q = q.eq("scenario", sc);
    const { data } = await q.order("score", { ascending: false }).limit(10);
    setLb((data as LbRow[] | null) ?? []);
  }, [supabase, scenId]);
  useEffect(() => { loadLb(scenId); }, [loadLb, scenId]);

  const flash = useCallback((t: string) => {
    setToast(t);
    setTimeout(() => setToast((c) => (c === t ? null : c)), 3000);
  }, []);

  const start = (id: string = scenId, seed?: number) => {
    setScenId(id);
    track("game_start", "production", id);
    simRef.current = new ProdSim(seed ?? Math.floor(Math.random() * 90000) + 1, id);
    setSel(0); setRunning(false); setSpeed(1); setSaveState("idle"); setTipOpen(false);
    setScreen("play");
  };
  const sim = simRef.current;

  useEffect(() => {
    if (screen !== "play" || !running) return;
    const id = setInterval(() => {
      const s = simRef.current;
      if (!s) return;
      const before = s.events.length;
      s.step();
      const fresh = s.events.slice(before).filter((e) => e.kind === "bad");
      if (fresh.length) { setToast(fresh[0].msg); setTimeout(() => setToast(null), 4200); }
      bump();
      if (s.done) setRunning(false);
    }, 1000 / speed);
    return () => clearInterval(id);
  }, [screen, running, speed, bump]);

  useEffect(() => {
    if (screen === "play" && sim?.done) {
      const t = setTimeout(() => {
        const b = runAutopilot(sim.seed, "base", sim.scenId);
        const o = runAutopilot(sim.seed, "opt", sim.scenId);
        setRef({ base: b, opt: o });
        const r = scoreGame(sim, b, o);
        setPrev(recordAttempt("production", sim.scenId, r.score, r.stars));
        track("game_finish", "production", sim.scenId, { score: r.score, stars: r.stars });
        setProgress(loadProgress("production"));
        setScreen("result");
      }, 900);
      return () => clearTimeout(t);
    }
  }, [screen, sim, sim?.done]);

  async function save(score: number, stars: number) {
    const s = simRef.current;
    if (!s) return;
    setSaveState("saving");
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSaveState("login"); return; }
    const { error } = await supabase.rpc("submit_game_score", {
      p_game: "production", p_score: score, p_stars: stars,
      p_stats: { scenario: s.scenId, profit: Math.round(s.cum), uptime: Math.round(s.uptime * 100), flared: Math.round(s.cumFlared), oil: Math.round(s.cumOil) },
    });
    if (error) { setSaveState("error"); return; }
    setSaveState("saved");
    loadLb();
  }

  if (screen === "intro") return <Intro lb={lb} progress={progress} scenId={scenId} onPick={(id) => start(id)} onLb={loadLb} />;
  if (!sim) return null;
  if (screen === "result") return <ResultView sim={sim} base={ref.base} opt={ref.opt} lb={lb} saveState={saveState} onSave={save} prev={prev} onSame={() => start(sim.scenId, sim.seed)} onNew={() => start(sim.scenId)} onMenu={() => setScreen("intro")} onNext={(id) => start(id)} />;

  const w = sim.wells[sel];
  const t = sim.totals();
  const started = sim.day > 0;
  const last = sim.last;
  const finishNow = () => { setRunning(false); while (!sim.done) sim.step(); bump(); };
  const act = (fn: () => void) => { fn(); bump(); };

  return (
    <div className="ld-page relative min-h-[calc(100dvh-4rem)] pb-16">
      <div className="mx-auto max-w-[1180px] px-4 pt-5">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Link href="/game" className="flex items-center gap-1.5 text-[13px] text-white/45 transition hover:text-white"><ArrowLeft size={15} /> Oyunlar</Link>
          <h1 className="ld-heading text-[1.15rem] font-bold">Hasilat Komandiri</h1>
          <span className="rounded-full px-2.5 py-1 text-[11.5px] font-semibold" style={{ background: `${GOLD}1c`, color: GOLD }}>{SCENARIOS.find((x) => x.id === sim.scenId)?.title}</span>
          <span className="rounded-full border border-white/10 px-2.5 py-1 text-[11.5px] text-white/50">Gün {sim.day} / {DAYS}</span>
          <div className="ml-auto flex items-center gap-2">
            <button onClick={() => setRunning((r) => !r)} disabled={sim.done} className={`ld-btn flex items-center gap-2 px-5 py-2.5 text-[13.5px] disabled:opacity-40 ${running ? "ld-btn-ghost !font-semibold" : "ld-btn-primary"}`}>
              {running ? <><Pause size={15} /> Dayan</> : <><Play size={15} /> {started ? "Davam et" : "Başlat"}</>}
            </button>
            <div className="flex overflow-hidden rounded-xl border border-white/10" role="group" aria-label="Sürət">
              {[1, 2, 4].map((x) => <button key={x} onClick={() => setSpeed(x)} aria-pressed={speed === x} className={`px-3 py-2.5 text-[12.5px] font-bold transition ${speed === x ? "bg-white/15 text-white" : "text-white/40 hover:text-white"}`}>{x}x</button>)}
            </div>
            {started && <button onClick={finishNow} className="ld-btn ld-btn-ghost flex items-center gap-1.5 px-3.5 py-2.5 text-[13px] !font-semibold"><ChevronsRight size={15} /> Sona qədər</button>}
          </div>
        </div>

        {sim.gasCapNow < sim.gasCapBase && <Banner>Kompressor nasazdır: qaz gücü {f0(sim.gasCapNow)} Mscf/d. Qaz-lift və hasilatı azalt.</Banner>}
        {sim.waterCapNow < sim.waterCapBase && <Banner>Su təmizləmə qurğusu nasazdır: limit {f0(sim.waterCapNow)} bbl/d. Yüksək su payı olan quyuları boğ.</Banner>}

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <div className="space-y-4">
            <div className="ld-glass rounded-3xl p-3 sm:p-4">
              <Platform sim={sim} t={t} sel={sel} onSel={setSel} />
            </div>

            <div className="ld-card rounded-3xl p-5">
              <div className="mb-3 flex flex-wrap items-center gap-2.5">
                <span className="flex h-7 items-center rounded-full px-3 text-[12px] font-bold" style={{ background: `${stColor(w)}22`, color: stColor(w) }}>{w.name}</span>
                <span className="text-[12.5px] text-white/50">{w.state === "flowing" ? "işləyir" : w.state === "loaded" ? "boğulub" : "bağlı"} · dərinlik {f0(w.depth)} m · Pr {f0(w.pr)} bar · PI {f1(w.pi)} · su {f0(w.wc * 100)}% · GOR {f0(w.gor)}</span>
              </div>
              <div className="grid gap-5 md:grid-cols-[1fr_1.1fr]">
                <div className="space-y-4">
                  <Slider label="Choke (açıqlıq)" value={`${f0(w.choke * 100)}%`} min={10} max={100} step={5} v={w.choke * 100} color={ORANGE} onChange={(v) => act(() => sim.setChoke(w.id, v / 100))} />
                  <Slider label="Qaz-lift" value={`${f0(w.lift)} Mscf/d${w.state === "flowing" && w.liftAct < w.lift - 1 ? ` (faktiki ${f0(w.liftAct)})` : ""}`} min={0} max={CFG.liftMax} step={CFG.liftStep} v={w.lift} color={CYAN} onChange={(v) => act(() => sim.setLift(w.id, v))} />
                  {w.state === "flowing" && <p className="-mt-2 text-[11.5px] text-white/40">+{CFG.liftStep} Mscf/d qaz-lift təxminən <b style={{ color: liftGain(w) > 3 ? GREEN : liftGain(w) > 0.5 ? AMBER : RED }}>{liftGain(w) >= 0 ? "+" : ""}{f1(liftGain(w))} stb/d</b> neft verər.</p>}
                  <div className="flex flex-wrap gap-2">
                    {w.state !== "flowing" ? (
                      <button onClick={() => { const r = sim.restart(w.id); flash(r.msg); bump(); }} className="ld-btn ld-btn-primary flex items-center gap-1.5 px-4 py-2 text-[12.5px]"><Power size={14} /> Restart</button>
                    ) : (
                      <button onClick={() => act(() => sim.shut(w.id))} className="ld-btn ld-btn-ghost flex items-center gap-1.5 px-4 py-2 text-[12.5px] !font-semibold"><Power size={14} /> Bağla (shut-in)</button>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <Mini label="Maye" value={`${f0(w.q)}`} />
                    <Mini label="Neft" value={`${f0(w.qo)}`} />
                    <Mini label="Pwf" value={`${f0(w.pwf)} bar`} />
                  </div>
                </div>
                <Nodal w={w} />
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2.5">
              <Stat label="Neft" value={f0(t.oil)} sub="stb/d" color={ORANGE} />
              <Stat label="Mənfəət (cəm)" value={f1(sim.cum / 1000)} sub="M$" color={sim.cum >= 0 ? GREEN : RED} />
              <Stat label="Uptime" value={`${f0(sim.uptime * 100)}%`} sub="quyu-gün" color={sim.uptime > 0.9 ? GREEN : AMBER} />
            </div>
            <div className="ld-card space-y-3 rounded-2xl p-4">
              <p className="text-[12.5px] font-semibold text-white/60">Qurğu limitləri</p>
              <Bar label="Maye (separator)" used={t.liquid} cap={CFG.liquidCap} unit="stb/d" />
              <Bar label="Su təmizləmə" used={t.water} cap={sim.waterCapNow} unit="bbl/d" />
              <Bar label="Qaz (kompressor)" used={t.gas} cap={sim.gasCapNow} unit="Mscf/d" />
            </div>
            <ProfitChart log={sim.log} />
            <div className="ld-card rounded-2xl p-3.5">
              <button onClick={() => setTipOpen((o) => !o)} aria-expanded={tipOpen} className="flex w-full items-center justify-between text-[12.5px] font-semibold text-white/65"><span>Məsləhətçi</span><span className="text-white/35">{tipOpen ? "Gizlət" : "Göstər"}</span></button>
              {tipOpen && <p className="mt-2 text-[12.5px] leading-relaxed text-white/55">{advice(sim)}</p>}
            </div>
            <div className="ld-card rounded-2xl p-4">
              <p className="mb-2 text-[12.5px] font-semibold text-white/60">Hadisələr</p>
              {sim.events.length === 0 ? <p className="text-[12px] text-white/35">Hələ hadisə yoxdur.</p> : (
                <ul className="ld-scroll max-h-[210px] space-y-1.5 overflow-y-auto pr-1">
                  {sim.events.slice(-8).reverse().map((e, i) => <li key={i} className="text-[12px] leading-snug" style={{ color: e.kind === "bad" ? RED : e.kind === "warn" ? AMBER : "rgba(255,255,255,0.5)" }}><span className="text-white/35">gün {e.day} ·</span> {e.msg}</li>)}
                </ul>
              )}
            </div>
            {last && <p className="px-1 text-[11.5px] text-white/35">Bu gün: {f1(last.profit)} k$ mənfəət · yandırılan qaz {f0(last.flared)} Mscf/d</p>}
          </div>
        </div>
      </div>
      {toast && <div className="ld-pop fixed bottom-6 left-1/2 z-[95] max-w-[92vw] -translate-x-1/2 rounded-2xl border border-white/10 bg-[#141B2E] px-5 py-3 text-center text-[13px] shadow-xl" role="status">{toast}</div>}
    </div>
  );
}

/* ───────── platforma sxemi ───────── */

function Platform({ sim, t, sel, onSel }: { sim: ProdSim; t: ReturnType<ProdSim["totals"]>; sel: number; onSel: (i: number) => void }) {
  const W = 760, H = 330;
  const ys = sim.wells.map((_, i) => 24 + i * 50);
  const pct = (u: number, c: number) => Math.min(1, u / c);
  const sepX = 470, sepY = 135;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="group" aria-label="Platforma texnoloji sxemi">
      <style>{`@keyframes ldflow{to{stroke-dashoffset:-24}} .ldpipe{stroke-dasharray:6 6;animation:ldflow 1.1s linear infinite} @media (prefers-reduced-motion:reduce){.ldpipe{animation:none}}`}</style>
      <rect x="0" y="0" width={W} height={H} rx="18" fill="rgba(255,255,255,0.02)" />
      <text x="16" y="16" fontSize="10" fill="rgba(255,255,255,0.35)" letterSpacing="1.5">QUYULAR</text>
      {/* quyudan manifolda borular */}
      {sim.wells.map((w, i) => {
        const flow = w.state === "flowing" && w.q > 0;
        const wd = 1.5 + Math.min(5, w.q / 500);
        return <path key={`p${w.id}`} d={`M150 ${ys[i] + 22} H260 V${sepY + 30} `} fill="none" stroke={flow ? ORANGE : "rgba(255,255,255,0.12)"} strokeWidth={flow ? wd : 1.5} className={flow ? "ldpipe" : ""} opacity={flow ? 0.9 : 1} />;
      })}
      <path d={`M260 ${sepY + 30} H${sepX - 40}`} fill="none" stroke={t.liquid > 0 ? ORANGE : "rgba(255,255,255,0.12)"} strokeWidth="6" className={t.liquid > 0 ? "ldpipe" : ""} />
      {/* quyu kartları */}
      {sim.wells.map((w, i) => {
        const c = stColor(w);
        const on = sel === w.id;
        return (
          <g key={w.id} onClick={() => onSel(w.id)} style={{ cursor: "pointer" }} role="button" tabIndex={0} aria-label={`Quyu ${w.name}`} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onSel(w.id); }}>
            <rect x="14" y={ys[i]} width="136" height="44" rx="10" fill={on ? "rgba(255,255,255,0.09)" : "rgba(255,255,255,0.04)"} stroke={on ? c : "rgba(255,255,255,0.1)"} strokeWidth={on ? 1.8 : 1} />
            <circle cx="30" cy={ys[i] + 22} r="5" fill={c} />
            <text x="42" y={ys[i] + 18} fontSize="12" fontWeight="700" fill="#fff">{w.name}</text>
            <text x="42" y={ys[i] + 34} fontSize="10" fill="rgba(255,255,255,0.5)">{w.state === "flowing" ? `${f0(w.qo)} stb/d · su ${f0(w.wc * 100)}%` : w.state === "loaded" ? "BOĞULUB" : "bağlı"}</text>
            {w.lift > 0 && w.state === "flowing" && <text x="140" y={ys[i] + 14} fontSize="9" textAnchor="end" fill={CYAN}>GL</text>}
          </g>
        );
      })}
      <text x="260" y="16" fontSize="10" fill="rgba(255,255,255,0.35)" letterSpacing="1.5" textAnchor="middle">MANİFOLD</text>
      {/* separator */}
      <g>
        <rect x={sepX - 40} y={sepY} width="130" height="60" rx="30" fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" />
        <rect x={sepX - 36} y={sepY + 34} width="122" height={22} rx="12" fill={`${CYAN}55`} opacity={0.7} />
        <rect x={sepX - 36} y={sepY + 18} width="122" height={16} fill={`${ORANGE}55`} opacity={0.8} />
        <text x={sepX + 25} y={sepY - 8} fontSize="10" textAnchor="middle" fill="rgba(255,255,255,0.35)" letterSpacing="1.5">SEPARATOR</text>
      </g>
      {/* çıxışlar */}
      {[
        { y: 40, label: "NEFT İXRACI", val: `${f0(t.oil)} stb/d`, u: pct(t.liquid, CFG.liquidCap), color: ORANGE, over: t.liquid >= CFG.liquidCap, sub: `maye ${f0(pct(t.liquid, CFG.liquidCap) * 100)}%` },
        { y: 135, label: "SU TƏMİZLƏMƏ", val: `${f0(t.water)} bbl/d`, u: pct(t.water, sim.waterCapNow), color: CYAN, over: t.water > sim.waterCapNow, sub: `limit ${f0(sim.waterCapNow)}` },
        { y: 230, label: "QAZ / KOMPRESSOR", val: `${f0(t.gas)} Mscf/d`, u: pct(t.gas, sim.gasCapNow), color: GREEN, over: t.gas > sim.gasCapNow, sub: `limit ${f0(sim.gasCapNow)}` },
      ].map((o, i) => (
        <g key={i}>
          <path d={`M${sepX + 90} ${sepY + 30} C ${sepX + 130} ${sepY + 30}, ${sepX + 120} ${o.y + 30}, ${sepX + 160} ${o.y + 30}`} fill="none" stroke={o.color} strokeWidth="3" className="ldpipe" opacity={0.8} />
          <rect x={sepX + 160} y={o.y} width="125" height="62" rx="10" fill="rgba(255,255,255,0.04)" stroke={o.over ? RED : "rgba(255,255,255,0.1)"} />
          <text x={sepX + 170} y={o.y + 16} fontSize="9" fill="rgba(255,255,255,0.4)" letterSpacing="1">{o.label}</text>
          <text x={sepX + 170} y={o.y + 34} fontSize="13" fontWeight="700" fill={o.over ? RED : "#fff"}>{o.val}</text>
          <rect x={sepX + 170} y={o.y + 44} width="105" height="5" rx="2.5" fill="rgba(255,255,255,0.08)" />
          <rect x={sepX + 170} y={o.y + 44} width={105 * o.u} height="5" rx="2.5" fill={o.over ? RED : o.color} />
          <text x={sepX + 170} y={o.y + 58} fontSize="8.5" fill="rgba(255,255,255,0.35)">{o.sub}</text>
        </g>
      ))}
    </svg>
  );
}

/* ───────── nodal qrafik ───────── */

function Nodal({ w }: { w: Well }) {
  const W = 300, H = 210, pl = 34, pb = 26, pt = 20, pr = 8;
  const { ipr, vlp, qmax } = nodalCurves(w);
  const pMax = Math.ceil((w.pr * 1.05) / 50) * 50;
  const x = (q: number) => pl + (q / qmax) * (W - pl - pr);
  const y = (p: number) => H - pb - (Math.min(p, pMax) / pMax) * (H - pb - pt);
  const path = (pts: [number, number][]) => pts.filter(([, p]) => p <= pMax * 1.2).map(([q, p], i) => `${i ? "L" : "M"}${x(q).toFixed(1)} ${y(p).toFixed(1)}`).join(" ");
  const op = w.state === "flowing" ? { q: w.q, p: w.pwf } : null;
  return (
    <div>
      <div className="mb-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-white/45">
        <span className="font-semibold text-white/60">Nodal analiz</span>
        <span className="flex items-center gap-1.5"><span className="inline-block h-0 w-4 border-t-2" style={{ borderColor: GREEN }} />IPR (laydan)</span>
        <span className="flex items-center gap-1.5"><span className="inline-block h-0 w-4 border-t-2" style={{ borderColor: ORANGE }} />VLP (boru)</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="IPR və VLP əyriləri">
        {[0, 1, 2, 3, 4].map((i) => { const p = (pMax / 4) * i; return <g key={i}><line x1={pl} x2={W - pr} y1={y(p)} y2={y(p)} stroke="rgba(255,255,255,0.06)" /><text x={pl - 4} y={y(p) + 3} fontSize="8.5" textAnchor="end" fill="rgba(255,255,255,0.35)">{f0(p)}</text></g>; })}
        <text x={pl} y={H - 6} fontSize="9" fill="rgba(255,255,255,0.4)">0</text>
        <text x={W - pr} y={H - 6} fontSize="9" textAnchor="end" fill="rgba(255,255,255,0.4)">{f0(qmax)} stb/d</text>
        <text x={pl + 4} y="9" fontSize="8.5" fill="rgba(255,255,255,0.4)">Pwf, bar</text>
        <path d={path(ipr)} fill="none" stroke={GREEN} strokeWidth="2" />
        <path d={path(vlp)} fill="none" stroke={ORANGE} strokeWidth="2" />
        {op && <g><circle cx={x(op.q)} cy={y(op.p)} r="5.5" fill="#0b1020" stroke="#fff" strokeWidth="2" /><text x={Math.min(x(op.q) + 8, W - 60)} y={y(op.p) - 8} fontSize="10" fontWeight="700" fill="#fff">{f0(op.q)} stb/d</text></g>}
      </svg>
      <p className="mt-1 text-[11px] leading-snug text-white/40">Kəsişmə nöqtəsi quyunun işləmə debitidir. Choke-u açmaq və qaz-lift VLP-ni aşağı salır, debit artır; lakin artıq qazın sürtünməsi faydanı azaldır.</p>
    </div>
  );
}

function ProfitChart({ log }: { log: { day: number; cum: number; oil: number }[] }) {
  const W = 420, H = 120, pad = 26;
  const maxC = Math.max(1000, ...log.map((l) => l.cum)) * 1.08;
  const x = (d: number) => pad + (d / DAYS) * (W - pad - 6);
  const y = (v: number) => H - 14 - (v / maxC) * (H - 24);
  return (
    <div className="ld-card rounded-2xl p-4">
      <div className="mb-1.5 flex items-center gap-4 text-[11px] text-white/45"><span className="font-semibold text-white/60">Yığılmış mənfəət (k$)</span></div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Yığılmış mənfəət">
        {[0, 10, 20, 30].map((d) => <g key={d}><line x1={x(d)} x2={x(d)} y1="6" y2={H - 14} stroke="rgba(255,255,255,0.06)" /><text x={x(d)} y={H - 2} fontSize="9" textAnchor="middle" fill="rgba(255,255,255,0.35)">{d}</text></g>)}
        {log.length > 0 && <path d={`M${x(0)} ${y(0)} ` + log.map((l) => `L${x(l.day).toFixed(1)} ${y(l.cum).toFixed(1)}`).join(" ")} fill="none" stroke={GOLD} strokeWidth="2.2" />}
        <text x={pad} y="12" fontSize="9" fill="rgba(255,255,255,0.4)">{f0(maxC)}</text>
      </svg>
    </div>
  );
}

/* ───────── kiçik komponentlər ───────── */

function Banner({ children }: { children: React.ReactNode }) {
  return <div className="mb-3 flex items-center gap-2 rounded-xl border border-[#F87171]/50 bg-[#F87171]/10 px-3.5 py-2 text-[12.5px] font-medium text-[#F87171]"><AlertTriangle size={14} className="shrink-0" /> {children}</div>;
}
function Slider({ label, value, min, max, step, v, color, onChange }: { label: string; value: string; min: number; max: number; step: number; v: number; color: string; onChange: (v: number) => void }) {
  return (
    <label className="block text-[12px] text-white/55">
      <span className="mb-1.5 flex justify-between gap-2"><span>{label}</span><b style={{ color }}>{value}</b></span>
      <input type="range" min={min} max={max} step={step} value={v} onChange={(e) => onChange(Number(e.target.value))} className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/10" style={{ accentColor: color }} />
    </label>
  );
}
function Bar({ label, used, cap, unit }: { label: string; used: number; cap: number; unit: string }) {
  const p = used / cap;
  const c = p > 1 ? RED : p > 0.9 ? AMBER : GREEN;
  return (
    <div>
      <div className="mb-1 flex justify-between text-[11.5px] text-white/50"><span>{label}</span><span className="tabular-nums" style={{ color: c }}>{f0(used)} / {f0(cap)} {unit}</span></div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.07]"><div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, p * 100)}%`, background: c }} /></div>
    </div>
  );
}
function Stat({ label, value, sub, color }: { label: string; value: string; sub: string; color: string }) {
  return (
    <div className="ld-card rounded-2xl px-3.5 py-3">
      <p className="text-[10.5px] font-semibold uppercase tracking-wider text-white/35">{label}</p>
      <p className="ld-heading mt-1 text-[1.3rem] font-bold leading-none" style={{ color }}>{value}</p>
      <p className="mt-1.5 text-[10.5px] text-white/35">{sub}</p>
    </div>
  );
}
const Mini = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-xl bg-white/[0.04] px-2 py-2 text-center"><p className="text-[10px] uppercase tracking-wider text-white/35">{label}</p><p className="mt-1 text-[13px] font-bold">{value}</p></div>
);
function Stars({ n }: { n: number }) {
  return <span className="flex gap-0.5">{[1, 2, 3].map((i) => <Star key={i} size={12} className={i <= n ? "text-[#FBBF24]" : "text-white/15"} fill={i <= n ? "currentColor" : "none"} />)}</span>;
}
const Li = ({ children }: { children: React.ReactNode }) => <li className="flex gap-2.5"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: GOLD }} /><span>{children}</span></li>;

/* ───────── giriş ───────── */

function Intro({ lb, progress, scenId, onPick, onLb }: { lb: LbRow[]; progress: GameProgress; scenId: string; onPick: (id: string) => void; onLb: (id: string) => void }) {
  return (
    <div className="ld-page relative min-h-[calc(100dvh-4rem)] overflow-hidden pb-20">
      <div className="ld-aurora pointer-events-none absolute inset-x-0 top-0 h-[460px] opacity-70" />
      <div className="relative mx-auto max-w-[980px] px-5 pt-10">
        <Link href="/game" className="mb-6 inline-flex items-center gap-1.5 text-[13px] text-white/45 transition hover:text-white"><ArrowLeft size={15} /> Oyunlar</Link>
        <p className="ld-eyebrow mb-3" style={{ ["--ld-accent" as string]: GOLD }}>Production oyunu</p>
        <h1 className="text-[clamp(2rem,4.6vw,3rem)] font-bold leading-[1.08]">Hasilat Komandiri</h1>
        <p className="mt-4 max-w-[640px] text-[15.5px] leading-relaxed text-white/55">
          6 quyulu dəniz platformasının 30 günlük istismarını idarə et. Hər quyunun choke-unu və qaz-lift qazını tənzimlə, qurğu limitlərini aşma, nasazlıqlara tez cavab ver. Məqsəd: maksimum mənfəət.
        </p>
        <div className="mt-8 grid gap-4 md:grid-cols-[1.2fr_1fr]">
          <div className="ld-card rounded-3xl p-6">
            <p className="mb-3 text-[13px] font-bold text-white/70">Nələri bilməlisən</p>
            <ul className="space-y-3 text-[13.5px] leading-relaxed text-white/55">
              <Li><b className="text-white/80">Nodal analiz:</b> quyunun debiti laydan gələn axının (IPR) boru xəttinin tələbi (VLP) ilə kəsişdiyi nöqtədədir. Hər dəyişiklik əyriləri hərəkət etdirir.</Li>
              <Li><b className="text-white/80">Qaz-lift:</b> qaz sütunu yüngülləşdirir və debiti artırır. Çox qaz isə sürtünməni artırıb faydanı azaldır, üstəlik kompressor gücü məhduddur.</Li>
              <Li><b className="text-white/80">Su payı artır:</b> su sütunu ağırlaşdırır. Debit düşəndə quyu boğula bilər (liquid loading).</Li>
              <Li><b className="text-white/80">Qurğu limitləri:</b> maye, su və qaz limitləri var. Aşanda cərimə (artıq su, yandırılan qaz) ödəyirsən.</Li>
              <Li><b className="text-white/80">Hadisələr:</b> su basması, kompressor nasazlığı, boğulma, su təmizləmə problemi. Bunlar hər oyunda fərqli günlərdə olur.</Li>
            </ul>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link href="/learn/production/nodal-analysis" className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#FBBF24] hover:underline"><BookOpen size={13} /> Nodal analiz</Link>
              <Link href="/learn/production/gas-lift" className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#FBBF24] hover:underline"><BookOpen size={13} /> Qaz-lift</Link>
            </div>
          </div>
          <div className="space-y-4">
            <div className="ld-card rounded-3xl p-6">
              <p className="mb-3 text-[13px] font-bold text-white/70">Xal necə hesablanır</p>
              <ul className="space-y-2 text-[13px] text-white/55">
                <Li>Mənfəət: heç nə etməyən baza ilə avtopilot arasında (650)</Li>
                <Li>İstismar vaxtı, yəni quyuların işləmə payı (200)</Li>
                <Li>Qaz yandırma və artıq su cəriməsi olmaması (150)</Li>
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
        <div className="mt-10"><ScenarioPicker scenarios={SCENARIOS} progress={progress} accent={GOLD} onStart={onPick} /></div>
      </div>
    </div>
  );
}

/* ───────── nəticə ───────── */

function ResultView({ sim, base, opt, lb, saveState, onSave, prev, onSame, onNew, onMenu, onNext }: { sim: ProdSim; base: number; opt: number; lb: LbRow[]; saveState: "idle" | "saving" | "saved" | "error" | "login"; onSave: (s: number, st: number) => void; prev?: Attempt; onSame: () => void; onNew: () => void; onMenu: () => void; onNext: (id: string) => void }) {
  const r = useMemo(() => scoreGame(sim, base, opt), [sim, base, opt]);
  const sc = SCENARIOS.find((x) => x.id === sim.scenId) ?? SCENARIOS[1];
  const nextSc = SCENARIOS[(SCENARIOS.indexOf(sc) + 1) % SCENARIOS.length];
  const lessons: string[] = [];
  const neverLift = sim.wells.every((w) => w.lift === 0);
  const worstDown = [...sim.wells].sort((a, b) => b.downDays - a.downDays)[0];
  if (sim.uptime < 0.9 && worstDown.downDays > 2) lessons.push(`${worstDown.name} quyusu ${worstDown.downDays} gün dayandı. Boğulan quyunu tez restart et və əvvəlcə qaz-lift ver.`);
  if (sim.cumFlared > 500) lessons.push(`${f0(sim.cumFlared)} Mscf qaz yandırıldı. Kompressor nasazlığında qaz-lift və hasilatı dərhal azaltmaq lazımdır.`);
  if (sim.cumDischarge > 200) lessons.push(`Su limiti aşıldı (${f0(sim.cumDischarge)} bbl artıq su). Yüksək su payı olan quyuların choke-unu bağlamaq neft itkisini minimuma endirir.`);
  if (neverLift) lessons.push("Qaz-liftdən istifadə etmədin. Kompressor gücü varsa, aşağı su payı olan və yüksək PI-li quyulara lift vermək mənfəəti artırır.");
  if (r.score > 0 && sim.cum < base) lessons.push("Mənfəət heç nə etməyən baza ssenaridən aşağı oldu. Choke-ları tam açıb limitləri izləmək daha sərfəli idi.");
  if (lessons.length === 0) lessons.push("Yaxşı idarə etdin: quyuları işlək saxladın və limitləri aşmadın.");
  return (
    <div className="ld-page relative min-h-[calc(100dvh-4rem)] overflow-hidden pb-20">
      <div className="ld-aurora pointer-events-none absolute inset-x-0 top-0 h-[420px] opacity-60" />
      <div className="relative mx-auto max-w-[960px] px-5 pt-10">
        <p className="ld-eyebrow mb-3" style={{ ["--ld-accent" as string]: GREEN }}>30 gün tamamlandı</p>
        <h1 className="text-[clamp(1.8rem,4vw,2.6rem)] font-bold leading-tight">Mənfəət: {f1(sim.cum / 1000)} M$</h1>
        <p className="mt-3 max-w-[640px] text-[15px] leading-relaxed text-white/55">Baza ssenari {f1(base / 1000)} M$, avtopilot {f1(opt / 1000)} M$ qazandı. Cəmi {f0(sim.cumOil)} stb neft hasil etdin, uptime {f0(sim.uptime * 100)}%.</p>
        <div className="mt-7 grid gap-4 md:grid-cols-2">
          <div className="ld-glass rounded-3xl p-6">
            <div className="flex items-end justify-between">
              <div><p className="text-[12px] uppercase tracking-wider text-white/35">Xal</p><p className="ld-heading text-[3rem] font-bold leading-none text-[#FF6B2B]">{r.score}</p></div>
              <div className="flex gap-1">{[1, 2, 3].map((i) => <Star key={i} size={26} className={i <= r.stars ? "text-[#FBBF24]" : "text-white/15"} fill={i <= r.stars ? "currentColor" : "none"} />)}</div>
            </div>
            <CompareLine prev={prev} score={r.score} />
            <div className="mt-5 space-y-3">
              {r.parts.map((p) => (
                <div key={p.label}>
                  <div className="mb-1 flex justify-between gap-2 text-[12px] text-white/50"><span>{p.label}</span><span className="tabular-nums">{p.value}/{p.max}</span></div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.07]"><div className="h-full rounded-full bg-[#FBBF24]" style={{ width: `${(p.value / p.max) * 100}%` }} /></div>
                </div>
              ))}
            </div>
          </div>
          <div className="ld-card rounded-3xl p-6">
            <p className="mb-3 text-[13px] font-bold text-white/70">Nələr baş verdi</p>
            <ul className="space-y-2.5 text-[13px] leading-relaxed text-white/60">{lessons.map((l, i) => <li key={i} className="flex gap-2.5"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#FBBF24]" /><span>{l}</span></li>)}</ul>
            <p className="mb-2 mt-4 text-[12px] font-bold uppercase tracking-wider text-white/40">Növbəti cəhd üçün</p>
            <ul className="space-y-2 text-[13px] leading-relaxed text-white/60">{sc.tips.map((t) => <li key={t} className="flex gap-2.5"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#FBBF24]" /><span>{t}</span></li>)}</ul>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-white/[0.07] pt-3">
              {[["/learn/production/nodal-analysis", "Nodal analiz"], ["/learn/production/gas-lift", "Qaz-lift"], ["/learn/production/flow-assurance", "Flow assurance"]].map(([h, l]) => (
                <Link key={h} href={h} className="rounded-full border border-[#FBBF24]/30 bg-[#FBBF24]/[0.06] px-3 py-1 text-[12px] font-medium text-[#FBBF24] hover:bg-[#FBBF24]/15">{l}</Link>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-4"><ProfitChart log={sim.log} /></div>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button onClick={onSame} className="ld-btn ld-btn-primary px-6 py-3 text-[14px]"><RotateCcw size={15} /> Eyni platformada yenidən</button>
          <button onClick={onNew} className="ld-btn ld-btn-ghost px-5 py-3 text-[14px] !font-semibold">Yeni platforma</button>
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

function advice(sim: ProdSim): string {
  const loaded = sim.wells.find((w) => w.state === "loaded");
  if (loaded) return `${loaded.name} boğulub. Qaz-lift ver (nodal qrafikdə VLP aşağı düşür) və Restart et. Debit çox aşağıdırsa choke-u da aç.`;
  const t = sim.totals();
  if (t.water > sim.waterCapNow) return "Su limiti aşılıb. Su payı ən yüksək quyunun choke-unu azalt: o, ən az neft verib ən çox su çıxarır.";
  if (t.gas > sim.gasCapNow) return "Qaz limiti aşılıb və artıq qaz yandırılır. Ən az faydalı quyunun qaz-liftini kəs.";
  const idle = sim.wells.filter((w) => w.state === "flowing" && w.lift === 0).map((w) => ({ w, g: liftGain(w) })).sort((a, b) => b.g - a.g)[0];
  if (idle && idle.g > 3 && sim.gasCapNow - t.gas > 300) return `${idle.w.name} quyusunda qaz-lift ${f1(idle.g)} stb/d əlavə neft verə bilər, kompressorda yer var.`;
  if (sim.wells.some((w) => w.choke < 0.5 && w.state === "flowing")) return "Bəzi quyularda choke aşağıdır: boru xəttində basqı artır və debit düşür. Qurğu limiti yoxdursa choke-u aç.";
  return SCENARIOS.find((x) => x.id === sim.scenId)?.tips[0] ?? "Nodal qrafikdə kəsişmə nöqtəsini izlə.";
}
