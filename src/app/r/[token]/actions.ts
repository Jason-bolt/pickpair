"use server";

import { markRevealOpened } from "@/lib/services/reveal";

/** Called when the participant taps Reveal. The token is the only credential. */
export async function revealed(token: string) {
  if (typeof token !== "string") return;
  await markRevealOpened(token);
}
