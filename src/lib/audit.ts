import "server-only";
import type { Tx } from "@/db";
import { auditLog } from "@/db/schema";

export type AuditAction =
  | "group.created" | "group.updated"
  | "participant.added" | "participant.updated" | "participant.removed" | "participants.imported"
  | "rule.added" | "rule.removed" | "settings.updated"
  | "draw.created" | "draw.redrawn" | "draw.swapped" | "draw.discarded" | "draw.auto_discarded"
  | "draw.locked" | "draw.cancelled" | "draw.archived"
  | "link.revoked" | "link.reissued";

/** Payloads hold ids, names and counts only. Never emails or phone numbers (§8.8). */
export async function audit(
  tx: Tx,
  groupId: string,
  actorUserId: string | null,
  action: AuditAction,
  payload: Record<string, unknown> = {},
) {
  await tx.insert(auditLog).values({ groupId, actorUserId, action, payload });
}
