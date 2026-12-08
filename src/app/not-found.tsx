import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-6">
      <div className="max-w-md text-center">
        <p className="font-mono text-xs tracking-[0.2em] uppercase text-[#6B82A0] mb-4">
          Xəta 404
        </p>
        <h1 className="text-5xl font-bold text-[#F0F4FF] mb-4">Səhifə tapılmadı</h1>
        <p className="text-[#C4CEE0] mb-8">
          Axtardığınız səhifə mövcud deyil və ya köçürülüb. Ünvanı yoxlayın və ya
          ana səhifəyə qayıdın.
        </p>
        <div className="flex flex-wrap gap-3 justify-center">
          <Link
            href="/"
            className="px-5 py-2.5 rounded-lg bg-[#FF6B2B] text-white font-semibold hover:opacity-90 transition"
          >
            Ana səhifə
          </Link>
          <Link
            href="/modules"
            className="px-5 py-2.5 rounded-lg border border-[#3D5570] text-[#C4CEE0] hover:bg-[#0D1525] transition"
          >
            Modullar
          </Link>
        </div>
      </div>
    </main>
  );
}
