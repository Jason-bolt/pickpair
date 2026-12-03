import "server-only";
import { and, eq } from "drizzle-orm";
import { db, type Tx } from "@/db";
import { groups } from "@/db/schema";
import { assertUuid, NotFoundError } from "./errors";

export async function getOwnedGroup(userId: string, groupId: string, tx: Tx | typeof db = db) {
  assertUuid(groupId);
  const [g] = await tx.select().from(groups).where(and(eq(groups.id, groupId), eq(groups.ownerId, userId)));
  if (!g) throw new NotFoundError();
  return g;
}
