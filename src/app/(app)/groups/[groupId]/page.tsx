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

  return (
    <div className="grid gap-6">
      <div className="grid gap-1">
        <h1 className="text-2xl font-semibold break-words">{group.name}</h1>
        <p className="text-sm text-muted-foreground">
          {[group.occasion, budget && `Budget ${budget}`, formatDate(group.exchangeDate, "en")].filter(Boolean).join(" · ")}
        </p>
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
      <nav aria-label="Group sections" className="flex gap-1 overflow-x-auto border-b">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={`/groups/${group.id}?tab=${t.id}`}
            aria-current={t.id === tab ? "page" : undefined}
            className={cn(
              "border-b-2 px-3 py-2 text-sm whitespace-nowrap",
              t.id === tab ? "border-primary font-medium" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {tab === "participants" && <ParticipantsTab group={group} defaultCountry={user.defaultCountry ?? "US"} notice={notice === "discarded"} />}
      {tab === "rules" && <RulesTab group={group} />}
      {tab === "draw" && <DrawTab group={group} />}
      {tab === "activity" && <ActivityTab groupId={group.id} />}
    </div>
  );
}
