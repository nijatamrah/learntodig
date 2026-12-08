import { avatarGradient, initials } from "@/lib/chat/utils";

export default function Avatar({
  name,
  seed,
  size = 40,
  online,
  className = "",
}: {
  name: string | null | undefined;
  seed?: string;
  size?: number;
  online?: boolean;
  className?: string;
}) {
  return (
    <div className={`relative shrink-0 ${className}`} style={{ width: size, height: size }}>
      <div
        className="flex h-full w-full items-center justify-center rounded-full font-bold text-[#0A0F1E] select-none"
        style={{ background: avatarGradient(seed || name || "x"), fontSize: Math.max(10, size * 0.34) }}
        aria-hidden="true"
      >
        {initials(name)}
      </div>
      {online !== undefined && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 rounded-full border-2 border-[#080C18] ${online ? "bg-[#34D399]" : "bg-[#3A4560]"}`}
          style={{ width: Math.max(10, size * 0.28), height: Math.max(10, size * 0.28) }}
          title={online ? "Online" : "Offline"}
        />
      )}
    </div>
  );
}
