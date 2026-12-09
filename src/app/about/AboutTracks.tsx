"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export interface TrackLite {
  slug: string;
  name: string;
  icon: string;
  color: string;
  lessons: { slug: string; title: string }[];
}

export default function AboutTracks({ tracks }: { tracks: TrackLite[] }) {
  const [active, setActive] = useState(tracks[0]?.slug ?? "");
  const t = tracks.find((x) => x.slug === active) ?? tracks[0];
  if (!t) return null;

  return (
    <div className="ld-glass overflow-hidden rounded-3xl">
      <div className="ld-scroll flex gap-1 overflow-x-auto border-b border-white/[0.06] px-3" role="tablist" aria-label="Dərs istiqamətləri">
        {tracks.map((x) => (
          <button
            key={x.slug}
            role="tab"
            aria-selected={x.slug === t.slug}
            onClick={() => setActive(x.slug)}
            className={`relative flex shrink-0 items-center gap-2 px-4 py-4 text-[13.5px] font-semibold transition-colors ${x.slug === t.slug ? "text-white" : "text-white/45 hover:text-white/80"}`}
          >
            <span aria-hidden>{x.icon}</span>
            {x.name}
            <span className="rounded-full bg-white/[0.07] px-1.5 py-0.5 text-[10.5px] font-bold text-white/50">{x.lessons.length}</span>
            {x.slug === t.slug && <span className="absolute inset-x-3 bottom-0 h-[2.5px] rounded-t" style={{ background: x.color }} />}
          </button>
        ))}
      </div>
      <div className="p-5 sm:p-7" key={t.slug}>
        <ol className="grid gap-x-8 gap-y-1 sm:grid-cols-2">
          {t.lessons.map((l, i) => (
            <li key={l.slug}>
              <Link
                href={`/learn/${t.slug}/${l.slug}`}
                className="group flex items-center gap-3 rounded-xl px-2.5 py-2.5 text-[13.5px] text-white/70 transition hover:bg-white/[0.05] hover:text-white"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold" style={{ background: `${t.color}1c`, color: t.color }}>{i + 1}</span>
                <span className="min-w-0 flex-1 truncate">{l.title}</span>
                <ArrowRight size={14} className="shrink-0 text-white/20 transition group-hover:translate-x-0.5 group-hover:text-white/70" />
              </Link>
            </li>
          ))}
        </ol>
        <Link href={`/learn/${t.slug}`} className="ld-btn ld-btn-ghost mt-5 inline-flex items-center gap-2 px-4 py-2.5 text-[13px] !font-semibold">
          {t.name} bölməsinə keç <ArrowRight size={14} />
        </Link>
      </div>
    </div>
  );
}
