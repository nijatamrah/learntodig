"use client";

import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Check, CheckCheck, ChevronDown, Clock, Copy, Pencil, Reply, RotateCw, Trash2, EyeOff } from "lucide-react";
import Avatar from "./Avatar";
import { EDIT_WINDOW_MS, QUICK_EMOJIS, type ChatMessage, type Reaction } from "@/lib/chat/types";
import { dayKey, dayLabel, formatTime, previewOf, splitLinks } from "@/lib/chat/utils";

type Props = {
  messages: ChatMessage[];
  myId: string;
  nameOf: (id: string) => string;
  showNames?: boolean;
  reactions?: Reaction[];
  resolveImage: (path: string | null) => string | null;
  onOpenImage: (url: string) => void;
  onReply: (m: ChatMessage) => void;
  onEdit: (m: ChatMessage) => void;
  onDeleteForAll: (m: ChatMessage) => void;
  onDeleteForMe?: (m: ChatMessage) => void;
  onReact?: (m: ChatMessage, emoji: string) => void;
  onRetry?: (m: ChatMessage) => void;
  /** true olanda ilk yükləmədə animasiyasız aşağı sürüşdür */
  initialKey: string;
  typingNames?: string[];
};

type Row =
  | { kind: "day"; key: string; label: string }
  | { kind: "msg"; m: ChatMessage; first: boolean; last: boolean };

function Ticks({ m }: { m: ChatMessage }) {
  if (m.failed) return <AlertCircle size={13} className="text-[#FFD2C0]" />;
  if (m.pending) return <Clock size={11} className="text-white/60" />;
  if (m.readAt) return <CheckCheck size={14} className="text-[#7DF0FF]" aria-label="Oxunub" />;
  return <Check size={13} className="text-white/65" aria-label="Göndərilib" />;
}

export default function MessageList(props: Props) {
  const {
    messages, myId, nameOf, showNames, reactions = [], resolveImage, onOpenImage,
    onReply, onEdit, onDeleteForAll, onDeleteForMe, onReact, onRetry, initialKey, typingNames = [],
  } = props;

  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const lastCount = useRef(0);
  const firstKey = useRef<string | null>(null);
  const [showJump, setShowJump] = useState(false);
  const [newBelow, setNewBelow] = useState(0);
  const [menu, setMenu] = useState<{ m: ChatMessage; x: number; y: number; up: boolean } | null>(null);
  const [confirmDel, setConfirmDel] = useState<ChatMessage | null>(null);
  const [copied, setCopied] = useState(false);

  const byId = useMemo(() => new Map(messages.map((m) => [m.id, m])), [messages]);

  const reactionsByMsg = useMemo(() => {
    const map = new Map<string, Map<string, { count: number; mine: boolean }>>();
    for (const r of reactions) {
      let inner = map.get(r.messageId);
      if (!inner) { inner = new Map(); map.set(r.messageId, inner); }
      const cur = inner.get(r.emoji) ?? { count: 0, mine: false };
      cur.count += 1;
      if (r.userId === myId) cur.mine = true;
      inner.set(r.emoji, cur);
    }
    return map;
  }, [reactions, myId]);

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    let prevDay = "";
    messages.forEach((m, i) => {
      const dk = dayKey(m.createdAt);
      if (dk !== prevDay) { out.push({ kind: "day", key: dk, label: dayLabel(m.createdAt) }); prevDay = dk; }
      const prev = messages[i - 1];
      const next = messages[i + 1];
      const sameAsPrev = prev && dayKey(prev.createdAt) === dk && prev.senderId === m.senderId &&
        new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() < 5 * 60_000;
      const sameAsNext = next && dayKey(next.createdAt) === dk && next.senderId === m.senderId &&
        new Date(next.createdAt).getTime() - new Date(m.createdAt).getTime() < 5 * 60_000;
      out.push({ kind: "msg", m, first: !sameAsPrev, last: !sameAsNext });
    });
    return out;
  }, [messages]);

  const scrollToBottom = useCallback((smooth: boolean) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  }, []);

  // İlk yükləmə / söhbət dəyişəndə
  useLayoutEffect(() => {
    if (firstKey.current !== initialKey && messages.length > 0) {
      firstKey.current = initialKey;
      lastCount.current = messages.length;
      scrollToBottom(false);
    }
  }, [initialKey, messages.length, scrollToBottom]);

  // Yeni mesaj gələndə
  useEffect(() => {
    if (firstKey.current !== initialKey) return;
    const added = messages.length - lastCount.current;
    lastCount.current = messages.length;
    if (added <= 0) return;
    const last = messages[messages.length - 1];
    if (atBottom.current || last.senderId === myId) {
      requestAnimationFrame(() => scrollToBottom(true));
    } else {
      setNewBelow((n) => n + added);
    }
  }, [messages, myId, initialKey, scrollToBottom]);

  function onScroll() {
    const el = scrollRef.current;
    if (!el) return;
    const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
    atBottom.current = dist < 80;
    setShowJump(dist > 320);
    if (dist < 80) setNewBelow(0);
    if (menu) setMenu(null);
  }

  // Menyu: kənar klik / Esc / resize
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("resize", close);
    document.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("resize", close); document.removeEventListener("keydown", onKey); };
  }, [menu]);

  function openMenu(e: React.MouseEvent, m: ChatMessage) {
    e.stopPropagation();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const width = 232;
    const mine = m.senderId === myId;
    let x = mine ? r.right - width : r.left;
    x = Math.max(8, Math.min(x, window.innerWidth - width - 8));
    const up = r.bottom + 300 > window.innerHeight;
    setMenu({ m, x, y: up ? r.top - 6 : r.bottom + 6, up });
  }

  function jumpTo(id: string) {
    const el = document.getElementById(`msg-${id}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.remove("ld-flash");
    void el.offsetWidth;
    el.classList.add("ld-flash");
  }

  async function copyText(text: string) {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard bloklanıb */ }
  }

  const canEdit = (m: ChatMessage) =>
    m.senderId === myId && !m.deletedAt && !m.pending && !m.failed &&
    Date.now() - new Date(m.createdAt).getTime() < EDIT_WINDOW_MS;

  return (
    <div className="relative flex-1 min-h-0">
      <div ref={scrollRef} onScroll={onScroll} className="ld-scroll h-full overflow-y-auto overscroll-contain">
        <div className="mx-auto flex min-h-full w-full max-w-[760px] flex-col justify-end px-3 pb-3 pt-6 sm:px-4">
          {rows.map((row) => {
            if (row.kind === "day") {
              return (
                <div key={`d-${row.key}`} className="sticky top-1 z-[1] my-3 flex justify-center">
                  <span className="rounded-full border border-white/[0.08] bg-[#0D1220]/90 px-3 py-1 text-[11.5px] font-medium text-white/55 backdrop-blur">
                    {row.label}
                  </span>
                </div>
              );
            }
            const { m, first, last } = row;
            const mine = m.senderId === myId;
            const deleted = !!m.deletedAt;
            const url = m.localPreview ?? resolveImage(m.imagePath);
            const orig = m.replyTo ? byId.get(m.replyTo) : undefined;
            const rx = reactionsByMsg.get(m.id);
            const hasText = m.content.trim().length > 0;

            return (
              <Fragment key={m.id}>
                <div
                  id={`msg-${m.id}`}
                  className={`group flex items-end gap-2 rounded-xl ${mine ? "flex-row-reverse" : ""} ${first ? "mt-2.5" : "mt-[3px]"}`}
                >
                  {!mine && showNames && (
                    <div className="w-8 shrink-0">{last && <Avatar name={nameOf(m.senderId)} seed={m.senderId} size={32} />}</div>
                  )}

                  <div className={`flex min-w-0 max-w-[82%] flex-col sm:max-w-[72%] ${mine ? "items-end" : "items-start"}`}>
                    {!mine && showNames && first && (
                      <span className="mb-0.5 px-1 text-[11.5px] font-semibold text-[#00D4FF]/85">{nameOf(m.senderId)}</span>
                    )}

                    <div className={`relative flex items-center gap-1 ${mine ? "flex-row-reverse" : ""}`}>
                      <div
                        className={[
                          "relative min-w-[64px] overflow-hidden px-3 pb-1.5 pt-2 text-[14px] leading-[1.45] shadow-sm",
                          mine ? "text-white" : "text-[#F0F4FF]",
                          deleted ? "bg-white/[0.03] border border-white/[0.07] !text-white/40" : mine ? "bg-gradient-to-br from-[#FF6B2B] to-[#F0521A]" : "bg-[#151D33] border border-white/[0.06]",
                          "rounded-2xl",
                          mine && last ? "rounded-br-md" : "",
                          !mine && last ? "rounded-bl-md" : "",
                          m.failed ? "!bg-[#4A1D1D] border border-[#F87171]/40" : "",
                        ].join(" ")}
                      >
                        {orig && !deleted && (
                          <button
                            onClick={() => jumpTo(orig.id)}
                            className={`mb-1.5 block w-full rounded-lg border-l-[3px] px-2.5 py-1.5 text-left ${
                              mine ? "border-white/70 bg-black/20" : "border-[#FF6B2B] bg-white/[0.05]"
                            }`}
                          >
                            <span className={`block text-[11.5px] font-semibold ${mine ? "text-white/90" : "text-[#FF8F5C]"}`}>
                              {orig.senderId === myId ? "Sən" : nameOf(orig.senderId)}
                            </span>
                            <span className={`line-clamp-2 text-[12.5px] ${mine ? "text-white/75" : "text-white/55"}`}>
                              {previewOf(orig)}
                            </span>
                          </button>
                        )}
                        {m.replyTo && !orig && !deleted && (
                          <div className="mb-1.5 rounded-lg border-l-[3px] border-white/20 bg-black/15 px-2.5 py-1.5 text-[12px] italic text-white/45">
                            Mesaj əlçatan deyil
                          </div>
                        )}

                        {deleted ? (
                          <p className="flex items-center gap-1.5 pr-14 italic"><EyeOff size={13} /> Bu mesaj silindi</p>
                        ) : (
                          <>
                            {(m.imagePath || m.localPreview) && (
                              url ? (
                                <button
                                  onClick={() => onOpenImage(url)}
                                  className="-mx-1 mb-1 block overflow-hidden rounded-xl"
                                  aria-label="Şəkli böyüt"
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img src={url} alt="Göndərilmiş şəkil" loading="lazy" className="max-h-[320px] w-full min-w-[160px] max-w-[320px] object-cover" />
                                </button>
                              ) : (
                                <div className="-mx-1 mb-1 h-[180px] w-[240px] max-w-full animate-pulse rounded-xl bg-white/10" />
                              )
                            )}
                            {hasText && (
                              <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                                {splitLinks(m.content).map((p, i) =>
                                  p.href ? (
                                    <a key={i} href={p.href} target="_blank" rel="noopener noreferrer nofollow" className="underline decoration-white/40 underline-offset-2 hover:decoration-white">
                                      {p.text}
                                    </a>
                                  ) : (
                                    <span key={i}>{p.text}</span>
                                  )
                                )}
                              </p>
                            )}
                          </>
                        )}

                        <span className={`mt-0.5 flex items-center justify-end gap-1 text-[10.5px] ${mine && !deleted ? "text-white/70" : "text-white/35"} ${hasText || deleted ? "" : "absolute bottom-2 right-3 rounded-full bg-black/45 px-1.5 py-0.5 text-white/85"}`}>
                          {m.editedAt && !deleted && <span>redaktə olunub</span>}
                          {formatTime(m.createdAt)}
                          {mine && !deleted && <Ticks m={m} />}
                        </span>
                      </div>

                      {!deleted && !m.pending && !m.failed && (
                        <button
                          onClick={(e) => openMenu(e, m)}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white/50 opacity-0 transition hover:bg-white/10 hover:text-white focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-60"
                          aria-label="Mesaj əməliyyatları"
                        >
                          <ChevronDown size={16} />
                        </button>
                      )}
                      {deleted && mine && onDeleteForMe && (
                        <button onClick={() => onDeleteForMe(m)} className="text-[11px] text-white/30 opacity-0 transition hover:text-white/60 group-hover:opacity-100">
                          Gizlət
                        </button>
                      )}
                      {m.failed && onRetry && (
                        <button onClick={() => onRetry(m)} className="flex items-center gap-1 rounded-full bg-[#F87171]/15 px-2.5 py-1 text-[11.5px] font-semibold text-[#F87171] hover:bg-[#F87171]/25">
                          <RotateCw size={12} /> Yenidən
                        </button>
                      )}
                    </div>

                    {rx && rx.size > 0 && !deleted && (
                      <div className={`-mt-1.5 flex flex-wrap gap-1 px-1 ${mine ? "justify-end" : ""}`}>
                        {Array.from(rx.entries()).map(([emoji, v]) => (
                          <button
                            key={emoji}
                            onClick={() => onReact?.(m, emoji)}
                            className={`flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[12px] backdrop-blur transition hover:scale-105 ${
                              v.mine ? "border-[#FF6B2B]/60 bg-[#FF6B2B]/15" : "border-white/[0.1] bg-[#0D1220]/90"
                            }`}
                          >
                            <span>{emoji}</span>
                            {v.count > 1 && <span className="text-[11px] text-white/70">{v.count}</span>}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </Fragment>
            );
          })}

          {typingNames.length > 0 && (
            <div className="mt-2 flex items-center gap-2 pl-1" aria-live="polite">
              <div className="flex items-center gap-1 rounded-2xl rounded-bl-md border border-white/[0.06] bg-[#151D33] px-3 py-2.5">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="h-1.5 w-1.5 rounded-full bg-white/70" style={{ animation: `ld-dot 1.1s ${i * 0.15}s infinite` }} />
                ))}
              </div>
              <span className="text-[11.5px] text-white/40">
                {typingNames.length === 1 ? `${typingNames[0]} yazır...` : `${typingNames.length} nəfər yazır...`}
              </span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      {showJump && (
        <button
          onClick={() => { scrollToBottom(true); setNewBelow(0); }}
          className="absolute bottom-4 right-4 flex h-10 items-center gap-1.5 rounded-full border border-white/[0.12] bg-[#121A2E]/95 px-3 text-[12.5px] font-semibold text-white shadow-xl backdrop-blur transition hover:bg-[#1A2544] ld-pop"
          aria-label="Ən aşağı"
        >
          {newBelow > 0 && <span className="rounded-full bg-[#FF6B2B] px-1.5 text-[11px]">{newBelow}</span>}
          <ChevronDown size={18} />
        </button>
      )}

      {copied && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-[#34D399] px-3.5 py-1.5 text-[12.5px] font-semibold text-[#06281C] ld-pop">
          Kopyalandı
        </div>
      )}

      {menu && (
        <>
          <div className="fixed inset-0 z-[60]" onClick={() => setMenu(null)} onContextMenu={(e) => { e.preventDefault(); setMenu(null); }} />
          <div
            className="fixed z-[61] w-[232px] overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0F1627] shadow-[0_20px_50px_rgba(0,0,0,0.6)] ld-pop"
            style={{ left: menu.x, top: menu.up ? undefined : menu.y, bottom: menu.up ? window.innerHeight - menu.y : undefined }}
            role="menu"
          >
            {onReact && (
              <div className="flex justify-between border-b border-white/[0.07] px-2.5 py-2">
                {QUICK_EMOJIS.map((e) => (
                  <button
                    key={e}
                    onClick={() => { onReact(menu.m, e); setMenu(null); }}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-[18px] transition hover:scale-125 hover:bg-white/10"
                    role="menuitem"
                  >
                    {e}
                  </button>
                ))}
              </div>
            )}
            <MenuItem icon={<Reply size={15} />} label="Cavab ver" onClick={() => { onReply(menu.m); setMenu(null); }} />
            {menu.m.content.trim() && (
              <MenuItem icon={<Copy size={15} />} label="Kopyala" onClick={() => { copyText(menu.m.content); setMenu(null); }} />
            )}
            {canEdit(menu.m) && menu.m.content.trim() !== "" && (
              <MenuItem icon={<Pencil size={15} />} label="Redaktə et" onClick={() => { onEdit(menu.m); setMenu(null); }} />
            )}
            {onDeleteForMe && (
              <MenuItem icon={<EyeOff size={15} />} label="Məndən sil" onClick={() => { onDeleteForMe(menu.m); setMenu(null); }} />
            )}
            {menu.m.senderId === myId && (
              <MenuItem danger icon={<Trash2 size={15} />} label="Hamıdan sil" onClick={() => { setConfirmDel(menu.m); setMenu(null); }} />
            )}
          </div>
        </>
      )}

      {confirmDel && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 px-4 ld-pop" onClick={() => setConfirmDel(null)}>
          <div className="w-full max-w-[340px] rounded-2xl border border-white/[0.1] bg-[#0F1627] p-5 shadow-2xl" onClick={(e) => e.stopPropagation()} role="alertdialog" aria-label="Mesajı sil">
            <h3 className="text-[16px] font-bold">Mesaj hamıdan silinsin?</h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-white/55">Bu mesaj (və şəkil varsa, o da) bütün iştirakçılar üçün silinəcək. Geri qaytarmaq olmur.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setConfirmDel(null)} className="ld-btn ld-btn-ghost px-4 py-2 text-[13px] !font-semibold">Ləğv et</button>
              <button
                onClick={() => { onDeleteForAll(confirmDel); setConfirmDel(null); }}
                className="ld-btn px-4 py-2 text-[13px] bg-[#EF4444] text-white hover:bg-[#F25C5C]"
              >
                Sil
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MenuItem({ icon, label, onClick, danger }: { icon: React.ReactNode; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      role="menuitem"
      className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-[13.5px] transition-colors hover:bg-white/[0.06] ${danger ? "text-[#F87171]" : "text-white/85"}`}
    >
      <span className={danger ? "text-[#F87171]" : "text-white/45"}>{icon}</span>
      {label}
    </button>
  );
}
