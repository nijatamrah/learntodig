import { Star } from "lucide-react";

export default function Stars({ count, color }: { count: number; color: string }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${count} ulduz`}>
      {[1, 2, 3].map((n) => (
        <Star
          key={n}
          size={15}
          strokeWidth={1.8}
          style={n <= count ? { color, fill: color } : { color: "rgba(255,255,255,0.18)" }}
        />
      ))}
    </span>
  );
}
