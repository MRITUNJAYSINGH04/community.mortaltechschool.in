import { ImageResponse } from "next/og";

export const alt = "Mortal Tech School: build with AI, then learn to break it";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#050507", color: "#F2F5F8" }}>
      <div style={{ fontSize: 34 }}>Mortal Tech School</div>
      <div style={{ fontSize: 104, lineHeight: 1, letterSpacing: -5, maxWidth: 980 }}>Build with AI. Then learn to break it.</div>
      <div style={{ display: "flex", alignItems: "center", fontSize: 30, color: "#A7B1BE" }}><div style={{ width: 16, height: 34, background: "#00FF85", marginRight: 20 }} />mortaltechschool.in</div>
    </div>,
    size,
  );
}
