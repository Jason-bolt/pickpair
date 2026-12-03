import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { lookupReveal } from "@/lib/services/reveal";
import { formatBudget, formatDate } from "@/lib/format";
import { Inactive } from "../inactive";

export const metadata: Metadata = { title: "Your draw result", robots: { index: false, follow: false } };

/** First language from Accept-Language, for Intl formatting on the server (§3.1 O6). */
async function viewerLocale() {
  const lang = (await headers()).get("accept-language")?.split(",")[0]?.split(";")[0]?.trim();
  try {
    return lang ? Intl.getCanonicalLocales(lang)[0] : "en";
  } catch {
    return "en";
  }
}

export default async function RevealPage({ params }: PageProps<"/r/[token]">) {
  const { token } = await params;
  const r = await lookupReveal(token);
  if (r.state === "unknown") notFound();
  if (r.state === "inactive") return <Inactive />;
  const locale = await viewerLocale();
  const budget = formatBudget(r.group.budgetMinor, r.group.budgetCurrency, locale);
  const date = formatDate(r.group.exchangeDate, locale);
  const drawn = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(r.lockedAt);

  return (
    <main className="mx-auto grid w-full max-w-md flex-1 content-center gap-6 px-4 py-12">
      <p className="text-center text-sm font-medium text-muted-foreground">{process.env.NEXT_PUBLIC_APP_NAME}</p>
      <div className="grid gap-1 text-center">
        <h1 className="text-xl font-semibold break-words">{r.group.name}</h1>
        {r.group.occasion && <p className="text-muted-foreground">{r.group.occasion}</p>}
      </div>
      <div className="grid gap-2 rounded-xl border p-6 text-center">
        <p>Hi {r.name}, you&apos;re buying for:</p>
        <p className="text-2xl font-semibold break-words" data-testid="receivers">
          {r.receivers.join(", ")}
        </p>
      </div>
      {(budget || date) && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {budget && (
            <>
              <dt className="text-muted-foreground">Budget</dt>
              <dd>{budget}</dd>
            </>
          )}
          {date && (
            <>
              <dt className="text-muted-foreground">Exchange date</dt>
              <dd>{date}</dd>
            </>
          )}
        </dl>
      )}
      {r.group.notes && (
        <section aria-label="Notes from your organizer" className="rounded-lg bg-muted p-4 text-sm whitespace-pre-wrap break-words">
          {r.group.notes}
        </section>
      )}
      <p className="text-sm">🤫 Keep it secret! Don&apos;t share this page: anyone with the link can see your result.</p>
      <p className="text-xs text-muted-foreground">
        Drawn on {drawn}. Redraws before locking: {r.redrawCount}.
      </p>
    </main>
  );
}
