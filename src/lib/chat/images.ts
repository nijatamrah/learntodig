import type { SupabaseClient } from "@supabase/supabase-js";

export const CHAT_BUCKET = "chat-images";
const MAX_INPUT_BYTES = 15 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif"];

export function validateImage(file: File): string | null {
  if (!ALLOWED.includes(file.type) && !file.type.startsWith("image/")) return "Yalnız şəkil faylı göndərmək olar.";
  if (file.size > MAX_INPUT_BYTES) return "Şəkil çox böyükdür (maks. 15 MB).";
  return null;
}

/** Şəkli brauzerdə kiçildir (maks. 1600px) və JPEG-ə çevirir — bucket limiti 5 MB-dır. */
export async function compressImage(file: File, maxSide = 1600, quality = 0.82): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error("Şəkil oxuna bilmədi.");
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Şəkil emal olunmadı.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();
  const blob: Blob | null = await new Promise((res) => canvas.toBlob(res, "image/jpeg", quality));
  if (!blob) throw new Error("Şəkil emal olunmadı.");
  return blob;
}

/** folderId = conversation_id və ya room_id (storage policy bunu yoxlayır). */
export async function uploadChatImage(supabase: SupabaseClient, folderId: string, file: File): Promise<string> {
  const blob = await compressImage(file);
  const path = `${folderId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from(CHAT_BUCKET).upload(path, blob, {
    contentType: "image/jpeg",
    cacheControl: "3600",
    upsert: false,
  });
  if (error) throw new Error("Şəkil yüklənmədi.");
  return path;
}

export async function removeChatImage(supabase: SupabaseClient, path: string | null | undefined) {
  if (!path) return;
  await supabase.storage.from(CHAT_BUCKET).remove([path]).catch(() => {});
}
