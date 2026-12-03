/** Neutral page for unknown, revoked, cancelled or archived links. Never says why (§8.7). */
export function Inactive() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-3 px-4 py-16 text-center">
      <p className="text-sm font-medium text-muted-foreground">{process.env.NEXT_PUBLIC_APP_NAME}</p>
      <h1 className="text-xl font-semibold">This link is no longer active.</h1>
      <p className="text-muted-foreground">Contact your organizer.</p>
    </main>
  );
}
