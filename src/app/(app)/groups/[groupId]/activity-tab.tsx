import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { auditLog, user } from "@/db/schema";
import { summarize } from "@/lib/audit-summary";
import { LocalTime } from "@/components/local-time";

export async function ActivityTab({ groupId }: { groupId: string }) {
  const rows = await db
    .select({ id: auditLog.id, action: auditLog.action, payload: auditLog.payload, createdAt: auditLog.createdAt, actor: user.name })
    .from(auditLog)
    .leftJoin(user, eq(user.id, auditLog.actorUserId))
    .where(eq(auditLog.groupId, groupId))
    .orderBy(desc(auditLog.createdAt), desc(auditLog.id))
    .limit(500);
  return (
    <div className="rounded-[18px] bg-white px-5 sm:px-7">
      <h2 className="sr-only">Activity</h2>
      <ol>
        {rows.map((r) => (
          <li key={r.id} className="grid gap-0.5 border-b border-border py-4 last:border-0 sm:grid-cols-[1fr_auto] sm:gap-6">
            <span className="text-[15px]">{summarize(r.action, r.payload)}</span>
            <span className="text-[13px] text-ink-2 sm:text-right">
              {r.actor ?? "Deleted user"}, <LocalTime iso={r.createdAt.toISOString()} />
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
