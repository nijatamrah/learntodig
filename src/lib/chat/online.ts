"use client";

import { useEffect, useState } from "react";
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";

/**
 * Sayt boyu "online" izləmə: Navbar giriş etmiş istifadəçi üçün bunu açıq saxlayır,
 * Mesajlar səhifəsi eyni kanalı oxuyur (bir kanal, çoxlu istifadəçi).
 * Kanal private-dir: yalnız giriş etmiş istifadəçilər qoşula bilər (SQL: chat_topic_allowed).
 */
let channel: RealtimeChannel | null = null;
let refs = 0;
let activeFor: string | null = null;
let current: Set<string> = new Set();
const listeners = new Set<(s: Set<string>) => void>();

function emit() {
  for (const l of listeners) l(current);
}

function open(supabase: SupabaseClient, myId: string) {
  activeFor = myId;
  const ch = supabase.channel("online", { config: { private: true, presence: { key: myId } } });
  channel = ch;
  ch.on("presence", { event: "sync" }, () => {
    const next = new Set<string>(Object.keys(ch.presenceState()));
    next.delete(myId);
    current = next;
    emit();
  }).subscribe(async (status) => {
    if (status === "SUBSCRIBED") await ch.track({ at: Date.now() });
  });
}

function close(supabase: SupabaseClient) {
  if (channel) supabase.removeChannel(channel);
  channel = null;
  activeFor = null;
  current = new Set();
  emit();
}

export function useOnlineUsers(supabase: SupabaseClient, myId: string | null): Set<string> {
  const [online, setOnline] = useState<Set<string>>(current);

  useEffect(() => {
    listeners.add(setOnline);
    return () => { listeners.delete(setOnline); };
  }, []);

  useEffect(() => {
    if (!myId) return;
    refs += 1;
    if (!channel || activeFor !== myId) {
      if (channel) close(supabase);
      open(supabase, myId);
    }
    setOnline(current);
    return () => {
      refs -= 1;
      if (refs <= 0) { refs = 0; close(supabase); }
    };
  }, [supabase, myId]);

  return online;
}
