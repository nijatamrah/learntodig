"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/utils/supabase/client";
import { ArrowLeft, MessageCircleOff, X } from "lucide-react";
import Avatar from "@/components/chat/Avatar";
import Composer, { type ComposerPayload } from "@/components/chat/Composer";
import MessageList from "@/components/chat/MessageList";
import ImageLightbox from "@/components/chat/ImageLightbox";
import { useChatPresence, useSignedImageUrls } from "@/lib/chat/hooks";
import { useOnlineUsers } from "@/lib/chat/online";
import { removeChatImage, uploadChatImage } from "@/lib/chat/images";
import { mapDmRow, reactionsFromRows, upsertMessage } from "@/lib/chat/mapping";
import type { ChatMessage, Reaction } from "@/lib/chat/types";
import { previewOf } from "@/lib/chat/utils";

const PAGE_LIMIT = 300;

export default function ConversationPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const params = useParams();
  const conversationId = params.id as string;

  const [myId, setMyId] = useState<string | null>(null);
  const [otherId, setOtherId] = useState<string | null>(null);
  const [otherName, setOtherName] = useState("İstifadəçi");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const retryPayloads = useRef<Map<string, { payload: ComposerPayload; replyTo: string | null }>>(new Map());
  const messagesRef = useRef<ChatMessage[]>([]);
  messagesRef.current = messages;

  const { online, typing, notifyTyping, stopTyping } = useChatPresence(supabase, `chat:${conversationId}`, myId);
  const globalOnline = useOnlineUsers(supabase, myId);
  const otherOnline = otherId ? globalOnline.has(otherId) || online.has(otherId) : false;
  const otherTyping = otherId ? typing.has(otherId) : false;

  const resolveImage = useSignedImageUrls(supabase, useMemo(() => messages.map((m) => m.imagePath), [messages]));

  const showToast = useCallback((text: string) => {
    setToast(text);
    setTimeout(() => setToast((t) => (t === text ? null : t)), 3500);
  }, []);

  // ───────── oxundu işarəsi ─────────
  const markReadTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const markRead = useCallback(() => {
    if (markReadTimer.current) clearTimeout(markReadTimer.current);
    markReadTimer.current = setTimeout(() => {
      if (document.visibilityState !== "visible") return;
      supabase.rpc("mark_conversation_read", { p_conv: conversationId }).then(() => {});
    }, 250);
  }, [supabase, conversationId]);

  // ───────── ilkin yükləmə ─────────
  useEffect(() => {
    let alive = true;
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push("/login"); return; }
      if (!alive) return;
      setMyId(user.id);

      const { data: convo } = await supabase
        .from("conversations")
        .select("user_a, user_b")
        .eq("id", conversationId)
        .maybeSingle();

      if (!convo) { setNotFound(true); setLoading(false); return; }

      const oid = convo.user_a === user.id ? convo.user_b : convo.user_a;
      setOtherId(oid);
      const { data: profile } = await supabase.from("public_profiles").select("full_name").eq("id", oid).maybeSingle();
      if (alive) setOtherName(profile?.full_name || "İstifadəçi");

      // reaksiyalarla birlikdə; SQL tətbiq olunmayıbsa sadə sorğuya qayıt
      let rows: unknown[] | null = null;
      const full = await supabase
        .from("messages")
        .select("*, message_reactions(user_id, emoji)")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: false })
        .limit(PAGE_LIMIT);
      if (!full.error) rows = full.data;
      else {
        const basic = await supabase
          .from("messages")
          .select("*")
          .eq("conversation_id", conversationId)
          .order("created_at", { ascending: false })
          .limit(PAGE_LIMIT);
        rows = basic.data;
      }
      if (!alive) return;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const list = ((rows ?? []) as any[])
        .filter((r) => !(Array.isArray(r.deleted_for) && r.deleted_for.includes(user.id)))
        .reverse();
      setMessages(list.map(mapDmRow));
      setReactions(reactionsFromRows(list));
      setLoading(false);
      markRead();
    }
    load();
    return () => { alive = false; };
  }, [supabase, router, conversationId, markRead]);

  // ───────── real vaxt ─────────
  useEffect(() => {
    if (!myId) return;
    const channel = supabase
      .channel(`messages-${conversationId}-${Math.random().toString(36).slice(2, 8)}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (payload: any) => {
          const msg = mapDmRow(payload.new);
          setMessages((prev) => upsertMessage(prev, msg));
          if (msg.senderId !== myId) markRead();
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (payload: any) => {
          const row = payload.new;
          if (Array.isArray(row.deleted_for) && row.deleted_for.includes(myId)) {
            setMessages((prev) => prev.filter((m) => m.id !== row.id));
            return;
          }
          setMessages((prev) => upsertMessage(prev, mapDmRow(row)));
        }
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "message_reactions" },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (payload: any) => {
          const known = new Set(messagesRef.current.map((m) => m.id));
          if (payload.eventType === "DELETE") {
            const o = payload.old;
            if (!o?.message_id || !known.has(o.message_id)) return;
            setReactions((prev) => prev.filter((r) => !(r.messageId === o.message_id && r.userId === o.user_id)));
          } else {
            const n = payload.new;
            if (!n || !known.has(n.message_id)) return;
            setReactions((prev) => [
              ...prev.filter((r) => !(r.messageId === n.message_id && r.userId === n.user_id)),
              { messageId: n.message_id, userId: n.user_id, emoji: n.emoji },
            ]);
          }
        }
      )
      .subscribe();

    const onVisible = () => { if (document.visibilityState === "visible") markRead(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      supabase.removeChannel(channel);
    };
  }, [supabase, conversationId, myId, markRead]);

  // ───────── göndərmə ─────────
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
        if (payload.file) uploaded = await uploadChatImage(supabase, conversationId, payload.file);
        const { data, error } = await supabase
          .from("messages")
          .insert({
            conversation_id: conversationId,
            sender_id: myId,
            content: payload.text,
            reply_to: replyId,
            image_path: uploaded,
          })
          .select("*")
          .single();
        if (error || !data) throw error ?? new Error("send failed");
        retryPayloads.current.delete(tempId);
        if (temp.localPreview) URL.revokeObjectURL(temp.localPreview);
        setMessages((prev) => upsertMessage(prev.filter((m) => m.id !== tempId), mapDmRow(data)));
      } catch (e) {
        if (uploaded) await removeChatImage(supabase, uploaded);
        setMessages((prev) => prev.map((m) => (m.id === tempId ? { ...m, pending: false, failed: true } : m)));
        showToast(e instanceof Error && e.message.startsWith("Şəkil") ? e.message : "Mesaj göndərilmədi. Yenidən cəhd et.");
      }
    },
    [supabase, conversationId, myId, showToast]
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

  // ───────── redaktə / silmə / reaksiya ─────────
  const submitEdit = useCallback(
    async (id: string, text: string) => {
      const prev = messagesRef.current.find((m) => m.id === id);
      setEditing(null);
      if (!prev || prev.content === text) return;
      setMessages((list) => list.map((m) => (m.id === id ? { ...m, content: text, editedAt: new Date().toISOString() } : m)));
      const { error } = await supabase.rpc("edit_message", { p_id: id, p_content: text });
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
      const { data, error } = await supabase.rpc("delete_message_for_everyone", { p_id: m.id });
      if (error) {
        setMessages((list) => list.map((x) => (x.id === m.id ? m : x)));
        showToast("Mesaj silinmədi.");
        return;
      }
      await removeChatImage(supabase, (data as string | null) ?? m.imagePath);
    },
    [supabase, showToast]
  );

  const deleteForMe = useCallback(
    async (m: ChatMessage) => {
      setMessages((list) => list.filter((x) => x.id !== m.id));
      const { error } = await supabase.rpc("delete_message_for_me", { p_id: m.id });
      if (error) { setMessages((list) => upsertMessage(list, m)); showToast("Mesaj silinmədi."); }
    },
    [supabase, showToast]
  );

  const react = useCallback(
    async (m: ChatMessage, emoji: string) => {
      if (!myId) return;
      const mine = reactions.find((r) => r.messageId === m.id && r.userId === myId);
      const before = reactions;
      if (mine && mine.emoji === emoji) {
        setReactions((prev) => prev.filter((r) => !(r.messageId === m.id && r.userId === myId)));
        const { error } = await supabase.from("message_reactions").delete().eq("message_id", m.id).eq("user_id", myId);
        if (error) { setReactions(before); showToast("Reaksiya silinmədi."); }
      } else {
        setReactions((prev) => [...prev.filter((r) => !(r.messageId === m.id && r.userId === myId)), { messageId: m.id, userId: myId, emoji }]);
        const { error } = await supabase
          .from("message_reactions")
          .upsert({ message_id: m.id, user_id: myId, emoji }, { onConflict: "message_id,user_id" });
        if (error) { setReactions(before); showToast("Reaksiya göndərilmədi."); }
      }
    },
    [supabase, myId, reactions, showToast]
  );

  const nameOf = useCallback((id: string) => (id === myId ? "Sən" : otherName), [myId, otherName]);

  if (loading) {
    return (
      <div className="ld-page flex h-[calc(100dvh-4rem)] items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#FF6B2B] border-t-transparent" />
      </div>
    );
  }

  if (notFound) {
    return (
      <main className="ld-page flex h-[calc(100dvh-4rem)] flex-col items-center justify-center gap-4 px-6 text-center">
        <MessageCircleOff size={42} className="text-white/25" />
        <p className="text-white/55">Bu söhbət tapılmadı və ya sənə aid deyil.</p>
        <Link href="/messages" className="ld-btn ld-btn-primary px-5 py-2.5 text-[13.5px]">Mesajlara qayıt</Link>
      </main>
    );
  }

  const status = otherTyping ? "yazır..." : otherOnline ? "online" : "oflayn";

  return (
    <main className="ld-page relative flex h-[calc(100dvh-4rem)] flex-col overflow-hidden">
      <div className="ld-aurora pointer-events-none absolute inset-0 opacity-60" />

      <header className="relative z-10 flex items-center gap-3 border-b border-white/[0.07] bg-[#080C18]/85 px-3 py-2.5 backdrop-blur-md sm:px-4">
        <Link href="/messages" className="flex h-9 w-9 items-center justify-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white" aria-label="Geri">
          <ArrowLeft size={19} />
        </Link>
        <Link href={otherId ? `/u/${otherId}` : "#"} className="flex min-w-0 flex-1 items-center gap-3">
          <Avatar name={otherName} seed={otherId ?? undefined} size={40} online={otherOnline} />
          <div className="min-w-0">
            <p className="ld-heading truncate text-[15px] font-bold leading-tight">{otherName}</p>
            <p className={`text-[12px] leading-tight ${otherTyping ? "font-semibold text-[#34D399]" : otherOnline ? "text-[#34D399]" : "text-white/40"}`}>
              {status}
            </p>
          </div>
        </Link>
      </header>

      {messages.length === 0 ? (
        <div className="relative z-[1] flex flex-1 flex-col items-center justify-center px-6 text-center">
          <Avatar name={otherName} seed={otherId ?? undefined} size={72} />
          <p className="ld-heading mt-4 text-[17px] font-bold">{otherName} ilə söhbətə başla</p>
          <p className="mt-1 max-w-[320px] text-[13px] leading-relaxed text-white/45">İlk mesajı yaz və ya şəkil göndər. Şəkillər yalnız bu söhbətin iştirakçılarına görünür.</p>
        </div>
      ) : (
        <div className="relative z-[1] flex min-h-0 flex-1 flex-col">
          <MessageList
            messages={messages}
            myId={myId!}
            nameOf={nameOf}
            reactions={reactions}
            resolveImage={resolveImage}
            onOpenImage={setLightbox}
            onReply={(m) => { setEditing(null); setReplyTo(m); }}
            onEdit={(m) => { setReplyTo(null); setEditing(m); }}
            onDeleteForAll={deleteForAll}
            onDeleteForMe={deleteForMe}
            onReact={react}
            onRetry={handleRetry}
            initialKey={conversationId}
            typingNames={otherTyping ? [otherName] : []}
          />
        </div>
      )}

      <div className="relative z-10">
        <Composer
          placeholder="Mesaj yaz..."
          replyTo={replyTo ? { name: nameOf(replyTo.senderId), preview: previewOf(replyTo) } : null}
          editing={editing ? { id: editing.id, content: editing.content } : null}
          onCancelReply={() => setReplyTo(null)}
          onCancelEdit={() => setEditing(null)}
          onSend={handleSend}
          onSubmitEdit={submitEdit}
          onTyping={notifyTyping}
          autoFocusKey={conversationId}
        />
      </div>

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
