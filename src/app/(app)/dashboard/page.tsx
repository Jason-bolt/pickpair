import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/session";
import { listGroups } from "@/lib/services/groups";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Your groups" };

const STATUS: Record<string, string> = { draft: "Draft draw", locked: "Locked" };

export default async function DashboardPage() {
  const user = await requireUser();
  const groups = await listGroups(user.id);
  return (
    <div className="grid gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Your groups</h1>
        <Link href="/groups/new" className={buttonVariants()}>
          New group
        </Link>
      </div>
      {groups.length === 0 ? (
        <p className="text-muted-foreground">No groups yet. Create one to start a draw.</p>
      ) : (
        <ul className="grid gap-3">
          {groups.map((g) => (
            <li key={g.id}>
              <Link
                href={`/groups/${g.id}`}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border p-4 hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <span className="font-medium">{g.name}</span>
                <span className="text-sm text-muted-foreground">
                  {g.participantCount} {g.participantCount === 1 ? "participant" : "participants"}
                </span>
                {g.exchangeDate && <span className="text-sm text-muted-foreground">{formatDate(g.exchangeDate, "en")}</span>}
                <Badge variant={g.drawStatus === "locked" ? "default" : "secondary"} className="ml-auto">
                  {g.drawStatus ? STATUS[g.drawStatus] : "No draw"}
                </Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
