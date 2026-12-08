"use client";

interface AISummaryProps {
  summary?: string;
  status?: "idle" | "loading" | "error";
  onRetry?: () => void;
}

export default function AISummary({ summary, status = "idle", onRetry }: AISummaryProps) {
  return (
    <div
      style={{
        background: "#0D1525",
        border: "1px solid rgba(255,255,255,0.08)",
        borderLeft: "3px solid #F59E0B",
        borderRadius: 14,
        padding: 16,
      }}
    >
      <div
        style={{
          fontSize: "0.78rem",
          color: "#F59E0B",
          fontWeight: 700,
          marginBottom: 8,
          letterSpacing: "0.14em",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        }}
      >
        🤖 AI PROAKTİV ANALİZ
      </div>
      {summary ? (
        <p style={{ fontSize: "0.85rem", color: "#B7C5DD", lineHeight: 1.65 }}>{summary}</p>
      ) : status === "error" ? (
        <p style={{ fontSize: "0.85rem", color: "#8DA2BF", lineHeight: 1.65 }}>
          AI xülasəsi hələ hazır deyil (server yenicə oyanırsa bir az gözləyib yenidən cəhd et).{" "}
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              style={{ color: "#F59E0B", background: "none", border: "none", cursor: "pointer", textDecoration: "underline" }}
            >
              Yenidən cəhd et
            </button>
          )}
        </p>
      ) : (
        <p style={{ fontSize: "0.85rem", color: "#8DA2BF", lineHeight: 1.65 }}>
          Analiz hazırlanır… Server yatmış olarsa ilk sorğu 30–60 saniyə çəkə bilər. (qrafik artıq hazırdır, aşağıda istifadə edə bilərsən)
        </p>
      )}
    </div>
  );
}
