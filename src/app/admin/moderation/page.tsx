"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Ban, ChevronDown, ChevronUp, ExternalLink, Lock, RefreshCw, Search, Trash2, UserCheck } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { formatDate } from "@/lib/format-date";

interface Room { id: string; title: string; topic: string | null; description: string | null; creator_id: string; creator_name: string | null; members: number; messages: number; last_message: string | null }
interface Msg { id: string; user_id: string; name: string | null; content: string | null; has_image: boolean; created_at: string }
interface UserRow { id: string; name: string; university: string | null; created_at: string }
interface Banned { id: string; name: string | null; reason: string | null; created_at: string }
type Tab = "rooms" | "users" | "banned";

function ago(iso: string | null) {
  if (!iso) return "-";
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 2) return "indi";
  if (m < 60) return `${m} dəq əvvəl`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} saat əvvəl`;
  const d = Math.floor(h / 24);
  return d < 30 ? `${d} gün əvvəl` : formatDate(iso);
}

export default function ModerationPage() {
  const supabase = useMemo(() => createClient(), []);
  const [tab, setTab] = useState<Tab>("rooms");
  const [state, setState] = useState<"loading" | "ok" | "forbidden" | "error">("loading");
  const [rooms, setRooms] = useState<Room[]>([]);
  const [banned, setBanned] = useState<Banned[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState("");
  const [users, setUsers] = useState<UserRow[]>([]);
  const [note, setNote] = useState<string | null>(null);

  const bannedIds = useMemo(() => new Set(banned.map((b) => b.id)), [banned]);

  const load = useCallback(async () => {
    setState("loading");
    const [r, b] = await Promise.all([supabase.rpc("admin_rooms"), supabase.rpc("admin_banned")]);
    const err = r.error || b.error;
    if (err) {
      setState(err.code === "42501" || /forbidden/i.test(err.message) ? "forbidden" : "error");
      return;
    }
    setRooms((r.data as Room[]) ?? []);
    setBanned((b.data as Banned[]) ?? []);
    setState("ok");
  }, [supabase]);
  useEffect(() => { load(); }, [load]);

  async function openRoom(id: string) {
    if (open === id) { setOpen(null); return; }
    setOpen(id);
    setMsgs([]);
    const { data } = await supabase.rpc("admin_room_messages", { p_room: id, p_limit: 100 });
    setMsgs((data as Msg[]) ?? []);
  }

  async function delRoom(r: Room) {
    if (!confirm(`"${r.title}" otağı və bütün mesajları silinsin? Bunu geri qaytarmaq olmur.`)) return;
    const { error } = await supabase.rpc("admin_delete_room", { p_id: r.id });
    if (error) { setNote("Otaq silinmədi: " + error.message); return; }
    setNote("Otaq silindi.");
    setOpen(null);
    load();
  }

  async function delMsg(m: Msg) {
    if (!confirm("Bu mesaj silinsin?")) return;
    const { error } = await supabase.rpc("admin_delete_debate_message", { p_id: m.id });
    if (error) { setNote("Mesaj silinmədi: " + error.message); return; }
    setMsgs((l) => l.filter((x) => x.id !== m.id));
    setRooms((l) => l.map((x) => (x.id === open ? { ...x, messages: Math.max(0, x.messages - 1) } : x)));
  }

  async function ban(id: string, name: string | null) {
    const reason = prompt(`${name || "İstifadəçi"} bloklansın? Səbəb (istəyə bağlı):`, "");
    if (reason === null) return;
    const { error } = await supabase.rpc("admin_ban_user", { p_user: id, p_reason: reason || null });
    if (error) { setNote(error.message.includes("cannot ban admin") ? "Admini bloklamaq olmaz." : "Bloklanmadı: " + error.message); return; }
    setNote(`${name || "İstifadəçi"} bloklandı.`);
    load();
  }

  async function unban(id: string) {
    const { error } = await supabase.rpc("admin_unban_user", { p_user: id });
    if (error) { setNote("Blok götürülmədi: " + error.message); return; }
    setNote("Blok götürüldü.");
    load();
  }

  async function searchUsers() {
    const { data } = await supabase.rpc("admin_users", { p_search: q.trim() || null, p_sort: "joined", p_limit: 30, p_offset: 0 });
    setUsers(((data as { rows: UserRow[] } | null)?.rows) ?? []);
  }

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
          <h1 className="text-2xl font-bold text-white">Moderasiya</h1>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/feedback" className="ld-btn ld-btn-ghost">Rəylər və şikayətlər</Link>
          <button onClick={load} className="ld-btn ld-btn-ghost inline-flex items-center gap-2"><RefreshCw className="h-4 w-4" />Yenilə</button>
        </div>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        {([["rooms", `Otaqlar (${rooms.length})`], ["users", "İstifadəçi axtar"], ["banned", `Bloklananlar (${banned.length})`]] as [Tab, string][]).map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} className={`rounded-full border px-4 py-1.5 text-sm transition ${tab === id ? "border-[#FF6B2B] bg-[#FF6B2B]/15 text-white" : "border-white/10 text-white/60 hover:text-white"}`}>{label}</button>
        ))}
      </div>

      {note && <p className="mb-4 rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm text-white/80">{note}</p>}
      {state === "loading" && <p className="text-white/50">Yüklənir...</p>}
      {state === "error" && <p className="text-red-400">Yüklənmədi. 009_moderation.sql işlədilibmi?</p>}

      {state === "ok" && tab === "rooms" && (
        <div className="space-y-3">
          {rooms.length === 0 && <p className="text-white/50">Hələ otaq yoxdur.</p>}
          {rooms.map((r) => (
            <div key={r.id} className="ld-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-white">{r.title}</p>
                  <p className="mt-0.5 text-sm text-white/50">
                    {r.topic && <span className="text-[#00D4FF]">{r.topic} · </span>}
                    yaradan: {r.creator_name || "?"} · {r.members} üzv · {r.messages} mesaj · son: {ago(r.last_message)}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Link href={`/debates/${r.id}`} className="ld-btn ld-btn-ghost inline-flex items-center gap-1.5 text-sm"><ExternalLink className="h-4 w-4" />Aç</Link>
                  <button onClick={() => openRoom(r.id)} className="ld-btn ld-btn-ghost inline-flex items-center gap-1.5 text-sm">
                    Mesajlar {open === r.id ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                  <button onClick={() => delRoom(r)} className="inline-flex items-center gap-1.5 rounded-lg border border-red-400/40 px-3 py-1.5 text-sm text-red-300 transition hover:bg-red-500/10"><Trash2 className="h-4 w-4" />Sil</button>
                </div>
              </div>
              {open === r.id && (
                <div className="mt-4 space-y-2 border-t border-white/10 pt-3">
                  {msgs.length === 0 && <p className="text-sm text-white/40">Mesaj yoxdur.</p>}
                  {msgs.map((m) => (
                    <div key={m.id} className="flex items-start justify-between gap-3 rounded-lg bg-white/[0.03] px-3 py-2">
                      <div className="min-w-0">
                        <p className="text-xs text-white/40">{m.name || "?"} · {ago(m.created_at)}{m.has_image && " · şəkil var"}</p>
                        <p className="whitespace-pre-wrap break-words text-sm text-white/90">{m.content || <span className="text-white/30">(mətn yoxdur)</span>}</p>
                      </div>
                      <div className="flex shrink-0 gap-1.5">
                        <button onClick={() => delMsg(m)} className="rounded-md border border-white/10 p-1.5 text-white/50 hover:text-red-300" aria-label="Mesajı sil" title="Mesajı sil"><Trash2 className="h-4 w-4" /></button>
                        {!bannedIds.has(m.user_id) && <button onClick={() => ban(m.user_id, m.name)} className="rounded-md border border-white/10 p-1.5 text-white/50 hover:text-red-300" aria-label="Yazanı blokla" title="Yazanı blokla"><Ban className="h-4 w-4" /></button>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {state === "ok" && tab === "users" && (
        <div>
          <form onSubmit={(e) => { e.preventDefault(); searchUsers(); }} className="mb-4 flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ad, universitet və ya ixtisas" className="ld-input w-full pl-9" />
            </div>
            <button type="submit" className="ld-btn ld-btn-primary">Axtar</button>
          </form>
          <div className="space-y-2">
            {users.map((u) => (
              <div key={u.id} className="ld-card flex items-center justify-between gap-3 p-3">
                <div className="min-w-0">
                  <p className="font-medium text-white">{u.name}</p>
                  <p className="text-sm text-white/40">{u.university || "-"} · qoşuldu: {ago(u.created_at)}</p>
                </div>
                {bannedIds.has(u.id)
                  ? <button onClick={() => unban(u.id)} className="ld-btn ld-btn-ghost inline-flex items-center gap-1.5 text-sm"><UserCheck className="h-4 w-4" />Blokdan çıxar</button>
                  : <button onClick={() => ban(u.id, u.name)} className="inline-flex items-center gap-1.5 rounded-lg border border-red-400/40 px-3 py-1.5 text-sm text-red-300 transition hover:bg-red-500/10"><Ban className="h-4 w-4" />Blokla</button>}
              </div>
            ))}
            {users.length === 0 && <p className="text-white/40">Axtarış et, nəticələr burada görünəcək.</p>}
          </div>
        </div>
      )}

      {state === "ok" && tab === "banned" && (
        <div className="space-y-2">
          {banned.length === 0 && <p className="text-white/50">Bloklanmış istifadəçi yoxdur.</p>}
          {banned.map((b) => (
            <div key={b.id} className="ld-card flex items-center justify-between gap-3 p-3">
              <div className="min-w-0">
                <p className="font-medium text-white">{b.name || "?"}</p>
                <p className="text-sm text-white/40">{b.reason ? `${b.reason} · ` : ""}{ago(b.created_at)}</p>
              </div>
              <button onClick={() => unban(b.id)} className="ld-btn ld-btn-ghost inline-flex items-center gap-1.5 text-sm"><UserCheck className="h-4 w-4" />Blokdan çıxar</button>
            </div>
          ))}
        </div>
      )}
    </div></main>
  );
}
