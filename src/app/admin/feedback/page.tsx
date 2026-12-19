"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Bug, Flag, Lightbulb, Lock, MessageCircle, RefreshCw } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { formatDate } from "@/lib/format-date";

interface Item {
  id: number;
  kind: "bug" | "idea" | "other" | "report";
  message: string;
  page: string | null;
  user_agent: string | null;
  status: "new" | "progress" | "done";
  created_at: string;
  name: string;
  image_path: string | null;
}

const KIND = { bug: { label: "Xəta", icon: Bug, color: "text-red-400" }, idea: { label: "Təklif", icon: Lightbulb, color: "text-[#FBBF24]" }, other: { label: "Digər", icon: MessageCircle, color: "text-[#00D4FF]" }, report: { label: "Şikayət", icon: Flag, color: "text-[#FF6B2B]" } } as const;
const STATUS = { new: "Yeni", progress: "Baxılır", done: "Həll olundu" } as const;
type Filter = "all" | Item["status"];

function ago(iso: string) {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 2) return "indi";
  if (m < 60) return `${m} dəq əvvəl`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} saat əvvəl`;
  const d = Math.floor(h / 24);
  return d < 30 ? `${d} gün əvvəl` : formatDate(iso);
}

export default function AdminFeedbackPage() {
  const supabase = useMemo(() => createClient(), []);
  const [items, setItems] = useState<Item[]>([]);
  const [state, setState] = useState<"loading" | "ok" | "forbidden" | "error">("loading");
  const [filter, setFilter] = useState<Filter>("all");
  const [urls, setUrls] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setState("loading");
    const { data, error } = await supabase.rpc("admin_feedback", { p_status: null });
    if (error) {
      setState(error.code === "42501" || /forbidden/i.test(error.message) ? "forbidden" : "error");
      return;
    }
    const list = (data as Item[]) ?? [];
    setItems(list);
    setState("ok");
    const paths = list.map((x) => x.image_path).filter((x): x is string => !!x);
    if (paths.length) {
      const { data: signed } = await supabase.storage.from("feedback-shots").createSignedUrls(paths, 3600);
      const m: Record<string, string> = {};
      signed?.forEach((s) => { if (s.path && s.signedUrl) m[s.path] = s.signedUrl; });
      setUrls(m);
    }
  }, [supabase]);
  useEffect(() => { load(); }, [load]);

  async function setStatus(id: number, status: Item["status"]) {
    setItems((l) => l.map((x) => (x.id === id ? { ...x, status } : x)));
    const { error } = await supabase.rpc("admin_feedback_status", { p_id: id, p_status: status });
    if (error) load();
  }

  const shown = items.filter((x) => filter === "all" || x.status === filter);
  const count = (s: Item["status"]) => items.filter((x) => x.status === s).length;

  if (state === "forbidden") {
    return (
      <main className="ld-page min-h-screen"><div className="mx-auto max-w-xl px-4 py-24 text-center">
        <Lock className="mx-auto mb-3 h-8 w-8 text-white/40" />
        <h1 className="text-xl font-bold text-white">İcazə yoxdur</h1>
        <Link href="/dashboard" className="ld-btn ld-btn-ghost mt-6 inline-flex">Panelə qayıt</Link>
      </div></main>
    );
  }

  return (
    <main className="ld-page min-h-screen"><div className="mx-auto max-w-4xl px-4 py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/admin/stats" className="text-white/50 hover:text-white"><ArrowLeft className="h-5 w-5" /></Link>
          <h1 className="text-2xl font-bold text-white">Rəylər</h1>
        </div>
        <button onClick={load} className="ld-btn ld-btn-ghost inline-flex items-center gap-2"><RefreshCw className="h-4 w-4" />Yenilə</button>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        {([["all", `Hamısı (${items.length})`], ["new", `Yeni (${count("new")})`], ["progress", `Baxılır (${count("progress")})`], ["done", `Həll olundu (${count("done")})`]] as [Filter, string][]).map(([id, label]) => (
          <button key={id} onClick={() => setFilter(id)} className={`rounded-full border px-4 py-1.5 text-sm transition ${filter === id ? "border-[#FF6B2B] bg-[#FF6B2B]/15 text-white" : "border-white/10 text-white/60 hover:text-white"}`}>
            {label}
          </button>
        ))}
      </div>

      {state === "loading" && <p className="text-white/50">Yüklənir...</p>}
      {state === "error" && <p className="text-red-400">Yüklənmədi. 006_feedback.sql işlədilibmi?</p>}
      {state === "ok" && shown.length === 0 && <p className="text-white/50">Burada hələ heç nə yoxdur.</p>}

      <div className="space-y-3">
        {shown.map((x) => {
          const K = KIND[x.kind];
          return (
            <div key={x.id} className="ld-card p-4">
              <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span className={`flex items-center gap-1.5 font-semibold ${K.color}`}><K.icon className="h-4 w-4" />{K.label}</span>
                <span className="text-white/80">{x.name || "Adsız"}</span>
                <span className="text-white/40">{ago(x.created_at)}</span>
                {x.page && (x.page.startsWith("/") ? <Link href={x.page} className="rounded bg-white/5 px-2 py-0.5 text-xs text-white/50 hover:text-white">{x.page}</Link> : <span className="rounded bg-white/5 px-2 py-0.5 text-xs text-white/50">{x.page}</span>)}
              </div>
              <p className="whitespace-pre-wrap text-white/90">{x.message}</p>
              {x.image_path && urls[x.image_path] && (
                <a href={urls[x.image_path]} target="_blank" rel="noreferrer" className="mt-3 block w-fit">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={urls[x.image_path]} alt="Ekran görüntüsü" className="max-h-64 rounded-lg border border-white/10" />
                </a>
              )}
              {x.user_agent && <p className="mt-2 break-all text-xs text-white/30">{x.user_agent}</p>}
              <div className="mt-3 flex gap-2">
                {(Object.keys(STATUS) as Item["status"][]).map((s) => (
                  <button key={s} onClick={() => setStatus(x.id, s)} className={`rounded-md border px-3 py-1 text-xs transition ${x.status === s ? "border-[#34D399] bg-[#34D399]/15 text-white" : "border-white/10 text-white/50 hover:text-white"}`}>
                    {STATUS[s]}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div></main>
  );
}
