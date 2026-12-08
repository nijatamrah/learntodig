"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-6">
      <div className="max-w-md text-center">
        <p className="font-mono text-xs tracking-[0.2em] uppercase text-[#6B82A0] mb-4">
          Xəta
        </p>
        <h1 className="text-4xl font-bold text-[#F0F4FF] mb-4">Nəsə səhv getdi</h1>
        <p className="text-[#C4CEE0] mb-8">
          Gözlənilməz xəta baş verdi. Yenidən cəhd edin, problem davam edərsə
          ana səhifəyə qayıdın.
        </p>
        <div className="flex flex-wrap gap-3 justify-center">
          <button
            onClick={() => reset()}
            className="px-5 py-2.5 rounded-lg bg-[#FF6B2B] text-white font-semibold hover:opacity-90 transition"
          >
            Yenidən cəhd et
          </button>
          <Link
            href="/"
            className="px-5 py-2.5 rounded-lg border border-[#3D5570] text-[#C4CEE0] hover:bg-[#0D1525] transition"
          >
            Ana səhifə
          </Link>
        </div>
      </div>
    </main>
  );
}
