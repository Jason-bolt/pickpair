import type { Metadata } from "next";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { requireGroupOwner } from "@/lib/session";
import { formatBudget, formatDate, minorToAmount } from "@/lib/format";
import { GroupDetails } from "./group-details";
import { ParticipantsTab } from "./participants-tab";
import { ActivityTab } from "./activity-tab";
import { RulesTab } from "./rules-tab";
import { DrawTab } from "./draw-tab";

export const metadata: Metadata = { title: "Group" };

const TABS = [
  { id: "participants", label: "Participants" },
  { id: "rules", label: "Rules" },
  { id: "draw", label: "Draw" },
  { id: "activity", label: "Activity" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export default async function GroupPage({ params, searchParams }: PageProps<"/groups/[groupId]">) {
  const { groupId } = await params;
  const { tab: rawTab, notice } = await searchParams;
  const { user, group } = await requireGroupOwner(groupId);
  const tab: TabId = TABS.some((t) => t.id === rawTab) ? (rawTab as TabId) : "participants";
  const budget = formatBudget(group.budgetMinor, group.budgetCurrency, "en");

  const facts = [group.occasion, budget && `Budget ${budget}`, formatDate(group.exchangeDate, "en")].filter(Boolean) as string[];

  return (
    <div className="grid gap-8">
      <div className="grid gap-4">
        <Link href="/dashboard" className="text-link justify-self-start text-[15px] print:hidden">
          All groups
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="grid min-w-0 gap-2">
            <h1 className="title-1 break-words">{group.name}</h1>
            {facts.length > 0 && (
              <ul className="flex flex-wrap gap-2 text-[14px] text-ink-2" aria-label="Group details">
                {facts.map((f) => (
                  <li key={f} className="rounded-full bg-white px-3 py-1">
                    {f}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <GroupDetails
            groupId={group.id}
            groupName={group.name}
            currencies={Intl.supportedValuesOf("currency")}
            initial={{
              name: group.name,
              occasion: group.occasion ?? "",
              budgetAmount: minorToAmount(group.budgetMinor),
              budgetCurrency: group.budgetCurrency ?? "USD",
              exchangeDate: group.exchangeDate ?? "",
              notes: group.notes ?? "",
            }}
          />
        </div>
      </div>
      <nav aria-label="Group sections" className="-mx-5 overflow-x-auto px-5 print:hidden">
        <div className="inline-flex gap-1 rounded-full bg-[#e8e8ed] p-1">
          {TABS.map((t) => (
            <Link
              key={t.id}
              href={`/groups/${group.id}?tab=${t.id}`}
              aria-current={t.id === tab ? "page" : undefined}
              className={cn(
                "rounded-full px-4 py-1.5 text-[14px] whitespace-nowrap transition-colors",
                t.id === tab ? "bg-white font-medium text-ink shadow-[0_1px_4px_rgba(0,0,0,0.08)]" : "text-ink/70 hover:text-ink",
              )}
            >
              {t.label}
            </Link>
          ))}
        </div>
      </nav>
      {tab === "participants" && <ParticipantsTab group={group} defaultCountry={user.defaultCountry ?? "US"} notice={notice === "discarded"} />}
      {tab === "rules" && <RulesTab group={group} />}
      {tab === "draw" && <DrawTab group={group} />}
      {tab === "activity" && <ActivityTab groupId={group.id} />}
    </div>
  );
}
