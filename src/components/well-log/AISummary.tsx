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
        background: "#1a1d2e",
        borderRadius: 10,
        padding: 16,
        borderLeft: "3px solid #f0b429",
      }}
    >
      <div
        style={{
          fontSize: "0.78rem",
          color: "#f0b429",
          fontWeight: 700,
          marginBottom: 8,
          letterSpacing: 1,
        }}
      >
        🤖 AI PROAKTİV ANALİZ
      </div>
      {summary ? (
        <p style={{ fontSize: "0.85rem", color: "#cbd5e1", lineHeight: 1.65 }}>{summary}</p>
      ) : status === "error" ? (
        <p style={{ fontSize: "0.85rem", color: "#94a3b8", lineHeight: 1.65 }}>
          AI xülasəsi hələ hazır deyil.{" "}
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              style={{ color: "#f0b429", background: "none", border: "none", cursor: "pointer", textDecoration: "underline" }}
            >
              Yenidən cəhd et
            </button>
          )}
        </p>
      ) : (
        <p style={{ fontSize: "0.85rem", color: "#94a3b8", lineHeight: 1.65 }}>
          Analiz hazırlanır… (qrafik artıq hazırdır, aşağıda istifadə edə bilərsən)
        </p>
      )}
    </div>
  );
}
