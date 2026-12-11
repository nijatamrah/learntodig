"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle, ArrowLeft, ArrowRight, BookOpen, Check, ChevronsRight, Gauge, Layers, Pause, Play, RotateCcw, Shield, Star, Trophy, Wrench, X,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import ScenarioPicker, { CompareLine } from "@/components/games/ScenarioPicker";
import { track } from "@/lib/analytics";
import { loadProgress, recordAttempt, type Attempt, type GameProgress } from "@/lib/games/progress";
import {
  BITS, FORMATIONS, MAX_CASINGS, SCENARIOS, applyDrillScenario, PROD_CASING_COST, WELL, canSetCasing, casingCost, circulate, completeWell, computeRop, fixLoss, formationAt,
  fracLimit, freePipe, initialState, killWell, lastShoe, poreAt, prognosisPoreAt, scoreOf, setCasing, setControls, sidpp, step, toFt, tripBit,
  tripTime, type BitType, type GameState,
} from "@/lib/games/drilling/engine";

/* ───────── ölçülər ───────── */

const TOP = 62; // səth üstü hissə (rig)
const H = 470; // quyu hissəsi hündürlüyü
const yOf = (d: number) => TOP + (d / WELL.td) * H;
const PX_MIN = 8;
const PX_MAX = 16;

const ORANGE = "#FF6B2B";
const CYAN = "#00D4FF";
const GREEN = "#34D399";
const RED = "#F87171";
const AMBER = "#FBBF24";

interface LbRow { full_name: string; score: number; stars: number }

type Screen = "intro" | "brief" | "play" | "result";

export default function DrillingGame() {
  const supabase = useMemo(() => createClient(), []);
  const [screen, setScreen] = useState<Screen>("intro");
  const [g, setG] = useState<GameState>(() => initialState());
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [showTrip, setShowTrip] = useState(false);
  const [showCasing, setShowCasing] = useState(false);
  const [lb, setLb] = useState<LbRow[]>([]);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error" | "login">("idle");

  const [scenId, setScenId] = useState("standard");
  const [progress, setProgress] = useState<GameProgress>({});
  const [prev, setPrev] = useState<Attempt | undefined>(undefined);
  useEffect(() => { setProgress(loadProgress("drilling")); }, []);

  const loadLb = useCallback(async (sc: string = scenId) => {
    let q = supabase.from("game_runs").select("full_name, score, stars").eq("game", "drilling");
    q = q.eq("scenario", sc);
    const { data } = await q.order("score", { ascending: false }).limit(10);
    setLb((data as LbRow[] | null) ?? []);
  }, [supabase, scenId]);
  useEffect(() => { loadLb(scenId); }, [loadLb, scenId]);

  /* zaman döngüsü */
  useEffect(() => {
    if (screen !== "play" || !running || g.pending || g.status !== "running") return;
    const id = setInterval(() => setG((p) => step(p)), 850 / speed);
    return () => clearInterval(id);
  }, [screen, running, g.pending, g.status, speed]);

  /* oyun bitəndə nəticə ekranı */
  useEffect(() => {
    if (screen === "play" && g.status !== "running") {
      setRunning(false);
      const t = setTimeout(() => {
        const r = scoreOf(g);
        setPrev(recordAttempt("drilling", scenId, r.score, r.stars));
        track("game_finish", "drilling", scenId, { score: r.score, stars: r.stars, won: g.status === "won" });
        setProgress(loadProgress("drilling"));
        setScreen("result");
      }, 1100);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, g.status]);

  const pick = (id: string) => {
    applyDrillScenario(id);
    setScenId(id);
    setScreen("brief");
  };

  const start = (seed?: number) => {
    applyDrillScenario(scenId);
    track("game_start", "drilling", scenId);
    setG(initialState(seed));
    setSaveState("idle");
    setRunning(false);
    setSpeed(1);
    setScreen("play");
  };

  const result = useMemo(() => scoreOf(g), [g]);

  async function save() {
    setSaveState("saving");
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSaveState("login"); return; }
    const { error } = await supabase.rpc("submit_game_score", {
      p_game: "drilling",
      p_score: result.score,
      p_stars: result.stars,
      p_stats: { scenario: scenId, hours: Math.round(g.hours), spend: Math.round(g.spend), ...g.counts },
    });
    if (error) { setSaveState("error"); return; }
    setSaveState("saved");
    loadLb();
  }

  if (screen === "intro") return <Intro lb={lb} progress={progress} scenId={scenId} onPick={pick} onLb={(id) => { setScenId(id); loadLb(id); }} />;
  if (screen === "brief") return <Brief lb={lb} scenId={scenId} onStart={() => start()} onBack={() => setScreen("intro")} />;
  if (screen === "result") return <ResultView g={g} result={result} lb={lb} saveState={saveState} onSave={save} scenId={scenId} prev={prev} onSame={() => start(g.startSeed)} onMenu={() => setScreen("intro")} onNext={(id) => pick(id)} />;

  /* ───────── oyun ekranı ───────── */
  const pore = poreAt(g.depth);
  const frac = fracLimit(g);
  const gasAhead = prognosisPoreAt(Math.min(WELL.td, g.depth + 80)) + (formationAt(g.depth + 80).surprise) - g.mw;
  const gasWarn = gasAhead > -0.6 && g.depth > 0 && g.depth < WELL.td;
  const inWindow = g.mw >= pore && g.mw <= frac - 0.05;
  const rop = g.lastRop || computeRop(g);
  const cs = canSetCasing(g);
  const budgetPct = Math.min(100, (g.spend / WELL.afe) * 100);
  const timePct = Math.min(100, (g.hours / WELL.deadline) * 100);
  const f = formationAt(g.depth);

  return (
    <div className="ld-page relative min-h-[calc(100dvh-4rem)] pb-16">
      <div className="mx-auto max-w-[1180px] px-4 pt-5">
        {/* üst panel */}
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Link href="/game" className="flex items-center gap-1.5 text-[13px] text-white/45 transition hover:text-white"><ArrowLeft size={15} /> Oyunlar</Link>
          <h1 className="ld-heading text-[1.15rem] font-bold">Qazma Ustası</h1>
          <span className="rounded-full border border-white/10 px-2.5 py-1 text-[11.5px] text-white/50">{f.name}</span>
          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={() => setRunning((r) => !r)}
              disabled={!!g.pending || g.status !== "running"}
              className={`ld-btn flex items-center gap-2 px-5 py-2.5 text-[13.5px] disabled:opacity-40 ${running ? "ld-btn-ghost !font-semibold" : "ld-btn-primary"}`}
            >
              {running ? <><Pause size={15} /> Dayan</> : <><Play size={15} /> Qaz</>}
            </button>
            <button onClick={() => setG((p) => step(p))} disabled={running || !!g.pending || g.status !== "running"} className="ld-btn ld-btn-ghost flex items-center gap-1.5 px-3.5 py-2.5 text-[13px] !font-semibold disabled:opacity-40" title="1 saat irəli">
              <ChevronsRight size={15} /> 1 saat
            </button>
            <div className="flex overflow-hidden rounded-xl border border-white/10" role="group" aria-label="Sürət">
              {[1, 2, 4].map((x) => (
                <button key={x} onClick={() => setSpeed(x)} aria-pressed={speed === x} className={`px-3 py-2.5 text-[12.5px] font-bold transition ${speed === x ? "bg-white/15 text-white" : "text-white/40 hover:text-white"}`}>{x}x</button>
              ))}
            </div>
          </div>
        </div>

        {/* xəbərdarlıq */}
        <div className="mb-3 min-h-[34px]">
          {g.bitHealth <= 15 && <Banner color={AMBER} icon={<Wrench size={14} />}>Matkab yeyilib ({Math.round(g.bitHealth)}%). Trip planlaşdır.</Banner>}
          {gasWarn && g.bitHealth > 15 && <Banner color={AMBER} icon={<AlertTriangle size={14} />}>Mud log: qaz artımı. Qabaqda təzyiq yüksələ bilər, MW-ni yoxla.</Banner>}
          {!gasWarn && g.holeLoad > 55 && g.bitHealth > 15 && <Banner color={AMBER} icon={<AlertTriangle size={14} />}>Quyu çınqıldan dolur: RPM artır, WOB azalt və ya təmizlə.</Banner>}
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          {/* Vizual */}
          <div className="ld-glass overflow-hidden rounded-3xl p-3 sm:p-4">
            <div className="grid grid-cols-[1.05fr_1fr] gap-2">
              <WellScene g={g} />
              <PressureChart g={g} pore={pore} frac={frac} />
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 px-1 text-[11px] text-white/40">
              <Legend color={RED} label="Çatlama limiti" />
              <Legend color={CYAN} label="Məsamə təzyiqi (ölçülüb)" />
              <Legend color={CYAN} dashed label="Proqnoz" />
              <Legend color={inWindow ? GREEN : RED} label="Sənin MW" />
            </div>
          </div>

          {/* İdarəetmə */}
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2.5">
              <Stat label="Dərinlik" value={`${Math.round(g.depth)} m`} sub={`/ ${WELL.td}`} color={CYAN} />
              <Stat label="ROP" value={`${rop.toFixed(1)}`} sub="m/saat" color={ORANGE} />
              <Stat label="Təzyiq pəncərəsi" value={inWindow ? "Təhlükəsiz" : g.mw < pore ? "Aşağı" : "Yuxarı"} sub={`${pore.toFixed(1)}–${frac.toFixed(1)} ppg`} color={inWindow ? GREEN : RED} small />
            </div>

            <div className="ld-card space-y-4 rounded-2xl p-4">
              <Slider label="WOB (matkab yükü)" unit="klb" min={5} max={45} step={1} value={g.wob} color={ORANGE} onChange={(v) => setG((p) => setControls(p, { wob: v }))} />
              <Slider label="RPM (fırlanma)" unit="rpm" min={40} max={180} step={5} value={g.rpm} color={CYAN} onChange={(v) => setG((p) => setControls(p, { rpm: v }))} />
              <Slider label="MW (məhlul çəkisi)" unit="ppg" min={8.4} max={15.5} step={0.1} value={g.mw} color={inWindow ? GREEN : RED} decimals={1} onChange={(v) => setG((p) => setControls(p, { mw: v }))} />
            </div>

            <div className="ld-card space-y-3 rounded-2xl p-4">
              <Bar label="Matkab vəziyyəti" pct={g.bitHealth} good />
              <Bar label="Quyu çınqıl yükü" pct={g.holeLoad} />
              <div className="grid grid-cols-2 gap-3">
                <Bar label={`Büdcə · ${Math.round(g.spend)}/${WELL.afe} k$`} pct={budgetPct} />
                <Bar label={`Vaxt · ${Math.round(g.hours)}/${WELL.deadline} saat`} pct={timePct} />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <Action icon={<RotateCcw size={16} />} title="Təmizlə" sub="3 saat" disabled={!!g.pending} onClick={() => setG((p) => circulate(p))} />
              <Action icon={<Wrench size={16} />} title="Trip" sub="Matkab dəyiş" disabled={!!g.pending} onClick={() => { setRunning(false); setShowTrip(true); }} />
              <Action icon={<Layers size={16} />} title="Casing" sub={`${g.shoes.length}/${MAX_CASINGS}`} disabled={!!g.pending || !cs.ok} title2={cs.why} onClick={() => { setRunning(false); setShowCasing(true); }} />
            </div>
          </div>
        </div>

        <TraceStrip g={g} />
      </div>

      {/* Dialoqlar */}
      {g.pending === "kick" && <KickDialog g={g} onKill={(mw) => setG((p) => killWell(p, mw))} />}
      {g.pending === "loss" && <LossDialog g={g} onFix={(h) => setG((p) => fixLoss(p, h))} />}
      {g.pending === "stuck" && <StuckDialog g={g} onFree={(h) => setG((p) => freePipe(p, h))} />}
      {g.pending === "td" && <TdDialog g={g} onDone={() => setG((p) => completeWell(p))} />}
      {showTrip && <TripDialog g={g} onClose={() => setShowTrip(false)} onPick={(b) => { setG((p) => tripBit(p, b)); setShowTrip(false); }} />}
      {showCasing && <CasingDialog g={g} onClose={() => setShowCasing(false)} onConfirm={() => { setG((p) => setCasing(p)); setShowCasing(false); }} />}
      {g.status !== "running" && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="ld-pop rounded-2xl border border-white/10 bg-[#0D1220] px-8 py-6 text-center">
            <p className="ld-heading text-[1.3rem] font-bold" style={{ color: g.status === "won" ? GREEN : RED }}>{g.status === "won" ? "Quyu tamamlandı" : "Qazma dayandı"}</p>
            <p className="mt-1 text-[13px] text-white/50">Nəticə hazırlanır...</p>
          </div>
        </div>
      )}
    </div>
  );
}

/* ───────── SVG: quyu kəsimi ───────── */

function WellScene({ g }: { g: GameState }) {
  const W = 250;
  const cx = 125;
  const bitY = yOf(g.depth);
  const holeW = 26;
  const widths = [46, 36];
  const kickOn = g.kick > 0;
  const lossOn = g.loss > 0;
  const dur = `${(130 / g.rpm).toFixed(2)}s`;

  return (
    <svg viewBox={`0 0 ${W} ${TOP + H + 8}`} className="h-auto w-full" role="img" aria-label="Quyunun kəsimi">
      {/* səma */}
      <rect x="0" y="0" width={W} height={TOP} fill="#0b1020" />
      {/* formasiyalar */}
      {FORMATIONS.map((f, i) => {
        const y1 = yOf(f.top);
        const y2 = yOf(FORMATIONS[i + 1]?.top ?? WELL.td);
        return (
          <g key={f.name}>
            <rect x="0" y={y1} width={W} height={y2 - y1} fill={f.color} opacity="0.55" />
            <text x="6" y={y1 + 13} fontSize="9" fill="rgba(255,255,255,0.65)">{f.name}</text>
            <text x="6" y={y1 + 24} fontSize="8" fill="rgba(255,255,255,0.35)">{f.top} m</text>
          </g>
        );
      })}
      {/* TD xətti */}
      <line x1="0" x2={W} y1={yOf(WELL.td)} y2={yOf(WELL.td)} stroke="rgba(255,255,255,0.35)" strokeDasharray="3 3" />
      <text x={W - 6} y={yOf(WELL.td) - 3} fontSize="8" textAnchor="end" fill="rgba(255,255,255,0.5)">TD {WELL.td} m</text>

      {/* kollektor işarəsi */}
      <ellipse cx={cx + 70} cy={yOf(2830)} rx="26" ry="10" fill={ORANGE} opacity="0.25" />

      {/* açıq quyu */}
      <rect x={cx - holeW / 2} y={TOP} width={holeW} height={Math.max(0, bitY - TOP)} fill="#05070e" />
      {/* casing-lər */}
      {g.shoes.map((d, i) => (
        <g key={d}>
          <rect x={cx - widths[i] / 2 - 2} y={TOP} width="3" height={yOf(d) - TOP} fill="#9aa8bd" />
          <rect x={cx + widths[i] / 2 - 1} y={TOP} width="3" height={yOf(d) - TOP} fill="#9aa8bd" />
          <rect x={cx - widths[i] / 2 - 2} y={yOf(d) - 1} width={widths[i] + 5} height="3" fill={GREEN} />
          <text x={cx + widths[i] / 2 + 6} y={yOf(d) + 3} fontSize="8" fill={GREEN}>shoe {d} m</text>
        </g>
      ))}
      {/* çınqıl */}
      {g.holeLoad > 30 && (
        <rect x={cx - holeW / 2 + 2} y={Math.max(TOP, bitY - 60)} width={holeW - 4} height={Math.min(60, bitY - TOP)} fill="#a98550" opacity={Math.min(0.5, g.holeLoad / 200)} />
      )}
      {/* boru */}
      <line x1={cx} x2={cx} y1={TOP - 14} y2={bitY} stroke="#c3cbd8" strokeWidth="3" />
      {/* matkab */}
      <g transform={`translate(${cx} ${bitY})`}>
        <polygon points="-9,0 9,0 6,8 -6,8" fill={g.bitHealth > 15 ? "#e8edf5" : RED}>
          <animateTransform attributeName="transform" type="scale" values="1 1;-1 1;1 1" dur={dur} repeatCount="indefinite" />
        </polygon>
        {kickOn && <circle r={10 + g.kick / 6} cy="2" fill={RED} opacity="0.25"><animate attributeName="opacity" values="0.1;0.4;0.1" dur="0.8s" repeatCount="indefinite" /></circle>}
        {lossOn && <path d="M-16 6 L-26 10 M16 6 L26 10 M-14 12 L-22 18 M14 12 L22 18" stroke={AMBER} strokeWidth="2" strokeLinecap="round" />}
      </g>
      {/* rig */}
      <g>
        <rect x="0" y={TOP - 4} width={W} height="4" fill="#2a3144" />
        <polygon points={`${cx - 28},${TOP - 4} ${cx + 28},${TOP - 4} ${cx + 8},12 ${cx - 8},12`} fill="none" stroke="#7b88a3" strokeWidth="2" />
        <line x1={cx - 20} y1={TOP - 22} x2={cx + 20} y2={TOP - 22} stroke="#7b88a3" />
        <line x1={cx - 14} y1={TOP - 40} x2={cx + 14} y2={TOP - 40} stroke="#7b88a3" />
        <rect x={cx - 11} y="8" width="22" height="8" rx="2" fill="#98a6c2" />
        <rect x={cx + 44} y={TOP - 24} width="30" height="20" rx="3" fill="#1b2236" stroke="#2f3a55" />
        <text x={cx + 59} y={TOP - 10} fontSize="8" textAnchor="middle" fill="rgba(255,255,255,0.45)">Pump</text>
      </g>
      {/* dərinlik şkalası */}
      {[0, 500, 1000, 1500, 2000, 2500, 3000].map((d) => (
        <text key={d} x={W - 4} y={yOf(d) + 3} fontSize="8" textAnchor="end" fill="rgba(255,255,255,0.28)">{d}</text>
      ))}
    </svg>
  );
}

/* ───────── SVG: təzyiq pəncərəsi ───────── */

function PressureChart({ g, pore, frac }: { g: GameState; pore: number; frac: number }) {
  const W = 240;
  const padL = 26;
  const padR = 8;
  const xOf = (p: number) => padL + ((p - PX_MIN) / (PX_MAX - PX_MIN)) * (W - padL - padR);
  const inWin = g.mw >= pore && g.mw <= frac - 0.05;
  const shoeY = yOf(lastShoe(g));

  // pillə şəklində çatlama xətti (formasiya üzrə)
  const fracPath = FORMATIONS.map((f, i) => {
    const y1 = yOf(f.top);
    const y2 = yOf(FORMATIONS[i + 1]?.top ?? WELL.td);
    return `${i === 0 ? "M" : "L"}${xOf(f.frac)} ${y1} L${xOf(f.frac)} ${y2}`;
  }).join(" ");

  // pore: ölçülmüş (dərinliyə qədər) və proqnoz
  const pts = (fn: (d: number) => number, from: number, to: number) => {
    const out: string[] = [];
    for (let d = from; d <= to; d += 25) out.push(`${out.length ? "L" : "M"}${xOf(fn(d)).toFixed(1)} ${yOf(d).toFixed(1)}`);
    return out.join(" ");
  };
  const measuredTo = Math.max(0, Math.min(WELL.td, g.depth));
  const measured = measuredTo > 0 ? pts(poreAt, 0, measuredTo) : "";
  const prognosis = pts(prognosisPoreAt, measuredTo, WELL.td);
  const bitY = yOf(g.depth);

  return (
    <svg viewBox={`0 0 ${W} ${TOP + H + 8}`} className="h-auto w-full" role="img" aria-label="Təzyiq pəncərəsi">
      <rect x="0" y={TOP} width={W} height={H} fill="rgba(255,255,255,0.025)" />
      {/* ppg şəbəkəsi */}
      {[8, 10, 12, 14, 16].map((p) => (
        <g key={p}>
          <line x1={xOf(p)} x2={xOf(p)} y1={TOP} y2={TOP + H} stroke="rgba(255,255,255,0.07)" />
          <text x={xOf(p)} y={TOP - 6} fontSize="9" textAnchor="middle" fill="rgba(255,255,255,0.4)">{p}</text>
        </g>
      ))}
      <text x={W / 2} y={TOP - 22} fontSize="9" textAnchor="middle" fill="rgba(255,255,255,0.35)">Təzyiq, ppg (EMW)</text>

      {/* formasiya üzrə çatlama (solğun) */}
      <path d={fracPath} fill="none" stroke={RED} strokeOpacity="0.28" strokeWidth="1.5" />
      {/* açıq quyu üçün effektiv limit */}
      <line x1={xOf(frac)} x2={xOf(frac)} y1={shoeY} y2={Math.max(shoeY + 2, bitY)} stroke={RED} strokeWidth="2.5" />
      <line x1={xOf(frac)} x2={xOf(frac)} y1={Math.max(bitY, shoeY)} y2={TOP + H} stroke={RED} strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="4 3" />
      {/* casing shoe */}
      {g.shoes.map((d) => (
        <g key={d}>
          <line x1={padL} x2={W - padR} y1={yOf(d)} y2={yOf(d)} stroke={GREEN} strokeOpacity="0.6" strokeDasharray="2 3" />
          <text x={padL + 2} y={yOf(d) - 2} fontSize="8" fill={GREEN}>casing {d} m</text>
        </g>
      ))}
      {/* ölçülmüş və proqnoz */}
      {measured && <path d={measured} fill="none" stroke={CYAN} strokeWidth="2.2" />}
      <path d={prognosis} fill="none" stroke={CYAN} strokeOpacity="0.7" strokeWidth="1.6" strokeDasharray="4 3" />

      {/* MW */}
      <line x1={xOf(g.mw)} x2={xOf(g.mw)} y1={TOP} y2={Math.max(TOP + 2, bitY)} stroke={inWin ? GREEN : RED} strokeWidth="3" />
      <text x={xOf(g.mw)} y={TOP - 10} fontSize="9" fontWeight="700" textAnchor="middle" fill={inWin ? GREEN : RED}>{g.mw.toFixed(1)}</text>
      {/* dibdəki nöqtə */}
      <circle cx={xOf(g.mw)} cy={bitY} r="4.5" fill={inWin ? GREEN : RED} />
      <line x1={padL} x2={W - padR} y1={bitY} y2={bitY} stroke="rgba(255,255,255,0.18)" />
      {/* dərinlik */}
      {[0, 500, 1000, 1500, 2000, 2500, 3000].map((d) => (
        <text key={d} x="2" y={yOf(d) + 3} fontSize="8" fill="rgba(255,255,255,0.28)">{d}</text>
      ))}
    </svg>
  );
}

/* ───────── ROP izi ───────── */

function TraceStrip({ g }: { g: GameState }) {
  const data = g.trace.slice(-120);
  const w = 1000;
  const h = 70;
  const max = Math.max(30, ...data.map((d) => d.rop));
  const pts = data.map((d, i) => `${((i / Math.max(1, data.length - 1)) * w).toFixed(1)},${(h - (d.rop / max) * (h - 6) - 3).toFixed(1)}`).join(" ");
  const last = g.incidents.slice(-4).reverse();
  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-[1.15fr_1fr]">
      <div className="ld-card rounded-2xl p-4">
        <div className="mb-2 flex items-center gap-2 text-[12.5px] font-semibold text-white/60"><Gauge size={14} /> ROP tarixçəsi (m/saat)</div>
        {data.length < 2 ? (
          <p className="py-4 text-center text-[12.5px] text-white/30">Qazmağa başla, qrafik burada çıxacaq.</p>
        ) : (
          <svg viewBox={`0 0 ${w} ${h}`} className="h-[70px] w-full" preserveAspectRatio="none">
            <polyline points={pts} fill="none" stroke={ORANGE} strokeWidth="2" vectorEffect="non-scaling-stroke" />
          </svg>
        )}
      </div>
      <div className="ld-card rounded-2xl p-4">
        <div className="mb-2 flex items-center gap-2 text-[12.5px] font-semibold text-white/60"><Shield size={14} /> Hadisələr</div>
        {last.length === 0 ? (
          <p className="py-4 text-center text-[12.5px] text-white/30">Hələ hadisə yoxdur.</p>
        ) : (
          <ul className="space-y-1.5">
            {last.map((i, k) => (
              <li key={k} className="flex gap-2 text-[12px] leading-snug text-white/60">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: i.type === "info" ? GREEN : i.type === "blowout" ? RED : AMBER }} />
                <span><span className="text-white/35">{i.hour}s · {i.depth} m</span> {i.msg}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/* ───────── kiçik komponentlər ───────── */

function Banner({ color, icon, children }: { color: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 rounded-xl border px-3.5 py-2 text-[12.5px] font-medium" style={{ borderColor: `${color}55`, background: `${color}14`, color }}>{icon}{children}</div>
  );
}
function Legend({ color, label, dashed }: { color: string; label: string; dashed?: boolean }) {
  return <span className="flex items-center gap-1.5"><span className="inline-block h-0 w-5 border-t-2" style={{ borderColor: color, borderStyle: dashed ? "dashed" : "solid" }} />{label}</span>;
}
function Stat({ label, value, sub, color, small }: { label: string; value: string; sub: string; color: string; small?: boolean }) {
  return (
    <div className="ld-card rounded-2xl px-3.5 py-3">
      <p className="text-[10.5px] font-semibold uppercase tracking-wider text-white/35">{label}</p>
      <p className={`ld-heading mt-1 font-bold leading-none ${small ? "text-[1.05rem]" : "text-[1.5rem]"}`} style={{ color }}>{value}</p>
      <p className="mt-1.5 text-[11px] text-white/35">{sub}</p>
    </div>
  );
}
function Slider({ label, unit, min, max, step: st, value, color, onChange, decimals = 0 }: { label: string; unit: string; min: number; max: number; step: number; value: number; color: string; onChange: (v: number) => void; decimals?: number }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center justify-between text-[12.5px]">
        <span className="font-semibold text-white/70">{label}</span>
        <span className="font-bold tabular-nums" style={{ color }}>{value.toFixed(decimals)} <span className="text-[11px] font-medium text-white/35">{unit}</span></span>
      </span>
      <input type="range" min={min} max={max} step={st} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/10" style={{ accentColor: color }} />
    </label>
  );
}
function Bar({ label, pct, good }: { label: string; pct: number; good?: boolean }) {
  const p = Math.max(0, Math.min(100, pct));
  const bad = good ? p < 25 : p > 70;
  const mid = good ? p < 50 : p > 45;
  const c = bad ? RED : mid ? AMBER : GREEN;
  return (
    <div>
      <div className="mb-1 text-[11.5px] text-white/50">{label}</div>
      <div className="h-2 overflow-hidden rounded-full bg-white/[0.07]"><div className="h-full rounded-full transition-all duration-500" style={{ width: `${p}%`, background: c }} /></div>
    </div>
  );
}
function Action({ icon, title, sub, onClick, disabled, title2 }: { icon: React.ReactNode; title: string; sub: string; onClick: () => void; disabled?: boolean; title2?: string }) {
  return (
    <button onClick={onClick} disabled={disabled} title={title2} className="ld-card ld-card-hover flex flex-col items-start gap-1 rounded-2xl p-3.5 text-left disabled:cursor-not-allowed disabled:opacity-40">
      <span className="text-white/70">{icon}</span>
      <span className="text-[13.5px] font-semibold">{title}</span>
      <span className="text-[11px] text-white/40">{sub}</span>
    </button>
  );
}

function Modal({ children, onClose, tone = CYAN, wide }: { children: React.ReactNode; onClose?: () => void; tone?: string; wide?: boolean }) {
  return (
    <div className="ld-pop fixed inset-0 z-[90] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm" onClick={onClose}>
      <div className={`relative w-full ${wide ? "max-w-[560px]" : "max-w-[460px]"} rounded-3xl border bg-[#0D1220] p-6 shadow-2xl`} style={{ borderColor: `${tone}55` }} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        {onClose && <button onClick={onClose} className="absolute right-4 top-4 rounded-full p-2 text-white/40 hover:bg-white/10 hover:text-white" aria-label="Bağla"><X size={17} /></button>}
        {children}
      </div>
    </div>
  );
}
const LessonLink = ({ href, label }: { href: string; label: string }) => (
  <Link href={href} target="_blank" className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#00D4FF] hover:underline"><BookOpen size={13} /> {label}</Link>
);

/* ───────── dialoqlar ───────── */

function KickDialog({ g, onKill }: { g: GameState; onKill: (mw: number) => void }) {
  const pore = poreAt(g.depth);
  const frac = fracLimit(g);
  const psi = Math.round(sidpp(pore, g.mw, g.depth));
  const [km, setKm] = useState(Math.round((g.mw + 0.5) * 10) / 10);
  const [calc, setCalc] = useState(false);
  const tvdFt = toFt(g.depth);
  const formula = g.mw + psi / (0.052 * tvdFt);
  return (
    <Modal tone={RED} wide>
      <p className="ld-eyebrow mb-2 flex items-center gap-2" style={{ ["--ld-accent" as string]: RED }}><AlertTriangle size={14} /> KICK</p>
      <h2 className="text-[1.25rem] font-bold">Quyudan axın başladı</h2>
      <p className="mt-2 text-[13.5px] leading-relaxed text-white/55">Quyunu bağladın. Məhlul çənində artım var: MW ({g.mw.toFixed(1)} ppg) məsamə təzyiqindən aşağıdır. Quyunu öldürmək üçün yeni məhlul çəkisi seç.</p>
      <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
        <Mini label="SIDPP" value={`${psi} psi`} />
        <Mini label="TVD" value={`${Math.round(tvdFt)} ft`} />
        <Mini label="Çatlama limiti" value={`${frac.toFixed(1)} ppg`} />
      </div>
      <p className="mt-4 rounded-xl bg-white/[0.04] px-4 py-3 text-[12.5px] leading-relaxed text-white/60">
        Kill MW = cari MW + SIDPP ÷ (0.052 × TVD)
        {calc ? <span className="mt-1 block font-semibold text-[#7DE8FF]">= {g.mw.toFixed(1)} + {psi} ÷ (0.052 × {Math.round(tvdFt)}) = {formula.toFixed(2)} ppg (+ təhlükəsizlik ehtiyatı 0.2–0.5)</span> : <button onClick={() => setCalc(true)} className="mt-1 block text-[12px] font-semibold text-[#00D4FF] hover:underline">Hesabla</button>}
      </p>
      <label className="mt-4 block">
        <span className="mb-1.5 flex justify-between text-[13px]"><span className="font-semibold text-white/70">Öldürücü MW</span><span className="font-bold text-[#34D399]">{km.toFixed(1)} ppg</span></span>
        <input type="range" min={8.4} max={15.5} step={0.1} value={km} onChange={(e) => setKm(Number(e.target.value))} className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/10" style={{ accentColor: GREEN }} />
      </label>
      <p className="mt-1.5 text-[11.5px] text-white/35">Çox aşağı olsa quyu hələ də axır. Çatlama limitinə çox yaxın olsa formasiya çatlayır. Əməliyyat ~8 saat və ~120 k$ çəkir.</p>
      <button onClick={() => onKill(km)} className="ld-btn ld-btn-primary mt-5 w-full py-3 text-[14px]">Məhlulu dövr et</button>
    </Modal>
  );
}

function LossDialog({ g, onFix }: { g: GameState; onFix: (h: "lcm" | "lower") => void }) {
  const frac = fracLimit(g);
  return (
    <Modal tone={AMBER} wide>
      <p className="ld-eyebrow mb-2 flex items-center gap-2" style={{ ["--ld-accent" as string]: AMBER }}><AlertTriangle size={14} /> Dövriyyə itkisi</p>
      <h2 className="text-[1.25rem] font-bold">Məhlul formasiyaya gedir</h2>
      <p className="mt-2 text-[13.5px] leading-relaxed text-white/55">MW ({g.mw.toFixed(1)} ppg) açıq quyunun çatlama limitindən ({frac.toFixed(1)} ppg) yüksəkdir. Formasiya çatladı.</p>
      <div className="mt-5 space-y-2.5">
        <Choice title="LCM pilli vur" sub="6 saat · 80 k$. MW limitdən çox yüksəkdirsə kömək etməz." onClick={() => onFix("lcm")} />
        <Choice title="MW-ni limitin altına endir" sub="1 saat. Amma MW məsamə təzyiqindən aşağı düşə bilər (kick riski)." onClick={() => onFix("lower")} />
      </div>
      <LessonLink href="/learn/drilling/drilling-fluid" label="Qazma məhlulu dərsi" />
    </Modal>
  );
}

function StuckDialog({ g, onFree }: { g: GameState; onFree: (h: "jar" | "pill") => void }) {
  return (
    <Modal tone={AMBER} wide>
      <p className="ld-eyebrow mb-2 flex items-center gap-2" style={{ ["--ld-accent" as string]: AMBER }}><AlertTriangle size={14} /> Boru ilişdi</p>
      <h2 className="text-[1.25rem] font-bold">Qazma sütunu hərəkət etmir</h2>
      <p className="mt-2 text-[13.5px] leading-relaxed text-white/55">Çınqıl yükü: {Math.round(g.holeLoad)}%. İlişmədən çıxmaq üçün üsul seç.{g.stuckTries > 0 ? " Birinci cəhd alınmadı, ikincidə alınmasa sidetrack lazım olacaq." : ""}</p>
      <div className="mt-5 space-y-2.5">
        <Choice title="Jar ilə vur" sub="6 saat · ~50 k$ · təxminən 60% uğur şansı" onClick={() => onFree("jar")} />
        <Choice title="Spot pill (kimyəvi)" sub="12 saat · ~240 k$ · təxminən 90% uğur şansı" onClick={() => onFree("pill")} />
      </div>
      <LessonLink href="/learn/drilling/drilling-problems" label="Qazma problemləri dərsi" />
    </Modal>
  );
}

function TdDialog({ g, onDone }: { g: GameState; onDone: () => void }) {
  return (
    <Modal tone={GREEN} wide>
      <p className="ld-eyebrow mb-2" style={{ ["--ld-accent" as string]: GREEN }}>TD</p>
      <h2 className="text-[1.25rem] font-bold">Hədəf dərinliyə çatdın: {WELL.td} m</h2>
      <p className="mt-2 text-[13.5px] leading-relaxed text-white/55">Quyunu tamamlamaq üçün production casing endirilməlidir (~20 saat və {PROD_CASING_COST} k$). Hazırda {Math.round(g.spend)} k$ xərclənib, {Math.round(g.hours)} saat keçib.</p>
      <button onClick={onDone} className="ld-btn ld-btn-primary mt-5 w-full py-3 text-[14px]"><Check size={16} /> Production casing endir</button>
    </Modal>
  );
}

function TripDialog({ g, onClose, onPick }: { g: GameState; onClose: () => void; onPick: (b: BitType) => void }) {
  const f = formationAt(g.depth);
  const next = formationAt(Math.min(WELL.td, g.depth + 250));
  const hrs = tripTime(g.depth);
  return (
    <Modal onClose={onClose} wide>
      <h2 className="text-[1.2rem] font-bold">Matkab dəyiş (trip)</h2>
      <p className="mt-1.5 text-[13px] text-white/50">Sürücü sütunu çıxarılıb yenisi salınacaq: ~{hrs.toFixed(0)} saat, ~{Math.round(hrs * WELL.rigRate)} k$ + matkab qiyməti. İndi: <b className="text-white/80">{f.name}</b> (sərtlik {f.hardness}/10). Qabaqda: <b className="text-white/80">{next.name}</b> ({next.hardness}/10).</p>
      <div className="mt-4 space-y-2.5">
        {(Object.keys(BITS) as BitType[]).map((b) => (
          <Choice key={b} title={`${BITS[b].name} · ${BITS[b].cost} k$`} sub={BITS[b].hint} active={g.bit === b} onClick={() => onPick(b)} />
        ))}
      </div>
      <LessonLink href="/learn/drilling/bit-selection-rop" label="Matkab seçimi dərsi" />
    </Modal>
  );
}

function CasingDialog({ g, onClose, onConfirm }: { g: GameState; onClose: () => void; onConfirm: () => void }) {
  const newLimit = formationAt(g.depth).frac;
  const hrs = 6 + g.depth / 200;
  return (
    <Modal onClose={onClose} tone={GREEN} wide>
      <h2 className="text-[1.2rem] font-bold">Casing endir: {Math.round(g.depth)} m</h2>
      <p className="mt-2 text-[13.5px] leading-relaxed text-white/55">
        Shoe {Math.round(g.depth)} m-də qalacaq. Bundan sonra açıq quyunun çatlama limiti <b className="text-white/85">{newLimit.toFixed(1)} ppg</b> olacaq (indi {fracLimit(g).toFixed(1)}). Yuxarıdakı zəif formasiyalar izolə olunur, yüksək MW işlətmək mümkün olur.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2.5 text-center">
        <Mini label="Xərc" value={`${casingCost(g.depth)} k$`} />
        <Mini label="Vaxt" value={`${hrs.toFixed(0)} saat`} />
      </div>
      <p className="mt-3 text-[12px] text-white/35">Qalan casing sayı: {MAX_CASINGS - g.shoes.length}. Diqqət: təzyiqli zonadan əvvəl düşün, çünki ora çatmadan limit kifayət etməyə bilər.</p>
      <div className="mt-5 flex gap-2.5">
        <button onClick={onClose} className="ld-btn ld-btn-ghost flex-1 py-3 text-[14px] !font-semibold">Ləğv et</button>
        <button onClick={onConfirm} className="ld-btn ld-btn-primary flex-1 py-3 text-[14px]">Endir</button>
      </div>
      <LessonLink href="/learn/drilling/casing-design" label="Casing dizaynı dərsi" />
    </Modal>
  );
}

const Mini = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-xl bg-white/[0.04] px-3 py-2.5"><p className="text-[10.5px] uppercase tracking-wider text-white/35">{label}</p><p className="mt-1 text-[14px] font-bold">{value}</p></div>
);
function Choice({ title, sub, onClick, active }: { title: string; sub: string; onClick: () => void; active?: boolean }) {
  return (
    <button onClick={onClick} className={`group flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition hover:bg-white/[0.06] ${active ? "border-[#00D4FF]/50 bg-[#00D4FF]/[0.06]" : "border-white/[0.1] bg-white/[0.02]"}`}>
      <span><span className="block text-[14px] font-semibold">{title}{active && <span className="ml-2 text-[11px] font-medium text-[#00D4FF]">hazırkı</span>}</span><span className="mt-0.5 block text-[12px] text-white/45">{sub}</span></span>
      <ArrowRight size={16} className="shrink-0 text-white/25 transition group-hover:translate-x-0.5 group-hover:text-white/70" />
    </button>
  );
}

/* ───────── giriş ───────── */

function Brief({ lb, scenId, onStart, onBack }: { lb: LbRow[]; scenId: string; onStart: () => void; onBack: () => void }) {
  const sc = SCENARIOS.find((x) => x.id === scenId) ?? SCENARIOS[1];
  return (
    <div className="ld-page relative min-h-[calc(100dvh-4rem)] overflow-hidden pb-20">
      <div className="ld-aurora pointer-events-none absolute inset-x-0 top-0 h-[460px] opacity-70" />
      <div className="relative mx-auto max-w-[980px] px-5 pt-10">
        <button onClick={onBack} className="mb-6 inline-flex items-center gap-1.5 text-[13px] text-white/45 transition hover:text-white"><ArrowLeft size={15} /> Ssenarilər</button>
        <p className="ld-eyebrow mb-3">Qazmadan əvvəl brifinq</p>
        <h1 className="text-[clamp(2rem,4.6vw,3rem)] font-bold leading-[1.08]">{sc.title}</h1>
        <p className="mt-4 max-w-[620px] text-[15.5px] leading-relaxed text-white/55">
          {sc.summary} Hədəf {WELL.td} m, büdcə {WELL.afe} k$, vaxt {WELL.deadline} saat.
        </p>

        <div className="mt-8 grid gap-4 md:grid-cols-[1.2fr_1fr]">
          <div className="ld-glass rounded-3xl p-5">
            <p className="mb-3 text-[13px] font-bold text-white/70">Geoloji proqnoz</p>
            <table className="w-full text-left text-[12.5px]">
              <thead><tr className="text-white/35"><th className="py-1.5 font-medium">Formasiya</th><th className="font-medium">Dərinlik</th><th className="font-medium">Sərtlik</th><th className="font-medium">Məsamə</th><th className="font-medium">Çatlama</th></tr></thead>
              <tbody className="[&_td]:py-2">
                {FORMATIONS.map((f, i) => (
                  <tr key={f.name} className="border-t border-white/[0.06]">
                    <td><span className="mr-2 inline-block h-2.5 w-2.5 rounded-sm" style={{ background: f.color }} />{f.name}</td>
                    <td className="text-white/60">{f.top}–{FORMATIONS[i + 1]?.top ?? WELL.td}</td>
                    <td className="text-white/60">{f.hardness}/10</td>
                    <td className="text-white/60">{f.pore.toFixed(1)}</td>
                    <td className="text-white/60">{f.frac.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-[11.5px] leading-relaxed text-white/35">Təzyiqlər ppg ilə verilib. Proqnoz dəqiq deyil: bəzi zonalarda faktiki təzyiq fərqli ola bilər. Mud log qaz artımını göstərəndə ehtiyatlı ol.</p>
          </div>
          <div className="space-y-4">
            <div className="ld-card rounded-3xl p-5">
              <p className="mb-3 text-[13px] font-bold text-white/70">Qaydalar</p>
              <ul className="space-y-2.5 text-[13px] leading-relaxed text-white/55">
                <Rule>MW <b className="text-white/80">məsamə təzyiqindən yuxarı</b>, <b className="text-white/80">çatlama limitindən aşağı</b> olmalıdır.</Rule>
                <Rule>Casing çatlama limitini artırır, amma bahalıdır (maks. {MAX_CASINGS}).</Rule>
                <Rule>Yüksək WOB və aşağı RPM sürəti artırır, amma quyunu çınqılla doldurur.</Rule>
                <Rule>Hər formasiyaya uyğun matkab seç. Trip vaxt və pul aparır.</Rule>
              </ul>
            </div>
            <div className="ld-card rounded-3xl p-5">
              <p className="mb-3 flex items-center gap-2 text-[13px] font-bold text-white/70"><Trophy size={14} className="text-[#FBBF24]" /> Liderlər</p>
              {lb.length === 0 ? <p className="text-[12.5px] text-white/35">Hələ nəticə yoxdur.</p> : (
                <ol className="space-y-1.5 text-[13px]">
                  {lb.slice(0, 5).map((r, i) => (
                    <li key={i} className="flex items-center gap-2"><span className="w-5 text-white/35">{i + 1}</span><span className="flex-1 truncate">{r.full_name}</span><Stars n={r.stars} /><span className="w-10 text-right font-bold text-[#FF6B2B]">{r.score}</span></li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </div>
        <div className="ld-card mt-4 rounded-3xl p-5">
          <p className="mb-2 text-[13px] font-bold text-white/70">Bu ssenarida diqqət et</p>
          <ul className="space-y-2 text-[13px] leading-relaxed text-white/55">{sc.tips.map((t) => <Rule key={t}>{t}</Rule>)}</ul>
        </div>
        <button onClick={onStart} className="ld-btn ld-btn-primary mt-8 px-8 py-4 text-[15px]">Qazmağa başla <ArrowRight size={17} /></button>
      </div>
    </div>
  );
}
const Rule = ({ children }: { children: React.ReactNode }) => <li className="flex gap-2.5"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF6B2B]" /><span>{children}</span></li>;
function Stars({ n }: { n: number }) {
  return <span className="flex gap-0.5">{[1, 2, 3].map((i) => <Star key={i} size={12} className={i <= n ? "text-[#FBBF24]" : "text-white/15"} fill={i <= n ? "currentColor" : "none"} />)}</span>;
}

/* ───────── nəticə ───────── */

function ResultView({ g, result, lb, saveState, onSave, scenId, prev, onSame, onMenu, onNext }: { g: GameState; result: ReturnType<typeof scoreOf>; lb: LbRow[]; saveState: "idle" | "saving" | "saved" | "error" | "login"; onSave: () => void; scenId: string; prev?: Attempt; onSame: () => void; onMenu: () => void; onNext: (id: string) => void }) {
  const sc = SCENARIOS.find((x) => x.id === scenId) ?? SCENARIOS[1];
  const nextSc = SCENARIOS[(SCENARIOS.indexOf(sc) + 1) % SCENARIOS.length];
  const won = g.status === "won";
  const lessons = Array.from(new Map(g.incidents.filter((i) => i.lesson).map((i) => [i.lesson!.href, i.lesson!])).values());
  return (
    <div className="ld-page relative min-h-[calc(100dvh-4rem)] overflow-hidden pb-20">
      <div className="ld-aurora pointer-events-none absolute inset-x-0 top-0 h-[420px] opacity-60" />
      <div className="relative mx-auto max-w-[900px] px-5 pt-10">
        <p className="ld-eyebrow mb-3" style={{ ["--ld-accent" as string]: won ? GREEN : RED }}>{won ? "Quyu tamamlandı" : "Qazma dayandı"}</p>
        <h1 className="text-[clamp(1.8rem,4vw,2.6rem)] font-bold leading-tight">{won ? "Təbrik edirəm, quyu hazırdır" : "Bu dəfə alınmadı"}</h1>
        <p className="mt-3 max-w-[620px] text-[15px] text-white/55">{g.endReason}</p>

        <div className="mt-7 grid gap-4 md:grid-cols-[1fr_1fr]">
          <div className="ld-glass rounded-3xl p-6">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-[12px] uppercase tracking-wider text-white/35">Xal</p>
                <p className="ld-heading text-[3rem] font-bold leading-none text-[#FF6B2B]">{result.score}</p>
              </div>
              <div className="flex gap-1">{[1, 2, 3].map((i) => <Star key={i} size={26} className={won && i <= result.stars ? "text-[#FBBF24]" : "text-white/15"} fill={won && i <= result.stars ? "currentColor" : "none"} />)}</div>
            </div>
            <CompareLine prev={prev} score={result.score} />
            <div className="mt-5 space-y-3">
              {result.parts.map((p) => (
                <div key={p.label}>
                  <div className="mb-1 flex justify-between text-[12px] text-white/50"><span>{p.label}</span><span className="tabular-nums">{p.value}/{p.max}</span></div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.07]"><div className="h-full rounded-full bg-[#00D4FF]" style={{ width: `${(p.value / p.max) * 100}%` }} /></div>
                </div>
              ))}
            </div>
            <div className="mt-5 grid grid-cols-3 gap-2 text-center text-[12px]">
              <Mini label="Dərinlik" value={`${Math.round(g.depth)} m`} />
              <Mini label="Vaxt" value={`${Math.round(g.hours)} s`} />
              <Mini label="Xərc" value={`${Math.round(g.spend)} k$`} />
            </div>
          </div>

          <div className="ld-card rounded-3xl p-6">
            <p className="mb-3 text-[13px] font-bold text-white/70">Qərarlar və hadisələr</p>
            {g.incidents.length === 0 ? <p className="text-[13px] text-white/35">Heç bir hadisə qeydə alınmayıb.</p> : (
              <ul className="ld-scroll max-h-[260px] space-y-2 overflow-y-auto pr-1">
                {g.incidents.map((i, k) => (
                  <li key={k} className="flex gap-2 text-[12.5px] leading-snug text-white/60">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: i.type === "info" ? GREEN : i.type === "blowout" ? RED : AMBER }} />
                    <span><span className="text-white/35">{i.hour}s · {i.depth} m</span> {i.msg}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mb-2 mt-4 text-[12px] font-bold uppercase tracking-wider text-white/40">Növbəti cəhd üçün</p>
            <ul className="space-y-2 text-[13px] leading-relaxed text-white/60">{sc.tips.map((t) => <li key={t} className="flex gap-2.5"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#00D4FF]" /><span>{t}</span></li>)}</ul>
            {lessons.length > 0 && (
              <div className="mt-4 border-t border-white/[0.07] pt-3">
                <p className="mb-1.5 text-[12px] text-white/40">Bunları təkrar et:</p>
                <div className="flex flex-wrap gap-2">{lessons.map((l) => <Link key={l.href} href={l.href} className="rounded-full border border-[#00D4FF]/30 bg-[#00D4FF]/[0.06] px-3 py-1 text-[12px] font-medium text-[#00D4FF] hover:bg-[#00D4FF]/15">{l.label}</Link>)}</div>
              </div>
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button onClick={onSame} className="ld-btn ld-btn-primary px-6 py-3 text-[14px]"><RotateCcw size={15} /> Eyni quyunu yenidən</button>
          <button onClick={() => onNext(nextSc.id)} className="ld-btn ld-btn-ghost px-5 py-3 text-[14px] !font-semibold">Növbəti: {nextSc.title}</button>
          {won && saveState !== "saved" && (
            <button onClick={onSave} disabled={saveState === "saving"} className="ld-btn ld-btn-ghost px-6 py-3 text-[14px] !font-semibold disabled:opacity-60"><Trophy size={15} /> {saveState === "saving" ? "Göndərilir..." : "Liderbordda saxla"}</button>
          )}
          {saveState === "saved" && <span className="flex items-center gap-1.5 text-[13px] text-[#34D399]"><Check size={15} /> Nəticə saxlanıldı</span>}
          {saveState === "login" && <span className="text-[13px] text-[#FBBF24]">Nəticəni saxlamaq üçün <Link href="/login" className="underline">daxil ol</Link>.</span>}
          {saveState === "error" && <span className="text-[13px] text-[#F87171]">Göndərilmədi. Bir az sonra yenidən cəhd et.</span>}
          <button onClick={onMenu} className="ml-auto text-[13px] text-white/45 hover:text-white">Ssenarilər</button>
        </div>

        {lb.length > 0 && (
          <div className="ld-card mt-8 rounded-3xl p-6">
            <p className="mb-3 flex items-center gap-2 text-[13px] font-bold text-white/70"><Trophy size={14} className="text-[#FBBF24]" /> Liderlər</p>
            <ol className="space-y-2 text-[13.5px]">
              {lb.map((r, i) => (
                <li key={i} className="flex items-center gap-3"><span className="w-5 text-white/35">{i + 1}</span><span className="flex-1 truncate">{r.full_name}</span><Stars n={r.stars} /><span className="w-12 text-right font-bold text-[#FF6B2B]">{r.score}</span></li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}


/* ───────── ssenari seçimi ───────── */

function Intro({ lb, progress, scenId, onPick, onLb }: { lb: LbRow[]; progress: GameProgress; scenId: string; onPick: (id: string) => void; onLb: (id: string) => void }) {
  return (
    <div className="ld-page relative min-h-[calc(100dvh-4rem)] overflow-hidden pb-20">
      <div className="ld-aurora pointer-events-none absolute inset-x-0 top-0 h-[460px] opacity-70" />
      <div className="relative mx-auto max-w-[980px] px-5 pt-10">
        <Link href="/game" className="mb-6 inline-flex items-center gap-1.5 text-[13px] text-white/45 transition hover:text-white"><ArrowLeft size={15} /> Oyunlar</Link>
        <p className="ld-eyebrow mb-3">Qazma oyunu</p>
        <h1 className="text-[clamp(2rem,4.6vw,3rem)] font-bold leading-[1.08]">Qazma Ustası</h1>
        <p className="mt-4 max-w-[640px] text-[15.5px] leading-relaxed text-white/55">
          Quyunu hədəf dərinliyə qədər qaz. WOB, RPM və məhlul çəkisini idarə et, düzgün anda casing endir, kick və ilişmə kimi problemləri həll et. Ssenarilər geologiya və çətinlik baxımından fərqlənir. Eyni ssenarini təkrar oynasan, geologiyanı artıq tanıyıb daha yaxşı qərar verəcəksən.
        </p>
        <div className="mt-8"><ScenarioPicker scenarios={SCENARIOS} progress={progress} accent={ORANGE} onStart={onPick} /></div>
        <div className="ld-card mt-6 rounded-3xl p-5">
          <p className="mb-2 flex items-center gap-2 text-[13px] font-bold text-white/70"><Trophy size={14} className="text-[#FBBF24]" /> Liderlər</p>
          <div className="mb-3 flex flex-wrap gap-1.5">{SCENARIOS.map((x) => <button key={x.id} onClick={() => onLb(x.id)} aria-pressed={scenId === x.id} className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${scenId === x.id ? "border-white/40 bg-white/12 text-white" : "border-white/10 text-white/45 hover:text-white"}`}>{x.title}</button>)}</div>
          {lb.length === 0 ? <p className="text-[12.5px] text-white/35">Bu ssenarida hələ nəticə yoxdur.</p> : (
            <ol className="space-y-1.5 text-[13px]">{lb.slice(0, 5).map((r, i) => <li key={i} className="flex items-center gap-2"><span className="w-5 text-white/35">{i + 1}</span><span className="flex-1 truncate">{r.full_name}</span><Stars n={r.stars} /><span className="w-10 text-right font-bold text-[#FF6B2B]">{r.score}</span></li>)}</ol>
          )}
        </div>
      </div>
    </div>
  );
}
