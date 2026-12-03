import { Mark } from "@/components/brand";

/** Neutral page for unknown, revoked, cancelled or archived links. Never says why (§8.7). */
export function Inactive() {
  return (
    <main className="flex flex-1 items-center justify-center bg-band px-5 py-16">
      <div className="grid max-w-[380px] justify-items-center gap-3 text-center">
        <Mark className="size-10 opacity-60" />
        <h1 className="title-2 pt-2">This link is no longer active.</h1>
        <p className="text-ink-2">Contact your organizer.</p>
      </div>
    </main>
  );
}
