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
    <ol className="grid gap-2">
      {rows.map((r) => (
        <li key={r.id} className="grid gap-0.5 rounded-md border p-3 text-sm sm:grid-cols-[1fr_auto]">
          <span>{summarize(r.action, r.payload)}</span>
          <span className="text-muted-foreground">
            {r.actor ?? "Deleted user"} · <LocalTime iso={r.createdAt.toISOString()} />
          </span>
        </li>
      ))}
    </ol>
  );
}
