"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/utils/supabase/client";
import { ArrowLeft, DoorOpen, Flag, MessagesSquare, Users, X } from "lucide-react";
import Composer, { type ComposerPayload } from "@/components/chat/Composer";
import MessageList from "@/components/chat/MessageList";
import ImageLightbox from "@/components/chat/ImageLightbox";
import { useChatPresence, useSignedImageUrls } from "@/lib/chat/hooks";
import { removeChatImage, uploadChatImage } from "@/lib/chat/images";
import { mapRoomRow, upsertMessage } from "@/lib/chat/mapping";
import type { ChatMessage } from "@/lib/chat/types";
import { previewOf } from "@/lib/chat/utils";

type Room = {
  id: string;
  title: string;
  topic: string | null;
  description: string | null;
  creator_id: string;
};

type ProfileLite = { id: string; full_name: string | null };

const PAGE_LIMIT = 300;

export default function DebateRoomPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const params = useParams();
  const roomId = params.id as string;

  const [myId, setMyId] = useState<string | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [isMember, setIsMember] = useState(false);
  const [memberCount, setMemberCount] = useState(0);
  const [joining, setJoining] = useState(false);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [namesById, setNamesById] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const retryPayloads = useRef<Map<string, { payload: ComposerPayload; replyTo: string | null }>>(new Map());
  const messagesRef = useRef<ChatMessage[]>([]);
  messagesRef.current = messages;
  const namesRef = useRef<Record<string, string>>({});
  namesRef.current = namesById;

  const { online, typing, notifyTyping, stopTyping } = useChatPresence(supabase, `room:${roomId}`, isMember ? myId : null);
  const resolveImage = useSignedImageUrls(supabase, useMemo(() => messages.map((m) => m.imagePath), [messages]));

  const showToast = useCallback((text: string) => {
    setToast(text);
    setTimeout(() => setToast((t) => (t === text ? null : t)), 3500);
  }, []);

  const loadNames = useCallback(
    async (userIds: string[]) => {
      const unique = Array.from(new Set(userIds)).filter((id) => !namesRef.current[id]);
      if (unique.length === 0) return;
      const { data } = await supabase.from("public_profiles").select("id, full_name").in("id", unique);
      setNamesById((prev) => {
        const next = { ...prev };
        (data ?? []).forEach((p: ProfileLite) => { next[p.id] = p.full_name || "İstifadəçi"; });
        return next;
      });
    },
    [supabase]
  );

  const loadMessages = useCallback(async () => {
    const { data } = await supabase
      .from("debate_messages")
      .select("*")
      .eq("room_id", roomId)
      .order("created_at", { ascending: false })
      .limit(PAGE_LIMIT);
    const list = ((data ?? []) as unknown[]).reverse().map(mapRoomRow);
    setMessages(list);
    await loadNames(list.map((m) => m.senderId));
  }, [supabase, roomId, loadNames]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push("/login"); return; }
      if (!alive) return;
      setMyId(user.id);

      const { data: roomData } = await supabase.from("debate_rooms").select("*").eq("id", roomId).maybeSingle();
      setRoom(roomData as Room | null);

      const { data: members } = await supabase.from("debate_members").select("user_id").eq("room_id", roomId);
      const memberIds = (members ?? []).map((m: { user_id: string }) => m.user_id);
      setMemberCount(memberIds.length);
      const member = memberIds.includes(user.id);
      setIsMember(member);
      if (member) await loadMessages();
      if (alive) setLoading(false);
    })();
    return () => { alive = false; };
  }, [supabase, router, roomId, loadMessages]);

  useEffect(() => {
    if (!isMember) return;
    const channel = supabase
      .channel(`debate-${roomId}-${Math.random().toString(36).slice(2, 8)}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "debate_messages", filter: `room_id=eq.${roomId}` },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (payload: any) => {
          const msg = mapRoomRow(payload.new);
          setMessages((prev) => upsertMessage(prev, msg));
          loadNames([msg.senderId]);
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "debate_messages", filter: `room_id=eq.${roomId}` },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (payload: any) => setMessages((prev) => upsertMessage(prev, mapRoomRow(payload.new)))
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [supabase, isMember, roomId, loadNames]);

  // "yazır..." edənlərin adlarını yüklə
  const typingIds = useMemo(() => Array.from(typing), [typing]);
  useEffect(() => { if (typingIds.length) loadNames(typingIds); }, [typingIds, loadNames]);

  async function joinRoom() {
    if (!myId || joining) return;
    setJoining(true);
    const { error } = await supabase.from("debate_members").insert({ room_id: roomId, user_id: myId, role: "member" });
    if (!error) {
      setIsMember(true);
      setMemberCount((c) => c + 1);
      await loadMessages();
    } else {
      showToast("Otağa qoşulmaq alınmadı.");
    }
    setJoining(false);
  }

  const send = useCallback(
    async (payload: ComposerPayload, replyId: string | null, existingTempId?: string) => {
      if (!myId) return;
      const tempId = existingTempId ?? `tmp-${crypto.randomUUID()}`;
      retryPayloads.current.set(tempId, { payload, replyTo: replyId });
      const temp: ChatMessage = {
        id: tempId,
        senderId: myId,
        content: payload.text,
        createdAt: new Date().toISOString(),
        replyTo: replyId,
        imagePath: null,
        editedAt: null,
        deletedAt: null,
        localPreview: payload.file ? URL.createObjectURL(payload.file) : null,
        pending: true,
      };
      setMessages((prev) => upsertMessage(prev, { ...temp, failed: false }));

      let uploaded: string | null = null;
      try {
        if (payload.file) uploaded = await uploadChatImage(supabase, roomId, payload.file);
        const { data, error } = await supabase
          .from("debate_messages")
          .insert({ room_id: roomId, user_id: myId, content: payload.text, reply_to: replyId, image_path: uploaded })
          .select("*")
          .single();
        if (error || !data) throw error ?? new Error("send failed");
        retryPayloads.current.delete(tempId);
        if (temp.localPreview) URL.revokeObjectURL(temp.localPreview);
        setMessages((prev) => upsertMessage(prev.filter((m) => m.id !== tempId), mapRoomRow(data)));
      } catch (e) {
        if (uploaded) await removeChatImage(supabase, uploaded);
        setMessages((prev) => prev.map((m) => (m.id === tempId ? { ...m, pending: false, failed: true } : m)));
        showToast(e instanceof Error && e.message.startsWith("Şəkil") ? e.message : "Mesaj göndərilmədi. Yenidən cəhd et.");
      }
    },
    [supabase, roomId, myId, showToast]
  );

  const handleSend = useCallback(
    async (payload: ComposerPayload) => {
      const rid = replyTo?.id ?? null;
      setReplyTo(null);
      stopTyping();
      await send(payload, rid);
    },
    [send, replyTo, stopTyping]
  );

  const handleRetry = useCallback(
    (m: ChatMessage) => {
      const saved = retryPayloads.current.get(m.id);
      if (saved) send(saved.payload, saved.replyTo, m.id);
    },
    [send]
  );

  const submitEdit = useCallback(
    async (id: string, text: string) => {
      const prev = messagesRef.current.find((m) => m.id === id);
      setEditing(null);
      if (!prev || prev.content === text) return;
      setMessages((list) => list.map((m) => (m.id === id ? { ...m, content: text, editedAt: new Date().toISOString() } : m)));
      const { error } = await supabase.rpc("edit_debate_message", { p_id: id, p_content: text });
      if (error) {
        setMessages((list) => list.map((m) => (m.id === id ? prev : m)));
        showToast(error.message.includes("expired") ? "Redaktə vaxtı (30 dəq) bitib." : "Redaktə alınmadı.");
      }
    },
    [supabase, showToast]
  );

  const deleteForAll = useCallback(
    async (m: ChatMessage) => {
      setMessages((list) => list.map((x) => (x.id === m.id ? { ...x, deletedAt: new Date().toISOString(), content: "", imagePath: null } : x)));
      const { data, error } = await supabase.rpc("delete_debate_message", { p_id: m.id });
      if (error) {
        setMessages((list) => list.map((x) => (x.id === m.id ? m : x)));
        showToast("Mesaj silinmədi.");
        return;
      }
      await removeChatImage(supabase, (data as string | null) ?? m.imagePath);
    },
    [supabase, showToast]
  );

  const nameOf = useCallback((id: string) => (id === myId ? "Sən" : namesById[id] || "İstifadəçi"), [myId, namesById]);

  if (loading) {
    return (
      <div className="ld-page flex h-[calc(100dvh-4rem)] items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#FF6B2B] border-t-transparent" />
      </div>
    );
  }

  if (!room) {
    return (
      <main className="ld-page flex h-[calc(100dvh-4rem)] flex-col items-center justify-center gap-4 px-6 text-center">
        <MessagesSquare size={42} className="text-white/25" />
        <p className="text-white/55">Otaq tapılmadı.</p>
        <Link href="/debates" className="ld-btn ld-btn-primary px-5 py-2.5 text-[13.5px]">Otaqlara qayıt</Link>
      </main>
    );
  }

  const onlineCount = online.size + (isMember ? 1 : 0);
  const typingNames = typingIds.map((id) => namesById[id] || "İstifadəçi");

  return (
    <main className="ld-page relative flex h-[calc(100dvh-4rem)] flex-col overflow-hidden">
      <div className="ld-aurora pointer-events-none absolute inset-0 opacity-60" />

      <header className="relative z-10 flex items-center gap-3 border-b border-white/[0.07] bg-[#080C18]/85 px-3 py-2.5 backdrop-blur-md sm:px-4">
        <Link href="/debates" className="flex h-9 w-9 items-center justify-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white" aria-label="Geri">
          <ArrowLeft size={19} />
        </Link>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#00D4FF]/12 text-[#00D4FF]">
          <MessagesSquare size={20} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="ld-heading truncate text-[15px] font-bold leading-tight">{room.title}</p>
          <p className="truncate text-[12px] leading-tight text-white/40">
            {room.topic && <span className="text-[#00D4FF]">{room.topic} · </span>}
            {typingNames.length > 0 ? (
              <span className="font-semibold text-[#34D399]">{typingNames.length === 1 ? `${typingNames[0]} yazır...` : `${typingNames.length} nəfər yazır...`}</span>
            ) : isMember ? (
              <span>{onlineCount} online</span>
            ) : (
              <span>{memberCount} üzv</span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-[12px] text-white/55">
          <Users size={13} /> {memberCount}
        </div>
        <button
          onClick={() => window.dispatchEvent(new CustomEvent("ld:feedback", { detail: "report" }))}
          className="flex h-9 w-9 items-center justify-center rounded-full text-white/40 transition hover:bg-white/10 hover:text-white"
          aria-label="Şikayət et"
          title="Şikayət et"
        >
          <Flag size={16} />
        </button>
      </header>

      {!isMember ? (
        <div className="relative z-[1] flex flex-1 items-center justify-center px-5">
          <div className="ld-glass ld-fade-up w-full max-w-[440px] rounded-3xl p-7 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#00D4FF]/10 text-[#00D4FF]">
              <MessagesSquare size={26} />
            </div>
            <h2 className="text-[19px] font-bold">{room.title}</h2>
            {room.topic && <span className="mt-2 inline-block rounded-full bg-[#00D4FF]/10 px-2.5 py-1 text-[11.5px] font-semibold text-[#00D4FF]">{room.topic}</span>}
            {room.description && <p className="mx-auto mt-4 max-w-[360px] text-[14px] leading-relaxed text-white/55">{room.description}</p>}
            <p className="mt-4 flex items-center justify-center gap-1.5 text-[12.5px] text-white/40"><Users size={14} /> {memberCount} üzv</p>
            <button onClick={joinRoom} disabled={joining} className="ld-btn ld-btn-primary mt-6 w-full py-3 text-[14.5px]">
              <DoorOpen size={17} /> {joining ? "Qoşulur..." : "Otağa qoşul"}
            </button>
            <p className="mt-3 text-[11.5px] text-white/30">Qoşulduqdan sonra mesajları görə və yaza bilərsən.</p>
          </div>
        </div>
      ) : (
        <>
          {messages.length === 0 ? (
            <div className="relative z-[1] flex flex-1 flex-col items-center justify-center px-6 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FF6B2B]/10 text-[#FF6B2B]"><MessagesSquare size={28} /></div>
              <p className="text-[17px] font-bold">Müzakirəni sən başlat</p>
              <p className="mt-1 max-w-[320px] text-[13px] leading-relaxed text-white/45">{room.description || "Bu otaqda hələ mesaj yoxdur. İlk fikri yaz."}</p>
            </div>
          ) : (
            <div className="relative z-[1] flex min-h-0 flex-1 flex-col">
              <MessageList
                messages={messages}
                myId={myId!}
                nameOf={nameOf}
                showNames
                resolveImage={resolveImage}
                onOpenImage={setLightbox}
                onReply={(m) => { setEditing(null); setReplyTo(m); }}
                onEdit={(m) => { setReplyTo(null); setEditing(m); }}
                onDeleteForAll={deleteForAll}
                onRetry={handleRetry}
                initialKey={roomId}
                typingNames={typingNames}
              />
            </div>
          )}
          <div className="relative z-10">
            <Composer
              placeholder="Fikrini yaz..."
              replyTo={replyTo ? { name: nameOf(replyTo.senderId), preview: previewOf(replyTo) } : null}
              editing={editing ? { id: editing.id, content: editing.content } : null}
              onCancelReply={() => setReplyTo(null)}
              onCancelEdit={() => setEditing(null)}
              onSend={handleSend}
              onSubmitEdit={submitEdit}
              onTyping={notifyTyping}
              autoFocusKey={roomId}
            />
          </div>
        </>
      )}

      {toast && (
        <div className="absolute left-1/2 top-20 z-[80] flex -translate-x-1/2 items-center gap-2 rounded-xl border border-[#F87171]/30 bg-[#2A1416] px-4 py-2.5 text-[13px] text-[#FFB4B4] shadow-xl ld-pop" role="alert">
          {toast}
          <button onClick={() => setToast(null)} aria-label="Bağla"><X size={14} /></button>
        </div>
      )}

      <ImageLightbox url={lightbox} onClose={() => setLightbox(null)} />
    </main>
  );
}
