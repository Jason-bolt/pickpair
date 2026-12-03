import type { Metadata } from "next";
import Link from "next/link";
import { Mark } from "@/components/brand";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/session";
import { listGroups } from "@/lib/services/groups";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Your groups" };

const STATUS = {
  draft: { label: "Draft draw", dot: "bg-amber-500" },
  locked: { label: "Links ready", dot: "bg-green-600" },
  none: { label: "Not drawn yet", dot: "bg-hairline" },
};

export default async function DashboardPage() {
  const user = await requireUser();
  const groups = await listGroups(user.id);
  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="title-1">Your groups</h1>
        {groups.length > 0 && (
          <Link href="/groups/new" className={buttonVariants()}>
            New group
          </Link>
        )}
      </div>
      {groups.length === 0 ? (
        <div className="grid justify-items-center gap-4 rounded-[28px] bg-white px-6 py-16 text-center sm:py-24">
          <Mark className="size-14" />
          <h2 className="title-2">Start your first group</h2>
          <p className="max-w-[26rem] text-ink-2">
            Name it, add your people, and you can draw names in a few minutes.
          </p>
          <Link href="/groups/new" className={`${buttonVariants({ size: "lg" })} mt-2`}>
            New group
          </Link>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((g) => {
            const s = STATUS[g.drawStatus ?? "none"];
            return (
              <li key={g.id}>
                <Link
                  href={`/groups/${g.id}`}
                  className="group grid h-full content-between gap-8 rounded-[18px] bg-white p-6 transition-shadow hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)]"
                >
                  <div className="grid gap-1">
                    <h2 className="text-[21px] leading-tight font-semibold break-words">{g.name}</h2>
                    <p className="text-[15px] text-ink-2">
                      {g.participantCount} {g.participantCount === 1 ? "person" : "people"}
                    </p>
                    {g.exchangeDate && <p className="text-[15px] text-ink-2">{formatDate(g.exchangeDate, "en")}</p>}
                  </div>
                  <span className="flex items-center gap-2 text-[13px] text-ink-2">
                    <span className={`size-2 rounded-full ${s.dot}`} aria-hidden="true" />
                    {s.label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
