"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { Bug, Check, Lightbulb, MessageSquarePlus, MessageCircle, X } from "lucide-react";
import { createClient } from "@/utils/supabase/client";

type Kind = "bug" | "idea" | "other";
const KINDS: { id: Kind; label: string; icon: typeof Bug }[] = [
  { id: "bug", label: "Xəta", icon: Bug },
  { id: "idea", label: "Təklif", icon: Lightbulb },
  { id: "other", label: "Digər", icon: MessageCircle },
];
const HIDE_ON = ["/login", "/register", "/forgot-password", "/reset-password", "/admin"];

export default function FeedbackButton() {
  const supabase = useMemo(() => createClient(), []);
  const pathname = usePathname();
  const [authed, setAuthed] = useState(false);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>("bug");
  const [text, setText] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error" | "limit">("idle");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setAuthed(!!data.user), () => setAuthed(false));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setAuthed(!!s?.user));
    return () => sub.subscription.unsubscribe();
  }, [supabase]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!authed || HIDE_ON.some((p) => pathname?.startsWith(p))) return null;

  async function send() {
    if (text.trim().length < 3 || state === "sending") return;
    setState("sending");
    const { error } = await supabase.rpc("submit_feedback", {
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
                      className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition ${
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
                  placeholder={kind === "bug" ? "Nə baş verdi? Nəyi gözləyirdin?" : kind === "idea" ? "Nəyi əlavə etmək və ya dəyişmək olar?" : "Nə düşünürsən?"}
                  className="ld-input w-full resize-none"
                />
                <p className="mt-1 text-xs text-white/40">Səhifə və cihaz məlumatı avtomatik əlavə olunur.</p>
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
