"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { ArrowRight, MessagesSquare, Plus, Search, Users, X, CheckCircle2 } from "lucide-react";

type Room = {
  id: string;
  title: string;
  topic: string | null;
  description: string | null;
  creator_id: string;
  created_at: string;
};

const TOPIC_SUGGESTIONS = ["Geologiya", "Drilling", "Rezervuar", "Hasilat", "Well Log", "Karyera", "Ümumi"];
const TOPIC_COLORS = ["#FF6B2B", "#00D4FF", "#A78BFA", "#34D399", "#FBBF24", "#F472B6", "#60A5FA"];

function topicColor(topic: string | null): string {
  if (!topic) return "#8A9BBD";
  let h = 0;
  for (let i = 0; i < topic.length; i++) h = (h * 31 + topic.charCodeAt(i)) >>> 0;
  return TOPIC_COLORS[h % TOPIC_COLORS.length];
}

export default function DebatesPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [myId, setMyId] = useState<string | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [memberCounts, setMemberCounts] = useState<Record<string, number>>({});
  const [myRooms, setMyRooms] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [topicFilter, setTopicFilter] = useState<string | null>(null);
  const [onlyMine, setOnlyMine] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const loadRooms = useCallback(
    async (uid: string) => {
      const { data: roomsData } = await supabase
        .from("debate_rooms")
        .select("*")
        .eq("is_active", true)
        .order("created_at", { ascending: false });

      const list = (roomsData ?? []) as Room[];
      setRooms(list);

      if (list.length > 0) {
        const { data: members } = await supabase
          .from("debate_members")
          .select("room_id, user_id")
          .in("room_id", list.map((r) => r.id));

        const counts: Record<string, number> = {};
        const mine = new Set<string>();
        (members ?? []).forEach((m: { room_id: string; user_id: string }) => {
          counts[m.room_id] = (counts[m.room_id] || 0) + 1;
          if (m.user_id === uid) mine.add(m.room_id);
        });
        setMemberCounts(counts);
        setMyRooms(mine);
      }
      setLoading(false);
    },
    [supabase]
  );

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push("/login"); return; }
      setMyId(user.id);
      await loadRooms(user.id);
    })();
  }, [supabase, router, loadRooms]);

  async function createRoom() {
    if (!myId || !title.trim() || creating) return;
    setCreating(true);
    setCreateError(null);

    const { data: room, error } = await supabase
      .from("debate_rooms")
      .insert({
        creator_id: myId,
        title: title.trim().slice(0, 80),
        topic: topic.trim().slice(0, 30) || null,
        description: description.trim().slice(0, 300) || null,
      })
      .select("id")
      .single();

    if (error || !room) { setCreating(false); setCreateError("Otaq yaradılmadı. Bir az sonra yenidən cəhd et."); return; }

    await supabase.from("debate_members").insert({ room_id: room.id, user_id: myId, role: "creator" });

    setCreating(false);
    setShowCreate(false);
    setTitle(""); setTopic(""); setDescription("");
    router.push(`/debates/${room.id}`);
  }

  const topics = useMemo(() => Array.from(new Set(rooms.map((r) => r.topic).filter(Boolean) as string[])), [rooms]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rooms.filter((r) => {
      if (onlyMine && !myRooms.has(r.id)) return false;
      if (topicFilter && r.topic !== topicFilter) return false;
      if (!q) return true;
      return r.title.toLowerCase().includes(q) || (r.topic ?? "").toLowerCase().includes(q) || (r.description ?? "").toLowerCase().includes(q);
    });
  }, [rooms, search, topicFilter, onlyMine, myRooms]);

  if (loading) {
    return (
      <div className="ld-page flex min-h-[calc(100dvh-4rem)] items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#FF6B2B] border-t-transparent" />
      </div>
    );
  }

  return (
    <main className="ld-page relative min-h-[calc(100dvh-4rem)] overflow-hidden px-4 pb-20 pt-8 sm:px-6">
      <div className="ld-aurora pointer-events-none absolute inset-0 opacity-70" />
      <div className="relative mx-auto max-w-[980px]">
        <div className="ld-fade-up mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="ld-eyebrow mb-2" style={{ ["--ld-accent" as string]: "#00D4FF" }}>Networking</p>
            <h1 className="text-[clamp(1.7rem,4vw,2.4rem)] font-bold leading-none">Debat Otaqları</h1>
            <p className="mt-2 max-w-[460px] text-[13.5px] leading-relaxed text-white/45">
              Mövzu seç, qoşul, fikrini bölüş. Sual-cavab, texniki müzakirə və karyera söhbətləri üçün.
            </p>
          </div>
          <button onClick={() => setShowCreate(true)} className="ld-btn ld-btn-primary px-4 py-2.5 text-[13.5px]">
            <Plus size={16} /> Yeni otaq
          </button>
        </div>

        {rooms.length > 0 && (
          <div className="ld-fade-up mb-6 space-y-3" style={{ animationDelay: "60ms" }}>
            <div className="relative">
              <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/35" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Otaq, mövzu və ya açar söz axtar..." className="ld-input !pl-10" aria-label="Otaqlarda axtar" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Chip active={!topicFilter && !onlyMine} onClick={() => { setTopicFilter(null); setOnlyMine(false); }}>Hamısı</Chip>
              <Chip active={onlyMine} onClick={() => setOnlyMine((v) => !v)} color="#34D399">Mənim otaqlarım · {myRooms.size}</Chip>
              {topics.map((t) => (
                <Chip key={t} active={topicFilter === t} onClick={() => setTopicFilter(topicFilter === t ? null : t)} color={topicColor(t)}>
                  {t}
                </Chip>
              ))}
            </div>
          </div>
        )}

        {rooms.length === 0 ? (
          <div className="ld-glass ld-fade-up rounded-3xl px-6 py-16 text-center">
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FF6B2B]/10 text-[#FF6B2B]">
              <MessagesSquare size={30} />
            </div>
            <h2 className="text-[18px] font-bold">Hələ heç bir otaq yoxdur</h2>
            <p className="mx-auto mt-2 max-w-[340px] text-[13.5px] text-white/45">İlk otağı sən yarat və digərlərini müzakirəyə dəvət et.</p>
            <button onClick={() => setShowCreate(true)} className="ld-btn ld-btn-primary mt-6 px-5 py-2.5 text-[13.5px]">
              <Plus size={16} /> İlk otağı yarat
            </button>
          </div>
        ) : visible.length === 0 ? (
          <p className="py-14 text-center text-[13.5px] text-white/40">Uyğun otaq tapılmadı.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {visible.map((r, i) => {
              const color = topicColor(r.topic);
              const joined = myRooms.has(r.id);
              return (
                <Link
                  key={r.id}
                  href={`/debates/${r.id}`}
                  className="ld-card ld-card-hover ld-focus ld-fade-up group relative flex flex-col overflow-hidden rounded-2xl p-5"
                  style={{ ["--ld-accent" as string]: color, animationDelay: `${Math.min(i, 8) * 50 + 80}ms` }}
                >
                  <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100" style={{ background: `${color}22` }} />
                  <div className="relative mb-3 flex items-start justify-between gap-3">
                    {r.topic ? (
                      <span className="rounded-full px-2.5 py-1 text-[11px] font-semibold" style={{ background: `${color}18`, color }}>{r.topic}</span>
                    ) : <span />}
                    {joined && (
                      <span className="flex items-center gap-1 text-[11px] font-semibold text-[#34D399]">
                        <CheckCircle2 size={13} /> Üzvsən
                      </span>
                    )}
                  </div>
                  <h3 className="relative text-[16.5px] font-bold leading-snug">{r.title}</h3>
                  {r.description && <p className="relative mt-2 line-clamp-2 text-[13px] leading-relaxed text-white/50">{r.description}</p>}
                  <div className="relative mt-auto flex items-center justify-between pt-5 text-[12.5px] text-white/40">
                    <span className="flex items-center gap-1.5"><Users size={14} /> {memberCounts[r.id] || 0} üzv</span>
                    <span className="flex items-center gap-1 font-semibold transition-all group-hover:gap-2" style={{ color }}>
                      {joined ? "Davam et" : "Qoşul"} <ArrowRight size={14} />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-20 backdrop-blur-sm ld-pop" onClick={() => setShowCreate(false)}>
          <div className="ld-glass w-full max-w-[480px] rounded-2xl bg-[#0D1220] p-5" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Yeni debat otağı">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[16px] font-bold">Yeni debat otağı</h2>
              <button onClick={() => setShowCreate(false)} className="rounded-full p-1.5 text-white/50 hover:bg-white/10 hover:text-white" aria-label="Bağla"><X size={18} /></button>
            </div>
            <div className="space-y-3">
              <div>
                <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="Otağın adı *" className="ld-input" autoFocus />
              </div>
              <div>
                <input value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={30} placeholder="Mövzu (məs. Geologiya)" className="ld-input" />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {TOPIC_SUGGESTIONS.map((t) => (
                    <button key={t} type="button" onClick={() => setTopic(t)} className={`rounded-full border px-2.5 py-1 text-[11.5px] transition ${topic === t ? "border-[#FF6B2B]/60 bg-[#FF6B2B]/15 text-[#FF8F5C]" : "border-white/[0.1] text-white/50 hover:text-white"}`}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} rows={3} placeholder="Qısa təsvir (istəyə bağlı)" className="ld-input resize-none" />
              {createError && <p className="text-[12.5px] text-[#F87171]" role="alert">{createError}</p>}
              <button onClick={createRoom} disabled={!title.trim() || creating} className="ld-btn ld-btn-primary w-full py-3 text-[14px]">
                {creating ? "Yaradılır..." : "Otağı yarat"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function Chip({ active, onClick, children, color = "#FF6B2B" }: { active: boolean; onClick: () => void; children: React.ReactNode; color?: string }) {
  return (
    <button
      onClick={onClick}
      className="rounded-full border px-3.5 py-1.5 text-[12.5px] font-semibold transition-all hover:-translate-y-px"
      style={
        active
          ? { background: `${color}20`, borderColor: `${color}80`, color }
          : { background: "rgba(255,255,255,0.03)", borderColor: "rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.6)" }
      }
    >
      {children}
    </button>
  );
}
