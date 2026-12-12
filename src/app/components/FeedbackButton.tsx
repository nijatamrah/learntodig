"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Bug, Check, Flag, ImagePlus, Lightbulb, MessageSquarePlus, MessageCircle, X } from "lucide-react";
import { createClient } from "@/utils/supabase/client";

type Kind = "bug" | "idea" | "other" | "report";
const KINDS: { id: Kind; label: string; icon: typeof Bug }[] = [
  { id: "bug", label: "Xəta", icon: Bug },
  { id: "idea", label: "Təklif", icon: Lightbulb },
  { id: "other", label: "Digər", icon: MessageCircle },
  { id: "report", label: "Şikayət", icon: Flag },
];
// Şəkli göndərməzdən əvvəl kiçildirik (maks. 1600px, JPEG) ki, telefondan yükləmə sürətli olsun.
async function shrink(file: File): Promise<Blob | null> {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext("2d")?.drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((res) => c.toBlob((b) => res(b), "image/jpeg", 0.82));
  } catch {
    return null;
  }
}

const HIDE_ON = ["/login", "/register", "/forgot-password", "/reset-password", "/admin"];

export default function FeedbackButton() {
  const supabase = useMemo(() => createClient(), []);
  const pathname = usePathname();
  const [authed, setAuthed] = useState(false);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>("bug");
  const [text, setText] = useState("");
  const [shot, setShot] = useState<{ blob: Blob; url: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<"idle" | "sending" | "done" | "error" | "limit">("idle");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setAuthed(!!data.user), () => setAuthed(false));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setAuthed(!!s?.user));
    return () => sub.subscription.unsubscribe();
  }, [supabase]);

  // Başqa komponentlər (məs. debat otağındakı "Şikayət et") pəncərəni bu hadisə ilə açır
  useEffect(() => {
    const h = (e: Event) => {
      const k = (e as CustomEvent<Kind>).detail;
      setKind(k && KINDS.some((x) => x.id === k) ? k : "bug");
      setOpen(true);
    };
    window.addEventListener("ld:feedback", h);
    return () => window.removeEventListener("ld:feedback", h);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!authed || HIDE_ON.some((p) => pathname?.startsWith(p))) return null;

  async function pick(f: File | undefined) {
    if (!f || !f.type.startsWith("image/")) return;
    const blob = await shrink(f);
    if (!blob || blob.size > 2 * 1024 * 1024) return;
    if (shot) URL.revokeObjectURL(shot.url);
    setShot({ blob, url: URL.createObjectURL(blob) });
  }

  function clearShot() {
    if (shot) URL.revokeObjectURL(shot.url);
    setShot(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function send() {
    if (text.trim().length < 3 || state === "sending") return;
    setState("sending");
    let imagePath: string | null = null;
    if (shot) {
      const { data: u } = await supabase.auth.getUser();
      if (u.user) {
        const path = `${u.user.id}/${Date.now()}.jpg`;
        const up = await supabase.storage.from("feedback-shots").upload(path, shot.blob, { contentType: "image/jpeg" });
        if (!up.error) imagePath = path; // şəkil alınmasa da mətn göndərilir
      }
    }
    const { error } = await supabase.rpc("submit_feedback", {
      p_image: imagePath,
      p_kind: kind,
      p_message: text.trim(),
      p_page: pathname ?? null,
      p_ua: typeof navigator !== "undefined" ? `${navigator.userAgent} | ${window.innerWidth}x${window.innerHeight}` : null,
    });
    if (error) {
      setState(error.code === "54000" ? "limit" : "error");
      return;
    }
    setState("done");
    setText("");
    clearShot();
  }

  function close() {
    setOpen(false);
    setTimeout(() => setState("idle"), 200);
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label="Fikrini yaz"
        className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-full border border-white/10 bg-[#111A2E]/95 px-4 py-2.5 text-sm font-medium text-white/80 shadow-lg backdrop-blur transition hover:border-[#FF6B2B]/50 hover:text-white"
      >
        <MessageSquarePlus className="h-4 w-4 text-[#FF6B2B]" />
        <span className="hidden sm:inline">Fikrini yaz</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center" onClick={close}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Fikrini yaz"
            className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0F1629] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-1 flex items-start justify-between gap-4">
              <h2 className="text-lg font-bold text-white">Nə düşünürsən, yaz</h2>
              <button onClick={close} aria-label="Bağla" className="text-white/50 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            {state === "done" ? (
              <div className="py-8 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#34D399]/15">
                  <Check className="h-6 w-6 text-[#34D399]" />
                </div>
                <p className="font-semibold text-white">Təşəkkür edirik, mesajın bizə çatdı.</p>
                <p className="mt-1 text-sm text-white/60">Komanda oxuyacaq və həll etmək üçün əlindən gələni edəcək.</p>
                <button onClick={close} className="ld-btn ld-btn-ghost mt-5">Bağla</button>
              </div>
            ) : (
              <>
                <p className="mb-4 text-sm leading-relaxed text-white/60">
                  Xəta, çatışmazlıq, təklif və ya ağlına gələn hər şey. Nə yazsan oxunacaq, komanda hər birinə baxır və həll etmək üçün əlindən gələni edir.
                </p>
                <div className="mb-3 flex gap-2">
                  {KINDS.map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      onClick={() => setKind(id)}
                      className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[13px] font-medium transition ${
                        kind === id ? "border-[#FF6B2B] bg-[#FF6B2B]/15 text-white" : "border-white/10 text-white/60 hover:text-white"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {label}
                    </button>
                  ))}
                </div>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value.slice(0, 2000))}
                  rows={5}
                  placeholder={kind === "bug" ? "Nə baş verdi? Nəyi gözləyirdin?" : kind === "idea" ? "Nəyi əlavə etmək və ya dəyişmək olar?" : kind === "report" ? "Nə baş verdi? Kim və ya hansı mesaj/otaq? (səhifə ünvanı avtomatik əlavə olunur)" : "Nə düşünürsən?"}
                  className="ld-input w-full resize-none"
                />
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
                {shot ? (
                  <div className="mt-2 flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={shot.url} alt="Əlavə olunan ekran görüntüsü" className="h-14 w-14 rounded-lg border border-white/10 object-cover" />
                    <button onClick={clearShot} className="text-sm text-white/60 hover:text-white">Şəkli sil</button>
                  </div>
                ) : (
                  <button onClick={() => fileRef.current?.click()} className="mt-2 inline-flex items-center gap-2 text-sm text-white/60 transition hover:text-white">
                    <ImagePlus className="h-4 w-4 text-[#FF6B2B]" />
                    Ekran görüntüsü əlavə et (məcburi deyil)
                  </button>
                )}
                <p className="mt-2 text-xs text-white/40">Səhifə və cihaz məlumatı avtomatik əlavə olunur.</p>
                {state === "error" && <p className="mt-2 text-sm text-red-400">Göndərmək alınmadı, bir az sonra yenə yoxla.</p>}
                {state === "limit" && <p className="mt-2 text-sm text-amber-300">Qısa müddətdə çox mesaj göndərdin, bir az sonra yenə yaz.</p>}
                <button
                  onClick={send}
                  disabled={text.trim().length < 3 || state === "sending"}
                  className="ld-btn ld-btn-primary mt-4 w-full disabled:opacity-50"
                >
                  {state === "sending" ? "Göndərilir..." : "Göndər"}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
