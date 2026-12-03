"use client";

import { useState } from "react";
import { revealed } from "./actions";

/**
 * Sealed gift card: the receiver stays hidden until the participant taps, so nobody reads it
 * over their shoulder. The flip answers the tap; reduced motion swaps faces without turning.
 */
export function RevealCard({ token, name, receivers, groupName }: { token: string; name: string; receivers: string[]; groupName: string }) {
  const [open, setOpen] = useState(false);
  const many = receivers.length > 1;
  return (
    <div className="reveal-card mx-auto w-full max-w-[380px] [perspective:1400px]" data-open={open}>
      <div className="reveal-inner relative grid aspect-[4/5] [transform-style:preserve-3d]">
        <div
          className="reveal-face col-start-1 row-start-1 grid content-between rounded-[28px] p-8 text-white shadow-[0_30px_80px_-20px_rgba(91,42,134,0.55)] [backface-visibility:hidden]"
          style={{ background: "var(--ribbon)" }}
          aria-hidden={open}
          inert={open}
        >
          <p className="text-[15px] text-white/80">{groupName}</p>
          <div className="grid gap-6">
            <p className="text-[32px] leading-tight font-semibold tracking-[-0.03em]">Hi {name}.</p>
            <p className="text-[17px] text-white/85">Your result is inside. Make sure nobody&apos;s looking.</p>
            <button
              type="button"
              onClick={() => {
                setOpen(true);
                revealed(token).catch(() => {}); // tracking only: never block the reveal
              }}
              className="h-12 justify-self-start rounded-full bg-white px-7 text-[17px] font-medium text-[#5b2a86] transition-transform hover:scale-[1.02] active:scale-[0.98] focus-visible:ring-4 focus-visible:ring-white/50"
            >
              Reveal
            </button>
          </div>
        </div>
        <div
          className="reveal-face reveal-back col-start-1 row-start-1 grid content-center gap-3 rounded-[28px] border border-hairline bg-white p-8 text-center [backface-visibility:hidden]"
          aria-hidden={!open}
          inert={!open}
          aria-live="polite"
        >
          <p className="text-[17px] text-ink-2">
            {name}, you&apos;re buying for
          </p>
          <p data-testid="receivers" className={`${many ? "text-[32px]" : "text-[44px]"} leading-[1.08] font-semibold tracking-[-0.035em] break-words text-ink`}>
            {receivers.map((r) => (
              <span key={r} className="block">
                {r}
              </span>
            ))}
          </p>
          <span className="mx-auto mt-4 h-1 w-14 rounded-full" style={{ background: "var(--ribbon)" }} aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
