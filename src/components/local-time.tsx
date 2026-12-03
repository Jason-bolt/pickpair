"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** Shown in the viewer's timezone and locale (§18); UTC on the server render. */
export function LocalTime({ iso, dateOnly }: { iso: string; dateOnly?: boolean }) {
  const text = useSyncExternalStore(
    subscribe,
    () => new Date(iso).toLocaleString(undefined, dateOnly ? { dateStyle: "medium" } : { dateStyle: "medium", timeStyle: "short" }),
    () => new Date(iso).toLocaleString("en", { dateStyle: "medium", ...(dateOnly ? {} : { timeStyle: "short" }), timeZone: "UTC" }),
  );
  return <time dateTime={iso}>{text}</time>;
}
