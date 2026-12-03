import { formatBudget, formatDate } from "@/lib/format";
import { ogCard, ogContentType, ogSize } from "@/lib/og";
import { lookupReveal } from "@/lib/services/reveal";

export const size = ogSize;
export const contentType = ogContentType;
export const alt = "A sealed gift card: open the link to see who you're buying for.";

/** Per-link preview. Shows the person's first name and group, never their receiver. */
export default async function Image({ params }: { params: Promise<{ token: string }> }) {
  const r = await lookupReveal((await params).token);
  if (r.state !== "active") return ogCard({ title: "This link is no longer active", subtitle: "Ask your organizer for a new one." });
  const first = r.name.split(/\s+/)[0];
  return ogCard({
    eyebrow: `For ${first}`,
    title: r.group.name,
    subtitle: "Names are drawn. Tap to see who you're buying for.",
    chips: [formatBudget(r.group.budgetMinor, r.group.budgetCurrency, "en"), formatDate(r.group.exchangeDate, "en")].filter(Boolean) as string[],
  });
}
