import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import type { Tx } from "@/db";
import { draws } from "@/db/schema";
import { audit } from "@/lib/audit";
import { UserError } from "./errors";

export const ROSTER_LOCKED = "Cancel or start a new draw to change the roster.";

export async function currentDraw(tx: Tx, groupId: string) {
  const [d] = await tx
    .select()
    .from(draws)
    .where(and(eq(draws.groupId, groupId), inArray(draws.status, ["draft", "locked"])));
  return d;
}

/**
 * §7.2 roster edits: blocked while locked; a draft is discarded automatically.
 * Call inside the transaction, after lockOwnedGroup().
 */
export async function beforeRosterChange(tx: Tx, groupId: string, userId: string) {
  const d = await currentDraw(tx, groupId);
  if (!d) return { autoDiscarded: false };
  if (d.status === "locked") throw new UserError(ROSTER_LOCKED);
  await tx.delete(draws).where(eq(draws.id, d.id));
  await audit(tx, groupId, userId, "draw.auto_discarded", { drawId: d.id });
  return { autoDiscarded: true };
}
