"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { Check, CheckCheck, MessageCircle, Plus, Search, Users, X } from "lucide-react";
import Avatar from "@/components/chat/Avatar";
import { useOnlineUsers } from "@/lib/chat/online";
import { listTime } from "@/lib/chat/utils";

type ProfileLite = { id: string; full_name: string | null };

type ConversationRow = {
  id: string;
  user_a: string;
  user_b: string;
  last_message_at: string | null;
  last_message_preview?: string | null;
  last_message_sender?: string | null;
};

type ConversationView = {
  id: string;
  otherId: string;
  otherName: string;
  lastMessageAt: string | null;
  preview: string | null;
  lastFromMe: boolean;
};

export default function MessagesPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [myId, setMyId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<ConversationView[]>([]);
  const [unread, setUnread] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");

  const [showNew, setShowNew] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ProfileLite[]>([]);
  const [searching, setSearching] = useState(false);
  const [starting, setStarting] = useState(false);
  const searchSeq = useRef(0);

  const online = useOnlineUsers(supabase, myId);

  const load = useCallback(
    async (uid: string) => {
      // yeni sütunlarla; SQL tətbiq olunmayıbsa sadə sorğu
      let rows: ConversationRow[] = [];
      const full = await supabase
        .from("conversations")
        .select("id, user_a, user_b, last_message_at, last_message_preview, last_message_sender")
        .or(`user_a.eq.${uid},user_b.eq.${uid}`)
        .order("last_message_at", { ascending: false });
      if (!full.error) rows = (full.data ?? []) as ConversationRow[];
      else {
        const basic = await supabase
          .from("conversations")
          .select("id, user_a, user_b, last_message_at")
          .or(`user_a.eq.${uid},user_b.eq.${uid}`)
          .order("last_message_at", { ascending: false });
        rows = (basic.data ?? []) as ConversationRow[];
      }

      const otherIds = rows.map((c) => (c.user_a === uid ? c.user_b : c.user_a));
      let namesById: Record<string, string> = {};
      if (otherIds.length > 0) {
        const { data: profiles } = await supabase.from("public_profiles").select("id, full_name").in("id", otherIds);
        namesById = Object.fromEntries((profiles ?? []).map((p: ProfileLite) => [p.id, p.full_name || "İstifadəçi"]));
      }

      setConversations(
        rows.map((c) => {
          const oid = c.user_a === uid ? c.user_b : c.user_a;
          return {
            id: c.id,
            otherId: oid,
            otherName: namesById[oid] || "İstifadəçi",
            lastMessageAt: c.last_message_at,
            preview: c.last_message_preview ?? null,
            lastFromMe: c.last_message_sender === uid,
          };
        })
      );

      const { data: counts } = await supabase.rpc("get_unread_counts");
      if (counts) {
        setUnread(Object.fromEntries((counts as { conversation_id: string; unread: number }[]).map((r) => [r.conversation_id, Number(r.unread)])));
      }
      setLoading(false);
    },
    [supabase]
  );

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push("/login"); return; }
      if (!alive) return;
      setMyId(user.id);
      await load(user.id);
    })();
    return () => { alive = false; };
  }, [supabase, router, load]);

  // Yeni mesaj / oxunma / yeni söhbət olanda siyahını yenilə
  useEffect(() => {
    if (!myId) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const refresh = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => load(myId), 300);
    };
    const ch = supabase
      .channel(`inbox-${myId}-${Math.random().toString(36).slice(2, 8)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "conversations" }, refresh)
      .subscribe();
    return () => { if (timer) clearTimeout(timer); supabase.removeChannel(ch); };
  }, [supabase, myId, load]);

  async function searchUsers(q: string) {
    setQuery(q);
    const seq = ++searchSeq.current;
    const clean = q.trim().replace(/[\\%_,()]/g, " ").trim();
    if (clean.length < 2 || !myId) { setResults([]); setSearching(false); return; }
    setSearching(true);
    const { data } = await supabase
      .from("public_profiles")
      .select("id, full_name")
      .ilike("full_name", `%${clean}%`)
      .neq("id", myId)
      .limit(8);
    if (seq !== searchSeq.current) return;
    setResults((data ?? []) as ProfileLite[]);
    setSearching(false);
  }

  async function startConversation(otherId: string) {
    if (!myId || starting) return;
    setStarting(true);
    const [user_a, user_b] = [myId, otherId].sort();

    const { data: existing } = await supabase
      .from("conversations")
      .select("id")
      .eq("user_a", user_a)
      .eq("user_b", user_b)
      .maybeSingle();

    let conversationId = existing?.id as string | undefined;
    if (!conversationId) {
      const { data: created, error } = await supabase.from("conversations").insert({ user_a, user_b }).select("id").single();
      if (error) { setStarting(false); return; }
      conversationId = created.id;
    }
    router.push(`/messages/${conversationId}`);
  }

  const visible = useMemo(() => {
    const f = filter.trim().toLowerCase();
    return f ? conversations.filter((c) => c.otherName.toLowerCase().includes(f)) : conversations;
  }, [conversations, filter]);

  const totalUnread = useMemo(() => Object.values(unread).reduce((a, b) => a + b, 0), [unread]);
  const onlineCount = conversations.filter((c) => online.has(c.otherId)).length;

  if (loading) {
    return (
      <div className="ld-page flex min-h-[calc(100dvh-4rem)] items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#FF6B2B] border-t-transparent" />
      </div>
    );
  }

  return (
    <main className="ld-page relative min-h-[calc(100dvh-4rem)] overflow-hidden px-4 pb-16 pt-8 sm:px-6">
      <div className="ld-aurora pointer-events-none absolute inset-0 opacity-70" />
      <div className="relative mx-auto max-w-[720px]">
        <div className="ld-fade-up mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="ld-eyebrow mb-2" style={{ ["--ld-accent" as string]: "#00D4FF" }}>Networking</p>
            <h1 className="text-[clamp(1.7rem,4vw,2.2rem)] font-bold leading-none">Mesajlar</h1>
            <p className="mt-2 flex items-center gap-3 text-[13px] text-white/45">
              {totalUnread > 0 ? (
                <span className="font-semibold text-[#FF8F5C]">{totalUnread} oxunmamış</span>
              ) : (
                <span>Hamısı oxunub</span>
              )}
              {onlineCount > 0 && (
                <span className="flex items-center gap-1.5 text-[#34D399]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" /> {onlineCount} online
                </span>
              )}
            </p>
          </div>
          <button onClick={() => setShowNew(true)} className="ld-btn ld-btn-primary px-4 py-2.5 text-[13.5px]">
            <Plus size={16} /> Yeni söhbət
          </button>
        </div>

        {conversations.length > 0 && (
          <div className="ld-fade-up relative mb-4" style={{ animationDelay: "60ms" }}>
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/35" />
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Söhbətlərdə axtar..."
              className="ld-input !pl-10"
              aria-label="Söhbətlərdə axtar"
            />
          </div>
        )}

        {conversations.length === 0 ? (
          <div className="ld-glass ld-fade-up rounded-3xl px-6 py-16 text-center" style={{ animationDelay: "80ms" }}>
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#00D4FF]/10 text-[#00D4FF]">
              <MessageCircle size={30} />
            </div>
            <h2 className="text-[18px] font-bold">Hələ söhbətin yoxdur</h2>
            <p className="mx-auto mt-2 max-w-[340px] text-[13.5px] leading-relaxed text-white/45">
              Eyni sahədə oxuyan tələbə və mühəndislərlə tanış ol, sual ver, təcrübə bölüş.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button onClick={() => setShowNew(true)} className="ld-btn ld-btn-primary px-5 py-2.5 text-[13.5px]">
                <Plus size={16} /> Yeni söhbət başlat
              </button>
              <Link href="/debates" className="ld-btn ld-btn-ghost px-5 py-2.5 text-[13.5px] !font-semibold">
                <Users size={16} /> Debat otaqlarına bax
              </Link>
            </div>
          </div>
        ) : visible.length === 0 ? (
          <p className="py-12 text-center text-[13.5px] text-white/40">“{filter}” üzrə söhbət tapılmadı.</p>
        ) : (
          <ul className="space-y-1.5">
            {visible.map((c, i) => {
              const un = unread[c.id] || 0;
              const isOn = online.has(c.otherId);
              return (
                <li key={c.id} className="ld-fade-up" style={{ animationDelay: `${Math.min(i, 8) * 40 + 80}ms` }}>
                  <Link
                    href={`/messages/${c.id}`}
                    className={`ld-focus group flex items-center gap-3.5 rounded-2xl border px-3.5 py-3 transition-all hover:-translate-y-px hover:border-white/[0.14] hover:bg-white/[0.05] ${
                      un > 0 ? "border-[#FF6B2B]/25 bg-[#FF6B2B]/[0.05]" : "border-white/[0.06] bg-white/[0.02]"
                    }`}
                  >
                    <Avatar name={c.otherName} seed={c.otherId} size={48} online={isOn} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className={`truncate text-[15px] ${un > 0 ? "font-bold" : "font-semibold"}`}>{c.otherName}</p>
                        {c.lastMessageAt && c.preview && (
                          <span className={`shrink-0 text-[11.5px] ${un > 0 ? "font-semibold text-[#FF8F5C]" : "text-white/35"}`}>
                            {listTime(c.lastMessageAt)}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-3">
                        <p className={`flex min-w-0 items-center gap-1 truncate text-[13px] ${un > 0 ? "text-white/80" : "text-white/40"}`}>
                          {c.preview ? (
                            <>
                              {c.lastFromMe && (un === 0 ? <CheckCheck size={14} className="shrink-0 text-white/30" /> : <Check size={14} className="shrink-0 text-white/30" />)}
                              <span className="truncate">{c.preview}</span>
                            </>
                          ) : (
                            <span className="italic">{isOn ? "Online · salam de" : "Hələ mesaj yoxdur"}</span>
                          )}
                        </p>
                        {un > 0 && (
                          <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#FF6B2B] px-1.5 text-[11px] font-bold text-white" aria-label={`${un} oxunmamış mesaj`}>
                            {un > 99 ? "99+" : un}
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {showNew && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-24 backdrop-blur-sm ld-pop"
          onClick={() => { setShowNew(false); setQuery(""); setResults([]); }}
        >
          <div className="ld-glass w-full max-w-[440px] rounded-2xl bg-[#0D1220] p-5" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Yeni söhbət">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[16px] font-bold">Yeni söhbət</h2>
              <button onClick={() => { setShowNew(false); setQuery(""); setResults([]); }} className="rounded-full p-1.5 text-white/50 hover:bg-white/10 hover:text-white" aria-label="Bağla">
                <X size={18} />
              </button>
            </div>
            <div className="relative mb-3">
              <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/35" />
              <input autoFocus value={query} onChange={(e) => searchUsers(e.target.value)} placeholder="İstifadəçi adı ilə axtar..." className="ld-input !pl-10" />
            </div>
            <div className="ld-scroll max-h-[300px] space-y-1 overflow-y-auto">
              {query.trim().length < 2 && <p className="px-1 py-6 text-center text-[12.5px] text-white/35">Ən azı 2 hərf yaz.</p>}
              {searching && <p className="px-1 text-[12.5px] text-white/40">Axtarılır...</p>}
              {!searching && query.trim().length >= 2 && results.length === 0 && <p className="px-1 py-6 text-center text-[12.5px] text-white/40">Heç kim tapılmadı.</p>}
              {results.map((r) => (
                <button
                  key={r.id}
                  onClick={() => startConversation(r.id)}
                  disabled={starting}
                  className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left text-[14px] transition-colors hover:bg-white/[0.06] disabled:opacity-50"
                >
                  <Avatar name={r.full_name} seed={r.id} size={36} online={online.has(r.id)} />
                  <span className="truncate">{r.full_name || "İstifadəçi"}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
