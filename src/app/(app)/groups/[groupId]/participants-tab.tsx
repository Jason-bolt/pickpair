import Link from "next/link";
import { db } from "@/db";
import type { groups } from "@/db/schema";
import { buttonVariants } from "@/components/ui/button";
import { listParticipants } from "@/lib/services/participants";
import { currentDraw } from "@/lib/services/draw-state";
import { ParticipantsTable } from "./participants-table";

export async function ParticipantsTab({
  group,
  defaultCountry,
  notice,
}: {
  group: typeof groups.$inferSelect;
  defaultCountry: string;
  notice?: boolean;
}) {
  const [rows, draw] = await Promise.all([
    listParticipants(group.id),
    db.transaction((tx) => currentDraw(tx, group.id)),
  ]);
  const locked = draw?.status === "locked";
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="title-2">
          {rows.length} {rows.length === 1 ? "person" : "people"}
        </h2>
        {!locked && (
          <Link href={`/groups/${group.id}/import`} className={buttonVariants({ variant: "secondary" })}>
            Import CSV
          </Link>
        )}
      </div>
      <ParticipantsTable
        key={String(group.adminParticipates)}
        initialNotice={notice}
        groupId={group.id}
        defaultCountry={defaultCountry}
        locked={locked}
        adminParticipates={group.adminParticipates}
        initial={rows.map((p) => ({
          id: p.id,
          name: p.name,
          email: p.email ?? "",
          phone: p.phoneE164 ?? "",
          household: p.household ?? "",
          isAdmin: p.isAdmin,
        }))}
      />
    </div>
  );
}
