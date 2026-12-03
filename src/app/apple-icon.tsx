import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Home-screen icon: the mark in white on the gift ribbon. */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg, #c8102e 0%, #a0185a 55%, #5b2a86 100%)" }}>
        <svg width="120" height="120" viewBox="0 0 32 32">
          <circle cx="12" cy="16" r="8" fill="none" stroke="white" strokeWidth="3.2" />
          <circle cx="20" cy="16" r="8" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="3.2" strokeDasharray="30 20" strokeDashoffset="-6" strokeLinecap="round" />
        </svg>
      </div>
    ),
    size,
  );
}
