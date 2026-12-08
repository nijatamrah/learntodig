"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { CHAT_BUCKET } from "./images";

/** Şəkil path-larını private bucket-dan imzalı URL-ə çevirir (1 saat, keş ilə). */
export function useSignedImageUrls(supabase: SupabaseClient, paths: (string | null)[]) {
  const cache = useRef<Map<string, { url: string; exp: number }>>(new Map());
  const [, force] = useState(0);
  const key = useMemo(() => Array.from(new Set(paths.filter(Boolean) as string[])).sort().join("|"), [paths]);

  useEffect(() => {
    const now = Date.now();
    const need = key
      .split("|")
      .filter(Boolean)
      .filter((p) => {
        const c = cache.current.get(p);
        return !c || c.exp < now + 60_000;
      });
    if (need.length === 0) return;
    let cancelled = false;
    supabase.storage
      .from(CHAT_BUCKET)
      .createSignedUrls(need, 3600)
      .then(({ data }) => {
        if (cancelled || !data) return;
        for (const row of data) {
          if (row.path && row.signedUrl) cache.current.set(row.path, { url: row.signedUrl, exp: Date.now() + 3600_000 });
        }
        force((n) => n + 1);
      });
    return () => { cancelled = true; };
  }, [supabase, key]);

  return useCallback((path: string | null) => (path ? cache.current.get(path)?.url ?? null : null), []);
}

type PresenceState = Record<string, { typing?: boolean }[]>;

/**
 * Private realtime kanal: kimlərin online olduğu və kimin "yazır..." olduğu.
 * Kanal açılmasa (SQL-in realtime hissəsi tətbiq olunmayıbsa) səssizcə işləməyə davam edir.
 */
export function useChatPresence(supabase: SupabaseClient, topic: string, myId: string | null) {
  const [online, setOnline] = useState<Set<string>>(new Set());
  const [typing, setTyping] = useState<Set<string>>(new Set());
  const channelRef = useRef<RealtimeChannel | null>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSent = useRef(0);
  const subscribed = useRef(false);

  useEffect(() => {
    if (!myId) return;
    const channel = supabase.channel(topic, { config: { private: true, presence: { key: myId } } });
    channelRef.current = channel;

    const sync = () => {
      const state = channel.presenceState() as PresenceState;
      const on = new Set<string>();
      const ty = new Set<string>();
      for (const [uid, metas] of Object.entries(state)) {
        if (uid === myId) continue;
        on.add(uid);
        if (metas.some((m) => m.typing)) ty.add(uid);
      }
      setOnline(on);
      setTyping(ty);
    };

    channel
      .on("presence", { event: "sync" }, sync)
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          subscribed.current = true;
          await channel.track({ typing: false, at: Date.now() });
        }
      });

    return () => {
      subscribed.current = false;
      if (typingTimer.current) clearTimeout(typingTimer.current);
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [supabase, topic, myId]);

  /** Çağırılan hər klaviatura hadisəsində; özü throttle edir və 2.5 san sonra "yazmır"a qaytarır. */
  const notifyTyping = useCallback(() => {
    const ch = channelRef.current;
    if (!ch || !subscribed.current) return;
    const now = Date.now();
    if (now - lastSent.current > 1500) {
      lastSent.current = now;
      ch.track({ typing: true, at: now });
    }
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      lastSent.current = 0;
      ch.track({ typing: false, at: Date.now() });
    }, 2500);
  }, []);

  const stopTyping = useCallback(() => {
    const ch = channelRef.current;
    if (typingTimer.current) clearTimeout(typingTimer.current);
    lastSent.current = 0;
    if (ch && subscribed.current) ch.track({ typing: false, at: Date.now() });
  }, []);

  return { online, typing, notifyTyping, stopTyping };
}

/** Oxunmamış mesajların ümumi sayı (Navbar üçün) + real vaxt yeniləmə. */
export function useUnreadTotal(supabase: SupabaseClient, myId: string | null) {
  const [total, setTotal] = useState(0);
  useEffect(() => {
    if (!myId) { setTotal(0); return; }
    let alive = true;
    const load = async () => {
      const { data, error } = await supabase.rpc("get_unread_counts");
      if (!alive || error) return;
      setTotal((data ?? []).reduce((s: number, r: { unread: number }) => s + Number(r.unread), 0));
    };
    load();
    const ch = supabase
      .channel(`unread-${myId}-${Math.random().toString(36).slice(2, 10)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, load)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages" }, load)
      .subscribe();
    return () => { alive = false; supabase.removeChannel(ch); };
  }, [supabase, myId]);
  return total;
}
