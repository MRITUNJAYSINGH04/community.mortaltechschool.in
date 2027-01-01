/* Draws the picture that shows when someone shares the site's link. */
import { ImageResponse } from "next/og";
import { LOGO } from "@/lib/site";

export const alt = "Mortal Tech School: learn ethical hacking and AI, step by step";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#050507", color: "#F2F5F8" }}>
      <div style={{ display: "flex", alignItems: "center", fontSize: 38 }}><svg viewBox="0 0 100 100" width="84" height="84" style={{ marginRight: 24 }}><circle cx="50" cy="50" r="50" fill={LOGO.ring} /><circle cx="50" cy="50" r={LOGO.radius} fill={LOGO.disc} /><path d={LOGO.blocks} fill="#fff" /></svg>Mortal Tech School</div>
      <div style={{ fontSize: 92, lineHeight: 1, letterSpacing: -5, maxWidth: 980 }}>Learn ethical hacking and AI, step by step.</div>
      <div style={{ display: "flex", alignItems: "center", fontSize: 30, color: "#A7B1BE" }}><div style={{ width: 16, height: 34, background: "#00FF85", marginRight: 20 }} />mortaltechschool.in</div>
    </div>,
    size,
  );
}
