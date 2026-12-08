import type { ChatMessage, Reaction } from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any */
export function mapDmRow(r: any): ChatMessage {
  return {
    id: r.id,
    senderId: r.sender_id,
    content: r.content ?? "",
    createdAt: r.created_at,
    replyTo: r.reply_to ?? null,
    imagePath: r.image_path ?? null,
    editedAt: r.edited_at ?? null,
    deletedAt: r.deleted_at ?? null,
    readAt: r.read_at ?? null,
  };
}

export function mapRoomRow(r: any): ChatMessage {
  return {
    id: r.id,
    senderId: r.user_id,
    content: r.content ?? "",
    createdAt: r.created_at,
    replyTo: r.reply_to ?? null,
    imagePath: r.image_path ?? null,
    editedAt: r.edited_at ?? null,
    deletedAt: r.deleted_at ?? null,
  };
}

export function reactionsFromRows(rows: any[]): Reaction[] {
  const out: Reaction[] = [];
  for (const r of rows) {
    for (const x of r.message_reactions ?? []) out.push({ messageId: r.id, userId: x.user_id, emoji: x.emoji });
  }
  return out;
}

/** id üzrə əlavə et/yenilə, createdAt üzrə sıralı saxla */
export function upsertMessage(list: ChatMessage[], msg: ChatMessage): ChatMessage[] {
  const idx = list.findIndex((m) => m.id === msg.id);
  if (idx >= 0) {
    const next = list.slice();
    next[idx] = { ...list[idx], ...msg };
    return next;
  }
  const next = [...list, msg];
  next.sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0));
  return next;
}
