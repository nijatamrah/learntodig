"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ImagePlus, Pencil, Reply, Send, X } from "lucide-react";
import { MAX_MESSAGE_LENGTH } from "@/lib/chat/types";
import { validateImage } from "@/lib/chat/images";

export type ComposerPayload = { text: string; file: File | null };

export default function Composer({
  placeholder = "Mesaj yaz...",
  allowImages = true,
  replyTo,
  editing,
  onCancelReply,
  onCancelEdit,
  onSend,
  onSubmitEdit,
  onTyping,
  autoFocusKey,
}: {
  placeholder?: string;
  allowImages?: boolean;
  replyTo?: { name: string; preview: string } | null;
  editing?: { id: string; content: string } | null;
  onCancelReply?: () => void;
  onCancelEdit?: () => void;
  onSend: (p: ComposerPayload) => void | Promise<void>;
  onSubmitEdit: (id: string, text: string) => void | Promise<void>;
  onTyping?: () => void;
  autoFocusKey?: string | number | null;
}) {
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const resize = useCallback(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 140) + "px";
  }, []);

  // Redaktə rejiminə girəndə mətni doldur
  useEffect(() => {
    if (editing) {
      setText(editing.content);
      setFile(null);
      requestAnimationFrame(() => { taRef.current?.focus(); resize(); });
    }
  }, [editing, resize]);

  useEffect(() => {
    if (replyTo || autoFocusKey != null) taRef.current?.focus();
  }, [replyTo, autoFocusKey]);

  useEffect(() => {
    if (!file) { setPreviewUrl(null); return; }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => { resize(); }, [text, resize]);

  function pick(f: File | null | undefined) {
    if (!f || !allowImages || editing) return;
    const err = validateImage(f);
    if (err) { setError(err); return; }
    setError(null);
    setFile(f);
    taRef.current?.focus();
  }

  const trimmed = text.trim();
  const canSend = editing ? trimmed.length > 0 : trimmed.length > 0 || !!file;

  async function submit() {
    if (!canSend) return;
    if (text.length > MAX_MESSAGE_LENGTH) { setError(`Mesaj çox uzundur (maks. ${MAX_MESSAGE_LENGTH} simvol).`); return; }
    setError(null);
    if (editing) {
      const id = editing.id;
      setText("");
      await onSubmitEdit(id, trimmed);
      return;
    }
    const payload = { text: trimmed, file };
    setText("");
    setFile(null);
    await onSend(payload);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    } else if (e.key === "Escape") {
      if (editing) { setText(""); onCancelEdit?.(); }
      else if (replyTo) onCancelReply?.();
    }
  }

  function onPaste(e: React.ClipboardEvent) {
    const item = Array.from(e.clipboardData.items).find((i) => i.kind === "file" && i.type.startsWith("image/"));
    if (item) { e.preventDefault(); pick(item.getAsFile()); }
  }

  return (
    <div
      className={`relative border-t border-white/[0.07] bg-[#080C18]/95 backdrop-blur px-3 pb-3 pt-2 transition-colors ${dragOver ? "bg-[#0F1A30]" : ""}`}
      onDragOver={(e) => { if (allowImages && !editing) { e.preventDefault(); setDragOver(true); } }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => { e.preventDefault(); setDragOver(false); pick(e.dataTransfer.files?.[0]); }}
    >
      <div className="mx-auto w-full max-w-[760px]">
        {(replyTo || editing) && (
          <div className="mb-2 flex items-center gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.04] px-3 py-2 ld-pop">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FF6B2B]/15 text-[#FF6B2B]">
              {editing ? <Pencil size={14} /> : <Reply size={14} />}
            </div>
            <div className="min-w-0 flex-1 border-l-2 border-[#FF6B2B] pl-2.5">
              <p className="text-[11.5px] font-semibold text-[#FF8F5C]">
                {editing ? "Mesajı redaktə et" : `${replyTo?.name} mesajına cavab`}
              </p>
              <p className="truncate text-[12.5px] text-white/50">{editing ? editing.content : replyTo?.preview}</p>
            </div>
            <button
              onClick={() => { if (editing) { setText(""); onCancelEdit?.(); } else onCancelReply?.(); }}
              className="rounded-full p-1.5 text-white/40 transition hover:bg-white/10 hover:text-white"
              aria-label="Ləğv et"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {previewUrl && (
          <div className="mb-2 flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.04] p-2 ld-pop">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewUrl} alt="Seçilmiş şəkil" className="h-16 w-16 rounded-lg object-cover" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] text-white/70">{file?.name}</p>
              <p className="text-[11.5px] text-white/40">{file ? (file.size / 1024 / 1024).toFixed(1) : 0} MB · göndərməzdən əvvəl kiçildiləcək</p>
            </div>
            <button onClick={() => setFile(null)} className="rounded-full p-1.5 text-white/40 hover:bg-white/10 hover:text-white" aria-label="Şəkli çıxar">
              <X size={15} />
            </button>
          </div>
        )}

        {error && <p className="mb-1.5 px-1 text-[12px] text-[#F87171]" role="alert">{error}</p>}

        <div className="flex items-end gap-2">
          {allowImages && !editing && (
            <>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }}
              />
              <button
                onClick={() => fileRef.current?.click()}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white/55 transition hover:bg-white/[0.08] hover:text-[#00D4FF]"
                aria-label="Şəkil əlavə et"
                title="Şəkil əlavə et"
              >
                <ImagePlus size={20} />
              </button>
            </>
          )}
          <textarea
            ref={taRef}
            value={text}
            rows={1}
            maxLength={MAX_MESSAGE_LENGTH + 200}
            placeholder={file ? "Başlıq əlavə et..." : placeholder}
            onChange={(e) => { setText(e.target.value); if (e.target.value) onTyping?.(); }}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            className="ld-input ld-scroll min-h-[44px] flex-1 resize-none rounded-[1.4rem] px-4 py-[11px] leading-snug"
          />
          <button
            onClick={submit}
            disabled={!canSend}
            className="ld-btn ld-btn-primary h-11 w-11 shrink-0 !rounded-full"
            aria-label={editing ? "Yadda saxla" : "Göndər"}
          >
            {editing ? <Check size={18} /> : <Send size={17} className="-ml-0.5" />}
          </button>
        </div>
        {text.length > MAX_MESSAGE_LENGTH - 300 && (
          <p className={`mt-1 px-2 text-right text-[11px] ${text.length > MAX_MESSAGE_LENGTH ? "text-[#F87171]" : "text-white/35"}`}>
            {text.length}/{MAX_MESSAGE_LENGTH}
          </p>
        )}
      </div>
    </div>
  );
}
