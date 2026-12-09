"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen, Bookmark, Check, CheckCheck, ExternalLink, Link2, MessageSquare, RefreshCw, Search, Share2, TrendingDown, TrendingUp, X,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { GLOSSARY_TERMS, type GlossaryTerm } from "@/lib/glossary-terms";

/* ───────────── tiplər ───────────── */

interface NewsItem {
  title: string;
  titleOriginal: string;
  link: string;
  pubDate: string;
  source: string;
}
interface OilPrice {
  name: string;
  price: number;
  change: number;
  changePct: number;
  spark?: number[];
  estimated?: boolean;
}

/* ───────────── köməkçilər ───────────── */

const SOURCE_STYLES: { match: string; label: string; color: string }[] = [
  { match: "oilprice", label: "OilPrice", color: "#FF6B2B" },
  { match: "rigzone", label: "RigZone", color: "#60A5FA" },
  { match: "eia", label: "EIA", color: "#34D399" },
  { match: "reuters", label: "Reuters", color: "#FBBF24" },
  { match: "ogj", label: "OGJ", color: "#A78BFA" },
  { match: "worldoil", label: "World Oil", color: "#F472B6" },
  { match: "offshore", label: "Offshore Tech", color: "#00D4FF" },
  { match: "energynews", label: "Energy News", color: "#9CA3AF" },
];
function sourceOf(source: string) {
  const s = source.toLowerCase();
  return SOURCE_STYLES.find((x) => s.includes(x.match)) ?? { match: s, label: source, color: "#9CA3AF" };
}

function ageMinutes(dateStr: string): number | null {
  const t = new Date(dateStr).getTime();
  if (isNaN(t)) return null;
  return Math.max(0, Math.floor((Date.now() - t) / 60000));
}
function timeAgo(dateStr: string): string {
  const m = ageMinutes(dateStr);
  if (m === null) return "";
  if (m < 1) return "indicə";
  if (m < 60) return `${m} dəq əvvəl`;
  if (m < 1440) return `${Math.floor(m / 60)} saat əvvəl`;
  return `${Math.floor(m / 1440)} gün əvvəl`;
}

function readLS<T>(key: string, fallback: T): T {
  try {
    const v = window.localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch { return fallback; }
}
function writeLS(key: string, value: unknown) {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* bloklanıb */ }
}

/* ───────────── lüğət terminləri ───────────── */

// Çox qısa və ya adi ingilis sözləri ilə qarışan abreviaturaları xaric edirik
const SKIP_ABBR = new Set(["TD", "MD", "MW", "FIT", "LOT", "DC", "GR", "SP", "RT", "DT", "PE", "PI", "PR", "WI", "WL", "CT", "WC", "NET", "DIP", "HI", "SG", "RF", "Di", "b", "k", "z", "φ", "Nodal", "PERF", "FRAC", "COP", "SIL", "ERP", "PPE", "SO", "So", "Sg", "Sw", "Pb", "Pi", "Pr", "Bo", "Bg", "Bw", "Co", "Rs", "Ro", "Rw", "Pc", "µo"]);
const TERM_MAP = new Map<string, GlossaryTerm>();
for (const t of GLOSSARY_TERMS) {
  if (t.abbr.length >= 3 && !SKIP_ABBR.has(t.abbr) && /^[A-Za-z0-9&-]+$/.test(t.abbr)) TERM_MAP.set(t.abbr, t);
}
const FULL_MAP = new Map<string, GlossaryTerm>();
for (const t of GLOSSARY_TERMS) {
  if (t.full.length >= 8 && /^[A-Za-z ]+$/.test(t.full) && TERM_MAP.has(t.abbr)) FULL_MAP.set(t.full.toLowerCase(), t);
}
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const TERM_RE = new RegExp(
  `\\b(${[...FULL_MAP.keys()].map(esc).join("|")})\\b|\\b(${[...TERM_MAP.keys()].map(esc).join("|")})\\b`,
  "gi"
);

type Seg = { text: string; term?: GlossaryTerm };
const segCache = new Map<string, Seg[]>();
function segmentTitle(title: string): Seg[] {
  const hit = segCache.get(title);
  if (hit) return hit;
  const out: Seg[] = [];
  let last = 0;
  const used = new Set<string>();
  for (const m of title.matchAll(TERM_RE)) {
    const idx = m.index ?? 0;
    const word = m[0];
    let term: GlossaryTerm | undefined;
    if (m[1]) term = FULL_MAP.get(m[1].toLowerCase());
    else if (m[2] && TERM_MAP.has(word)) term = TERM_MAP.get(word); // abreviatura: böyük/kiçik hərf dəqiq
    if (!term || used.has(term.abbr)) continue;
    used.add(term.abbr);
    if (idx > last) out.push({ text: title.slice(last, idx) });
    out.push({ text: word, term });
    last = idx + word.length;
  }
  if (last < title.length) out.push({ text: title.slice(last) });
  segCache.set(title, out);
  return out;
}

/* ───────────── mini-qrafik ───────────── */

function Sparkline({ data, color, w = 120, h = 36 }: { data: number[]; color: string; w?: number; h?: number }) {
  if (data.length < 2) return <div style={{ width: w, height: h }} />;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => [(i / (data.length - 1)) * w, h - 3 - ((v - min) / span) * (h - 6)] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const id = `sp${color.replace("#", "")}${data.length}${Math.round(data[0] * 100)}`;
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity=".28" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L${w} ${h} L0 ${h} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={lx} cy={ly} r="2.6" fill={color} />
    </svg>
  );
}

function PriceCard({ item }: { item: OilPrice }) {
  const up = item.change >= 0;
  const color = up ? "#34D399" : "#F87171";
  return (
    <div className="ld-card min-w-[210px] shrink-0 rounded-2xl p-4">
      <div className="mb-1 flex items-center justify-between">
        <p className="text-[11px] font-bold uppercase tracking-widest text-white/40">{item.name}</p>
        {item.estimated && <span className="rounded bg-white/[0.07] px-1.5 py-0.5 text-[9.5px] text-white/40" title="Brent + təxminən 1.5 USD">təxmini</span>}
      </div>
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="ld-heading text-[1.55rem] font-bold leading-none">${item.price.toFixed(2)}</p>
          <p className="mt-1.5 flex items-center gap-1 text-[11.5px] font-semibold" style={{ color }}>
            {up ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
            {up ? "+" : ""}{item.change.toFixed(2)} ({up ? "+" : ""}{item.changePct.toFixed(2)}%)
          </p>
        </div>
        {item.spark && item.spark.length > 1 && <Sparkline data={item.spark} color={color} w={86} h={38} />}
      </div>
      {item.spark && item.spark.length > 1 && <p className="mt-2 text-[10px] text-white/25">son ~{item.spark.length} iş günü</p>}
    </div>
  );
}

/* ───────────── səhifə ───────────── */

type Saved = Pick<NewsItem, "title" | "link" | "pubDate" | "source">;
const NEW_MINUTES = 180;

export default function NewsPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [items, setItems] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);
  const [prices, setPrices] = useState<OilPrice[]>([]);
  const [pricesLoading, setPricesLoading] = useState(true);

  const [query, setQuery] = useState("");
  const [source, setSource] = useState<string | null>(null);
  const [onlySaved, setOnlySaved] = useState(false);
  const [onlyUnread, setOnlyUnread] = useState(false);

  const [saved, setSaved] = useState<Saved[]>([]);
  const [read, setRead] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  const [shareItem, setShareItem] = useState<Saved | null>(null);
  const [termPop, setTermPop] = useState<{ term: GlossaryTerm; x: number; y: number } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((t: string) => {
    setToast(t);
    setTimeout(() => setToast((c) => (c === t ? null : c)), 2600);
  }, []);

  useEffect(() => {
    setSaved(readLS<Saved[]>("ld-news-saved", []));
    setRead(readLS<string[]>("ld-news-read", []));
    setReady(true);
  }, []);
  useEffect(() => { if (ready) writeLS("ld-news-saved", saved); }, [saved, ready]);
  useEffect(() => { if (ready) writeLS("ld-news-read", read.slice(-400)); }, [read, ready]);

  const loadNews = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const r = await fetch("/api/news");
      if (!r.ok) throw new Error("bad");
      const d = await r.json();
      setItems(Array.isArray(d.items) ? d.items : []);
      setFetchedAt(d.fetchedAt ?? new Date().toISOString());
      setError(false);
    } catch {
      if (manual) showToast("Yenilənmədi, bir az sonra cəhd et");
      else setError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadNews();
    const t = setInterval(() => loadNews(), 5 * 60 * 1000);
    return () => clearInterval(t);
  }, [loadNews]);

  useEffect(() => {
    fetch("/api/prices")
      .then((r) => r.json())
      .then((d) => setPrices(Array.isArray(d.prices) ? d.prices : []))
      .catch(() => setPrices([]))
      .finally(() => setPricesLoading(false));
  }, []);

  // Term pop-up: kənara toxunanda / Esc / scroll ilə bağlansın
  useEffect(() => {
    if (!termPop) return;
    const close = () => setTermPop(null);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    const onDown = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest("[data-term-pop],[data-term-btn]")) close(); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    window.addEventListener("scroll", close, { passive: true });
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onDown); window.removeEventListener("scroll", close); };
  }, [termPop]);

  const savedLinks = useMemo(() => new Set(saved.map((s) => s.link)), [saved]);
  const readSet = useMemo(() => new Set(read), [read]);

  const toggleSave = (it: Saved) => {
    const has = savedLinks.has(it.link);
    setSaved((s) => (has ? s.filter((x) => x.link !== it.link) : [{ title: it.title, link: it.link, pubDate: it.pubDate, source: it.source }, ...s].slice(0, 100)));
    showToast(has ? "Saxlanılanlardan çıxarıldı" : "Sonra oxumaq üçün saxlanıldı");
  };
  const markRead = (link: string) => setRead((r) => (r.includes(link) ? r : [...r, link]));

  const sourceCounts = useMemo(() => {
    const m = new Map<string, { label: string; color: string; n: number }>();
    for (const it of items) {
      const s = sourceOf(it.source);
      const cur = m.get(s.label);
      m.set(s.label, { label: s.label, color: s.color, n: (cur?.n ?? 0) + 1 });
    }
    return [...m.values()].sort((a, b) => b.n - a.n);
  }, [items]);

  const base: Saved[] = onlySaved ? saved : items;
  const unreadCount = items.filter((i) => !readSet.has(i.link)).length;

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return base.filter((it) => {
      if (source && sourceOf(it.source).label !== source) return false;
      if (onlyUnread && readSet.has(it.link)) return false;
      if (!q) return true;
      return it.title.toLowerCase().includes(q) || sourceOf(it.source).label.toLowerCase().includes(q);
    });
  }, [base, query, source, onlyUnread, readSet]);

  const hero = list[0];
  const rest = list.slice(1);
  const filtersActive = !!(query || source || onlyUnread);

  const openTerm = (e: React.MouseEvent, term: GlossaryTerm) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const w = 300;
    const x = Math.min(Math.max(12, r.left), window.innerWidth - w - 12);
    setTermPop({ term, x, y: r.bottom + 8 });
  };

  /* kart komponenti (hero və grid üçün ortaq) */
  const renderCard = (it: Saved, big = false) => {
    const s = sourceOf(it.source);
    const isRead = readSet.has(it.link);
    const mins = ageMinutes(it.pubDate);
    const isNew = !isRead && mins !== null && mins < NEW_MINUTES;
    const isSaved = savedLinks.has(it.link);
    return (
      <article
        key={it.link}
        className={`ld-card ld-card-hover group relative flex h-full flex-col overflow-hidden rounded-2xl ${big ? "p-6 sm:p-8" : "p-5"} ${isRead ? "opacity-60 hover:opacity-100" : ""}`}
        style={{ ["--ld-accent" as string]: s.color }}
      >
        <div className="absolute inset-x-0 top-0 h-[2px]" style={{ background: `linear-gradient(90deg, ${s.color}, transparent)` }} />
        {big && <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full blur-3xl" style={{ background: `${s.color}16` }} />}
        <div className="relative mb-3 flex flex-wrap items-center gap-2">
          <span className="rounded-md px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide" style={{ background: `${s.color}1c`, color: s.color }}>{s.label}</span>
          {isNew && <span className="rounded-md bg-[#FF6B2B] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">Yeni</span>}
          {isRead && <span className="flex items-center gap-1 text-[11px] text-white/35"><Check size={11} /> oxunub</span>}
          {it.pubDate && <span className="ml-auto text-[11.5px] text-white/35">{timeAgo(it.pubDate)}</span>}
        </div>
        <h2 className={`relative font-semibold leading-snug ${big ? "ld-heading text-[clamp(1.3rem,2.6vw,1.85rem)]" : "text-[15px]"}`}>
          {segmentTitle(it.title).map((seg, i) =>
            seg.term ? (
              <button
                key={i}
                data-term-btn
                onClick={(e) => (termPop?.term.abbr === seg.term!.abbr ? setTermPop(null) : openTerm(e, seg.term!))}
                className="cursor-help rounded-sm border-b border-dashed border-[#00D4FF]/70 text-[#7DE8FF] transition hover:bg-[#00D4FF]/10"
              >
                {seg.text}
              </button>
            ) : (
              <span key={i}>{seg.text}</span>
            )
          )}
        </h2>
        <div className="relative mt-auto flex items-center gap-2 pt-5">
          <a
            href={it.link}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => markRead(it.link)}
            className="ld-btn ld-btn-ghost inline-flex items-center gap-1.5 px-3.5 py-2 text-[12.5px] !font-semibold"
          >
            Oxu <ExternalLink size={13} />
          </a>
          <div className="ml-auto flex items-center gap-1">
            <IconBtn label={isSaved ? "Saxlanılanlardan çıxar" : "Sonra oxu"} active={isSaved} onClick={() => toggleSave(it)}>
              <Bookmark size={16} fill={isSaved ? "currentColor" : "none"} />
            </IconBtn>
            <IconBtn label="Paylaş / müzakirə et" onClick={() => setShareItem(it)}>
              <Share2 size={16} />
            </IconBtn>
          </div>
        </div>
      </article>
    );
  };

  return (
    <main className="ld-page relative min-h-[calc(100dvh-4rem)] overflow-hidden pb-24">
      <div className="ld-aurora pointer-events-none absolute inset-x-0 top-0 h-[460px] opacity-70" />
      <div className="relative mx-auto max-w-[1120px] px-5 pt-10">
        {/* Başlıq */}
        <div className="ld-fade-up mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="ld-eyebrow mb-3 flex items-center gap-2" style={{ ["--ld-accent" as string]: "#34D399" }}>
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#34D399]" /> Canlı xəbərlər
            </p>
            <h1 className="text-[clamp(1.9rem,4.4vw,2.8rem)] font-bold leading-[1.08]">Neft-qaz xəbərləri</h1>
            <p className="mt-3 max-w-[560px] text-[14.5px] leading-relaxed text-white/50">
              Dünya sənayesindən son xəbərlər. Texniki terminlərə toxun, izahını gör; saxla, paylaş və ya müzakirə otağı aç.
            </p>
          </div>
          <button onClick={() => loadNews(true)} disabled={refreshing} className="ld-btn ld-btn-ghost flex items-center gap-2 px-4 py-2.5 text-[13px] !font-semibold disabled:opacity-60">
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
            {fetchedAt ? `Yenilə · ${new Date(fetchedAt).toLocaleTimeString("az-AZ", { hour: "2-digit", minute: "2-digit" })}` : "Yenilə"}
          </button>
        </div>

        {/* Qiymətlər */}
        <div className="ld-fade-up mb-8" style={{ animationDelay: "60ms" }}>
          {pricesLoading ? (
            <div className="flex gap-3 overflow-hidden">{[0, 1, 2, 3].map((i) => <div key={i} className="h-[112px] min-w-[210px] animate-pulse rounded-2xl bg-white/[0.04]" />)}</div>
          ) : prices.length === 0 ? (
            <p className="text-[12.5px] text-white/35">Qiymətlər hazırda əlçatan deyil.</p>
          ) : (
            <div className="ld-scroll -mx-5 flex gap-3 overflow-x-auto px-5 pb-2">{prices.map((p) => <PriceCard key={p.name} item={p} />)}</div>
          )}
        </div>

        {/* Alətlər */}
        <div className="ld-fade-up mb-6 space-y-3" style={{ animationDelay: "100ms" }}>
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/35" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Xəbərlərdə axtar (məs. Brent, offshore, OPEC)" className="ld-input !pl-10 !pr-10" aria-label="Axtar" />
            {query && <button onClick={() => setQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-white/40 hover:text-white" aria-label="Təmizlə"><X size={15} /></button>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Chip active={!source && !onlySaved && !onlyUnread} onClick={() => { setSource(null); setOnlySaved(false); setOnlyUnread(false); }}>Hamısı · {items.length}</Chip>
            {sourceCounts.map((s) => (
              <Chip key={s.label} active={source === s.label} color={s.color} onClick={() => setSource(source === s.label ? null : s.label)}>{s.label} · {s.n}</Chip>
            ))}
            <span className="mx-1 hidden h-5 w-px bg-white/10 sm:block" />
            <Chip active={onlyUnread} color="#FF6B2B" onClick={() => setOnlyUnread((v) => !v)}>Oxunmamış · {unreadCount}</Chip>
            <Chip active={onlySaved} color="#FBBF24" onClick={() => setOnlySaved((v) => !v)}>
              <Bookmark size={12} className="mr-1 -mt-0.5 inline" fill={onlySaved ? "currentColor" : "none"} />Saxlanılanlar · {saved.length}
            </Chip>
            {unreadCount > 0 && !onlySaved && (
              <button onClick={() => { setRead((r) => [...new Set([...r, ...items.map((i) => i.link)])]); showToast("Hamısı oxunmuş kimi işarələndi"); }} className="ml-auto flex items-center gap-1.5 text-[12px] text-white/40 transition hover:text-white">
                <CheckCheck size={13} /> Hamısını oxunmuş et
              </button>
            )}
          </div>
        </div>

        {/* Məzmun */}
        {loading && !onlySaved ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <div className="h-[220px] animate-pulse rounded-2xl bg-white/[0.04] md:col-span-2 lg:col-span-3" />
            {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="h-[170px] animate-pulse rounded-2xl bg-white/[0.04]" />)}
          </div>
        ) : error && !onlySaved ? (
          <div className="ld-glass rounded-2xl px-6 py-12 text-center">
            <p className="text-white/60">Xəbərlər yüklənmədi.</p>
            <button onClick={() => { setLoading(true); setError(false); loadNews(); }} className="ld-btn ld-btn-primary mt-4 px-5 py-2.5 text-[13.5px]">Yenidən cəhd et</button>
          </div>
        ) : list.length === 0 ? (
          <div className="ld-glass rounded-2xl px-6 py-14 text-center">
            {onlySaved && saved.length === 0 ? (
              <>
                <BookOpen size={26} className="mx-auto mb-3 text-white/30" />
                <p className="text-white/60">Hələ heç nə saxlamamısan.</p>
                <p className="mt-1 text-[13px] text-white/35">Xəbər kartındakı əlfəcin ikonuna toxun, sonra buradan oxu.</p>
              </>
            ) : (
              <>
                <p className="text-white/60">Uyğun xəbər tapılmadı.</p>
                {filtersActive && <button onClick={() => { setQuery(""); setSource(null); setOnlyUnread(false); }} className="ld-btn ld-btn-ghost mt-4 px-4 py-2 text-[13px] !font-semibold">Filtrləri təmizlə</button>}
              </>
            )}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <div className="md:col-span-2 lg:col-span-3">{hero && renderCard(hero, true)}</div>
            {rest.map((it) => renderCard(it))}
          </div>
        )}

        <p className="mt-10 text-center text-[11.5px] text-white/30">
          Xəbərlər açıq RSS mənbələrindən toplanır və hər 5 dəqiqədən bir yenilənir. Başlıqlar orijinal dildədir. Qiymətlər gecikmə ilə göstərilə bilər və yalnız məlumat üçündür.
        </p>
      </div>

      {/* Termin izahı */}
      {termPop && (
        <div data-term-pop className="ld-pop fixed z-[80] w-[300px] rounded-2xl border border-white/[0.12] bg-[#0D1220] p-4 shadow-[0_20px_60px_rgba(0,0,0,0.7)]" style={{ left: termPop.x, top: Math.min(termPop.y, (typeof window !== "undefined" ? window.innerHeight : 800) - 190) }} role="dialog">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="ld-heading text-[1.1rem] font-bold text-[#7DE8FF]">{termPop.term.abbr}</p>
              <p className="text-[12px] text-white/45">{termPop.term.full}</p>
            </div>
            <button onClick={() => setTermPop(null)} className="rounded-full p-1 text-white/35 hover:text-white" aria-label="Bağla"><X size={15} /></button>
          </div>
          <p className="mt-2 text-[13px] leading-relaxed text-white/75">{termPop.term.def}</p>
          <button onClick={() => { window.dispatchEvent(new Event("open-glossary")); setTermPop(null); }} className="mt-3 flex items-center gap-1.5 text-[12.5px] font-semibold text-[#00D4FF] hover:underline">
            <BookOpen size={13} /> Lüğətdə aç
          </button>
        </div>
      )}

      {shareItem && (
        <ShareModal
          item={shareItem}
          supabase={supabase}
          onClose={() => setShareItem(null)}
          onToast={showToast}
          onCreated={(id) => router.push(`/debates/${id}`)}
          onLogin={() => router.push("/login")}
        />
      )}

      {toast && (
        <div className="ld-pop fixed bottom-6 left-1/2 z-[95] -translate-x-1/2 rounded-full border border-white/10 bg-[#141B2E] px-5 py-2.5 text-[13px] shadow-xl" role="status">{toast}</div>
      )}
    </main>
  );
}

/* ───────────── komponentlər ───────────── */

function Chip({ active, onClick, children, color = "#FF6B2B" }: { active: boolean; onClick: () => void; children: React.ReactNode; color?: string }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className="rounded-full border px-3.5 py-1.5 text-[12.5px] font-semibold transition-all hover:-translate-y-px"
      style={active ? { background: `${color}20`, borderColor: `${color}80`, color } : { background: "rgba(255,255,255,0.03)", borderColor: "rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.6)" }}
    >
      {children}
    </button>
  );
}

function IconBtn({ children, label, onClick, active = false }: { children: React.ReactNode; label: string; onClick: () => void; active?: boolean }) {
  return (
    <button onClick={onClick} aria-label={label} title={label} aria-pressed={active} className={`flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-white/10 ${active ? "text-[#FBBF24]" : "text-white/40 hover:text-white"}`}>
      {children}
    </button>
  );
}

function ShareModal({
  item, supabase, onClose, onToast, onCreated, onLogin,
}: {
  item: Saved;
  supabase: ReturnType<typeof createClient>;
  onClose: () => void;
  onToast: (t: string) => void;
  onCreated: (roomId: string) => void;
  onLogin: () => void;
}) {
  const s = sourceOf(item.source);
  const [title, setTitle] = useState(item.title.slice(0, 80));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${item.title}\n${item.link}`);
      onToast("Link kopyalandı");
      onClose();
    } catch { onToast("Kopyalanmadı"); }
  }

  async function nativeShare() {
    try { await navigator.share({ title: item.title, url: item.link }); onClose(); } catch { /* ləğv */ }
  }

  async function createDebate() {
    if (busy || !title.trim()) return;
    setBusy(true);
    setErr(null);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setBusy(false); onLogin(); return; }
    const { data: room, error } = await supabase
      .from("debate_rooms")
      .insert({
        creator_id: user.id,
        title: title.trim().slice(0, 80),
        topic: "Xəbər",
        description: `${s.label} · ${item.link}`.slice(0, 300),
      })
      .select("id")
      .single();
    if (error || !room) { setBusy(false); setErr("Otaq yaradılmadı. Bir az sonra yenidən cəhd et."); return; }
    await supabase.from("debate_members").insert({ room_id: room.id, user_id: user.id, role: "creator" });
    onCreated(room.id);
  }

  const canNative = typeof navigator !== "undefined" && typeof navigator.share === "function";

  return (
    <div className="ld-pop fixed inset-0 z-[90] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm" onClick={onClose}>
      <div className="relative w-full max-w-[460px] rounded-3xl border border-white/[0.1] bg-[#0D1220] p-6" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Xəbəri paylaş">
        <button onClick={onClose} className="absolute right-4 top-4 rounded-full p-2 text-white/40 hover:bg-white/10 hover:text-white" aria-label="Bağla"><X size={18} /></button>
        <p className="ld-eyebrow mb-3" style={{ ["--ld-accent" as string]: s.color }}>{s.label}</p>
        <h2 className="mb-1 pr-8 text-[1.1rem] font-bold">Xəbəri müzakirə et və ya paylaş</h2>
        <p className="mb-5 line-clamp-2 text-[13px] text-white/45">{item.title}</p>

        <label className="mb-1.5 block text-[12px] font-semibold text-white/50" htmlFor="debate-title">Debat otağının adı</label>
        <input id="debate-title" ref={ref} value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} className="ld-input" />
        <p className="mt-1.5 text-[11.5px] text-white/30">Otaq “Xəbər” mövzusu ilə açılır, xəbərin linki təsvirdə qalır. Digər istifadəçilər qoşula bilər.</p>
        {err && <p className="mt-3 text-[12.5px] text-[#F87171]">{err}</p>}

        <button onClick={createDebate} disabled={busy || !title.trim()} className="ld-btn ld-btn-primary mt-4 flex w-full items-center justify-center gap-2 px-5 py-3 text-[14px] disabled:opacity-60">
          <MessageSquare size={16} /> {busy ? "Yaradılır..." : "Debat otağı aç"}
        </button>
        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          <button onClick={copy} className="ld-btn ld-btn-ghost flex items-center justify-center gap-2 px-4 py-2.5 text-[13px] !font-semibold"><Link2 size={14} /> Linki kopyala</button>
          {canNative ? (
            <button onClick={nativeShare} className="ld-btn ld-btn-ghost flex items-center justify-center gap-2 px-4 py-2.5 text-[13px] !font-semibold"><Share2 size={14} /> Paylaş</button>
          ) : (
            <a href={item.link} target="_blank" rel="noopener noreferrer" className="ld-btn ld-btn-ghost flex items-center justify-center gap-2 px-4 py-2.5 text-[13px] !font-semibold"><ExternalLink size={14} /> Mənbəyə get</a>
          )}
        </div>
      </div>
    </div>
  );
}
