import Link from "next/link";
import { CONTACT_EMAIL } from "@/lib/site";

const links = [
  { href: "/about", label: "Haqqında" },
  { href: "/privacy", label: "Gizlilik siyasəti" },
  { href: "/terms", label: "İstifadə qaydaları" },
];

export default function Footer() {
  return (
    <footer style={{ background: "#080C18", borderTop: "1px solid rgba(255,255,255,0.07)" }}>
      <div
        className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-6 text-[12px] font-['Space_Grotesk'] sm:flex-row sm:items-center sm:justify-between"
        style={{ color: "#6B82A0" }}
      >
        <span>© {new Date().getFullYear()} LearntoDig</span>
        <nav className="flex flex-wrap gap-x-5 gap-y-2">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="transition-colors hover:text-[#F0F4FF]">
              {l.label}
            </Link>
          ))}
          {CONTACT_EMAIL && (
            <a href={`mailto:${CONTACT_EMAIL}`} className="transition-colors hover:text-[#F0F4FF]">
              Əlaqə
            </a>
          )}
        </nav>
      </div>
    </footer>
  );
}
