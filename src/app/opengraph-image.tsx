import { ImageResponse } from "next/og";

export const alt = "LearntoDig - Interactive petroleum engineering learning platform";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px",
          background: "#080C18",
          color: "#F0F4FF",
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 26,
            letterSpacing: 6,
            color: "#FF6B2B",
            marginBottom: 28,
          }}
        >
          PETROLEUM ENGINEERING
        </div>
        <div style={{ display: "flex", fontSize: 110, fontWeight: 700 }}>LearntoDig</div>
        <div style={{ display: "flex", fontSize: 38, color: "#C4CEE0", marginTop: 24 }}>
          Interactive lessons, simulators and an AI tutor
        </div>
        <div style={{ display: "flex", fontSize: 28, color: "#6B82A0", marginTop: 48 }}>
          learntodig.org
        </div>
      </div>
    ),
    { ...size }
  );
}
