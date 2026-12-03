import { ImageResponse } from "next/og";

/** 1200×630: the size WhatsApp, iMessage, Slack, X and LinkedIn all crop well. */
export const ogSize = { width: 1200, height: 630 };
export const ogContentType = "image/png";

const RIBBON = "linear-gradient(135deg, #c8102e 0%, #a0185a 55%, #5b2a86 100%)";
const app = process.env.NEXT_PUBLIC_APP_NAME ?? "PickPair";

/** Shared share-card layout (satori: every multi-child box needs display:flex). */
export function ogCard({ eyebrow, title, subtitle, chips = [] }: { eyebrow?: string; title: string; subtitle: string; chips?: string[] }) {
  const titleSize = title.length > 40 ? 64 : title.length > 24 ? 76 : 92;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: RIBBON, color: "white", padding: 72, fontFamily: "Geist" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, paddingRight: 48 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 34, letterSpacing: -1 }}>
            <svg width="44" height="44" viewBox="0 0 32 32">
              <circle cx="12" cy="16" r="8" fill="none" stroke="white" strokeWidth="3.2" />
              <circle cx="20" cy="16" r="8" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="3.2" strokeDasharray="30 20" strokeDashoffset="-6" strokeLinecap="round" />
            </svg>
            {app}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {eyebrow && <div style={{ fontSize: 36, opacity: 0.85 }}>{eyebrow}</div>}
            <div style={{ fontSize: titleSize, lineHeight: 1.04, letterSpacing: -3 }}>{title}</div>
            <div style={{ fontSize: 34, opacity: 0.85, lineHeight: 1.3 }}>{subtitle}</div>
          </div>
          <div style={{ display: "flex", gap: 14, minHeight: 56 }}>
            {chips.map((c) => (
              <div key={c} style={{ display: "flex", padding: "10px 24px", borderRadius: 999, background: "rgba(255,255,255,0.18)", fontSize: 28 }}>
                {c}
              </div>
            ))}
          </div>
        </div>
        {/* Sealed gift card: the preview never shows who anyone drew. */}
        <div style={{ display: "flex", width: 300, alignSelf: "center", height: 380, borderRadius: 36, background: "white", alignItems: "center", justifyContent: "center", boxShadow: "0 30px 60px rgba(40,0,60,0.35)" }}>
          <svg width="150" height="150" viewBox="0 0 64 64">
            <rect x="8" y="26" width="48" height="32" rx="4" fill="#a0185a" />
            <rect x="4" y="16" width="56" height="12" rx="4" fill="#c8102e" />
            <rect x="28" y="16" width="8" height="42" fill="#5b2a86" />
            <path d="M32 16c-6-10-18-10-16-2 1 3 8 3 16 2zM32 16c6-10 18-10 16-2-1 3-8 3-16 2z" fill="none" stroke="#5b2a86" strokeWidth="3" />
          </svg>
        </div>
      </div>
    ),
    ogSize,
  );
}
