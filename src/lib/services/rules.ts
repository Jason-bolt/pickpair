import "server-only";
import { aliasedTable, and, count, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { exclusions, groups, participants } from "@/db/schema";
import { audit } from "@/lib/audit";
import { drawSettingsSchema, exclusionSchema } from "@/lib/validation";
import { UserError } from "./errors";
import { beforeRosterChange } from "./draw-state";
import { lockOwnedGroup } from "./groups";
import { getParticipant } from "./participants";

export type RuleChip = { giverId: string; giver: string; receiverId: string; receiver: string; mutual: boolean };

/** Exclusions as chips: a pair present in both directions is one mutual chip (§8.5). */
export async function listRules(groupId: string): Promise<RuleChip[]> {
  const g = aliasedTable(participants, "g");
  const r = aliasedTable(participants, "r");
  const rows = await db
    .select({ giverId: exclusions.giverId, giver: g.name, receiverId: exclusions.receiverId, receiver: r.name })
    .from(exclusions)
    .innerJoin(g, eq(g.id, exclusions.giverId))
    .innerJoin(r, eq(r.id, exclusions.receiverId))
    .where(eq(exclusions.groupId, groupId))
    .orderBy(g.name, r.name);
  const has = new Set(rows.map((x) => `${x.giverId}:${x.receiverId}`));
  const out: RuleChip[] = [];
  const seen = new Set<string>();
  for (const x of rows) {
    const mutual = has.has(`${x.receiverId}:${x.giverId}`);
    const k = mutual ? [x.giverId, x.receiverId].sort().join(":") : `${x.giverId}:${x.receiverId}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ ...x, mutual });
  }
  return out;
}

export async function addExclusion(userId: string, groupId: string, input: unknown) {
  const { giverId, receiverId, mutual } = exclusionSchema.parse(input);
  if (giverId === receiverId) throw new UserError("Pick two different people.", { receiverId: "Pick someone else" });
  return db.transaction(async (tx) => {
    await lockOwnedGroup(tx, userId, groupId);
    const giver = await getParticipant(tx, groupId, giverId);
    const receiver = await getParticipant(tx, groupId, receiverId);
    const pairs = [{ giverId, receiverId }, ...(mutual ? [{ giverId: receiverId, receiverId: giverId }] : [])];
    const result = await beforeRosterChange(tx, groupId, userId);
    const inserted = await tx
      .insert(exclusions)
      .values(pairs.map((p) => ({ groupId, ...p })))
      .onConflictDoNothing()
      .returning({ id: exclusions.id });
    if (inserted.length === 0) throw new UserError("That rule already exists.");
    await audit(tx, groupId, userId, "rule.added", { giver: giver.name, receiver: receiver.name, giverId, receiverId, mutual });
    return result;
  });
}

export async function removeExclusion(userId: string, groupId: string, input: unknown) {
  const { giverId, receiverId, mutual } = exclusionSchema.parse(input);
  return db.transaction(async (tx) => {
    await lockOwnedGroup(tx, userId, groupId);
    const giver = await getParticipant(tx, groupId, giverId);
    const receiver = await getParticipant(tx, groupId, receiverId);
    const result = await beforeRosterChange(tx, groupId, userId);
    const one = (a: string, b: string) => and(eq(exclusions.giverId, a), eq(exclusions.receiverId, b));
    const deleted = await tx
      .delete(exclusions)
      .where(and(eq(exclusions.groupId, groupId), mutual ? or(one(giverId, receiverId), one(receiverId, giverId)) : one(giverId, receiverId)))
      .returning({ id: exclusions.id });
    if (deleted.length) {
      await audit(tx, groupId, userId, "rule.removed", { giver: giver.name, receiver: receiver.name, giverId, receiverId, mutual });
    }
    return result;
  });
}

/** Saved on the group as defaults for the next draw (§8.5). Doesn't touch an existing draft. */
export async function updateDrawSettings(userId: string, groupId: string, input: unknown) {
  return db.transaction(async (tx) => {
    await lockOwnedGroup(tx, userId, groupId);
    const [{ n }] = await tx.select({ n: count() }).from(participants).where(eq(participants.groupId, groupId));
    const data = drawSettingsSchema(n).parse(input);
    await tx.update(groups).set(data).where(eq(groups.id, groupId));
    await audit(tx, groupId, userId, "settings.updated", data);
  });
}
