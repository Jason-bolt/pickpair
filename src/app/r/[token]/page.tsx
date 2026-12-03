import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Mark } from "@/components/brand";
import { lookupReveal } from "@/lib/services/reveal";
import { formatBudget, formatDate } from "@/lib/format";
import { Inactive } from "../inactive";
import { RevealCard } from "./reveal-card";

const noindex = { index: false, follow: false } as const;

/** What WhatsApp, iMessage and Slack show when the link is pasted. Never names the receiver. */
export async function generateMetadata({ params }: PageProps<"/r/[token]">): Promise<Metadata> {
  const r = await lookupReveal((await params).token);
  if (r.state !== "active") return { title: "Link no longer active", description: "Ask your organizer for a new link.", robots: noindex };
  const first = r.name.split(/\s+/)[0];
  const facts = [
    formatBudget(r.group.budgetMinor, r.group.budgetCurrency, "en") && `Budget ${formatBudget(r.group.budgetMinor, r.group.budgetCurrency, "en")}`,
    formatDate(r.group.exchangeDate, "en") && `exchange on ${formatDate(r.group.exchangeDate, "en")}`,
  ].filter(Boolean);
  const title = `${first}, your ${r.group.name} draw is ready`;
  const description = `Open your private link to see who you're buying for.${facts.length ? ` ${facts.join(", ")}.` : ""} Keep it secret!`;
  return {
    title: { absolute: title },
    description,
    robots: noindex,
    openGraph: { title, description, type: "website", siteName: process.env.NEXT_PUBLIC_APP_NAME ?? "PickPair" },
    twitter: { card: "summary_large_image", title, description },
  };
}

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
    <main className="flex-1 bg-band px-5 pt-8 pb-16">
      <div className="mx-auto grid w-full max-w-[420px] gap-8">
        <p className="flex items-center justify-center gap-2 text-[15px] font-semibold tracking-[-0.02em]">
          <Mark className="size-5" />
          {process.env.NEXT_PUBLIC_APP_NAME}
        </p>
        <div className="grid gap-1 text-center">
          <h1 className="title-2 break-words">{r.group.name}</h1>
          {r.group.occasion && <p className="text-ink-2">{r.group.occasion}</p>}
        </div>

        <RevealCard token={token} name={r.name} receivers={r.receivers} groupName={r.group.name} />

        {(budget || date || r.group.notes) && (
          <div className="grid gap-4 rounded-[18px] bg-white p-6 text-[15px]">
            {(budget || date) && (
              <dl className="grid grid-cols-2 gap-4">
                {budget && (
                  <div>
                    <dt className="text-[13px] text-ink-2">Budget</dt>
                    <dd className="text-[19px] font-semibold tracking-[-0.02em]">{budget}</dd>
                  </div>
                )}
                {date && (
                  <div>
                    <dt className="text-[13px] text-ink-2">Exchange date</dt>
                    <dd className="text-[19px] font-semibold tracking-[-0.02em]">{date}</dd>
                  </div>
                )}
              </dl>
            )}
            {r.group.notes && (
              <section aria-label="Notes from your organizer" className={budget || date ? "border-t border-border pt-4" : ""}>
                <p className="pb-1 text-[13px] text-ink-2">From your organizer</p>
                <p className="whitespace-pre-wrap break-words">{r.group.notes}</p>
              </section>
            )}
          </div>
        )}

        <div className="grid gap-2 text-center text-[13px] text-ink-2">
          <p>Keep it secret. Anyone with this link can see your result, so don&apos;t forward it.</p>
          <p>
            Drawn on {drawn}. Redraws before locking: {r.redrawCount}.
          </p>
        </div>
      </div>
    </main>
  );
}
