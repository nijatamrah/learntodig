"use client";

import { useState } from "react";
import { Download, ExternalLink, Share2 } from "lucide-react";
import IdCard from "@/components/auth/IdCard";
import { rankFor } from "@/lib/id-card";
import { renderCardPng } from "@/lib/id-card-image";

interface Props {
  fullName: string;
  themeId: string;
  roles: string[];
  points: number | null; // null: rütbə gizlidir
  since: string;
  own: boolean; // yalnız öz kartını yükləyib paylaşmaq olar
}

const CAPTION = "LearntoDig-də şəxsi kartımı yaratdım. Neft-qaz mühəndisliyini oyunlarla və interaktiv dərslərlə öyrənirəm: ";

export default function CardPanel({ fullName, themeId, roles, points, since, own }: Props) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const rank = points === null ? null : rankFor(points);

  async function makeBlob() {
    return renderCardPng({ fullName, themeId, roles, rank: rank?.label ?? null, since });
  }

  async function download() {
    setBusy(true);
    setNote(null);
    try {
      const blob = await makeBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "learntodig-kart.png";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      setNote("Kart yükləndi.");
    } catch {
      setNote("Kart hazırlanmadı, yenidən cəhd et.");
    }
    setBusy(false);
  }

  async function share() {
    setBusy(true);
    setNote(null);
    try {
      const blob = await makeBlob();
      const file = new File([blob], "learntodig-kart.png", { type: "image/png" });
      const text = CAPTION + window.location.origin;
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text });
      } else {
        await download();
        await navigator.clipboard?.writeText(text).catch(() => undefined);
        setNote("Kart yükləndi, mətn kopyalandı. Postuna əlavə et.");
      }
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") setNote("Paylaşmaq alınmadı. Yüklə düyməsindən istifadə et.");
    }
    setBusy(false);
  }

  async function linkedin() {
    const text = CAPTION + window.location.origin;
    await navigator.clipboard?.writeText(text).catch(() => undefined);
    window.open(`https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
    setNote("Mətn kopyalandı. Yüklədiyin kartı LinkedIn postuna əlavə et.");
  }

  const btn = "ld-btn ld-btn-ghost inline-flex items-center gap-1.5 px-3 py-2 text-[12.5px]";

  return (
    <div className="w-full">
      <IdCard fullName={fullName} themeId={themeId} roles={roles} rank={rank?.label ?? null} since={since} />

      {rank && (
        <div className="mx-auto mt-4 max-w-[340px] font-['Space_Grotesk']">
          <div className="flex items-baseline justify-between text-[12px]">
            <span className="font-bold text-white">{rank.label}</span>
            <span className="text-white/45">{points} xal</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
            <div className="h-full rounded-full" style={{ width: `${Math.round(rank.progress * 100)}%`, background: "linear-gradient(90deg,#FF6B2B,#00D4FF)" }} />
          </div>
          <p className="mt-1.5 text-[11px] text-white/40">
            {rank.next ? `Növbəti rütbə: ${rank.next.label} (${rank.next.min - (points ?? 0)} xal qalıb)` : "Ən yüksək rütbəyə çatmısan."}
          </p>
          <p className="mt-1 text-[10.5px] leading-snug text-white/30">Xal: tamamlanan dərs ×10, qazma bölməsi ×20, oyun nəticəsi ×8.</p>
        </div>
      )}

      {own && (
        <div className="mx-auto mt-4 flex max-w-[340px] flex-wrap justify-center gap-2">
          <button type="button" onClick={download} disabled={busy} className={btn}><Download size={14} />PNG yüklə</button>
          <button type="button" onClick={share} disabled={busy} className={btn}><Share2 size={14} />Paylaş</button>
          <button type="button" onClick={linkedin} disabled={busy} className={btn}><ExternalLink size={14} />LinkedIn</button>
        </div>
      )}
      {note && <p className="mx-auto mt-2 max-w-[340px] text-center text-[11.5px] text-[#34D399]" role="status">{note}</p>}
    </div>
  );
}
