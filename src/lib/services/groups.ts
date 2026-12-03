import "server-only";
import { and, count, desc, eq, inArray, sql } from "drizzle-orm";
import { db, type Tx } from "@/db";
import { draws, groups, participants, user } from "@/db/schema";
import { audit } from "@/lib/audit";
import { groupSchema, nameKey } from "@/lib/validation";
import { assertUuid, NotFoundError, UserError } from "./errors";
import { beforeRosterChange } from "./draw-state";

export const MAX_GROUPS = 50;
export const MAX_PARTICIPANTS = 500;

export async function getOwnedGroup(userId: string, groupId: string, tx: Tx | typeof db = db) {
  assertUuid(groupId);
  const [g] = await tx.select().from(groups).where(and(eq(groups.id, groupId), eq(groups.ownerId, userId)));
  if (!g) throw new NotFoundError();
  return g;
}

/** Ownership check + row lock: serialises every write to one group (§8.6 concurrency AC). */
export async function lockOwnedGroup(tx: Tx, userId: string, groupId: string) {
  assertUuid(groupId);
  const [g] = await tx
    .select()
    .from(groups)
    .where(and(eq(groups.id, groupId), eq(groups.ownerId, userId)))
    .for("update");
  if (!g) throw new NotFoundError();
  return g;
}

export async function getUser(tx: Tx | typeof db, userId: string) {
  const [u] = await tx.select().from(user).where(eq(user.id, userId));
  if (!u) throw new NotFoundError();
  return u;
}

export async function listGroups(userId: string) {
  const rows = await db
    .select({
      id: groups.id,
      name: groups.name,
      exchangeDate: groups.exchangeDate,
      participantCount: sql<number>`(select count(*)::int from ${participants} where ${participants.groupId} = ${groups.id})`,
      drawStatus: sql<string | null>`(select ${draws.status} from ${draws} where ${draws.groupId} = ${groups.id} and ${draws.status} in ('draft','locked') limit 1)`,
    })
    .from(groups)
    .where(eq(groups.ownerId, userId))
    .orderBy(desc(groups.createdAt));
  return rows;
}

export async function createGroup(userId: string, input: unknown) {
  const raw = (input ?? {}) as Record<string, unknown>;
  const data = groupSchema.parse(raw);
  const includeMe = raw.adminParticipates === true;
  return db.transaction(async (tx) => {
    const u = await getUser(tx, userId);
    // Lock the user row so concurrent creates can't both pass the limit check.
    await tx.select({ id: user.id }).from(user).where(eq(user.id, userId)).for("update");
    const [{ n }] = await tx.select({ n: count() }).from(groups).where(eq(groups.ownerId, userId));
    if (n >= MAX_GROUPS) throw new UserError(`You can have at most ${MAX_GROUPS} groups.`);
    const [g] = await tx
      .insert(groups)
      .values({ ...data, ownerId: userId, adminParticipates: includeMe })
      .returning();
    await audit(tx, g.id, userId, "group.created", { name: g.name });
    if (includeMe) {
      const [p] = await tx
        .insert(participants)
        .values({ groupId: g.id, name: u.name, nameKey: nameKey(u.name), email: u.email, isAdmin: true })
        .returning();
      await audit(tx, g.id, userId, "participant.added", { participantId: p.id, name: p.name, isAdmin: true });
    }
    return g;
  });
}

export async function updateGroup(userId: string, groupId: string, input: unknown) {
  const data = groupSchema.parse(input);
  await db.transaction(async (tx) => {
    await lockOwnedGroup(tx, userId, groupId);
    await tx.update(groups).set(data).where(eq(groups.id, groupId));
    await audit(tx, groupId, userId, "group.updated", { name: data.name });
  });
}

export async function deleteGroup(userId: string, groupId: string, confirmName: unknown) {
  await db.transaction(async (tx) => {
    const g = await lockOwnedGroup(tx, userId, groupId);
    if (typeof confirmName !== "string" || confirmName.trim() !== g.name) {
      throw new UserError("Type the group name exactly to confirm.", { confirm: "Doesn't match the group name" });
    }
    await tx.delete(groups).where(eq(groups.id, groupId));
  });
}

/** §7.3: on → admin participant row from the account; off → delete it (exclusions cascade). */
export async function setAdminParticipates(userId: string, groupId: string, on: unknown) {
  if (typeof on !== "boolean") throw new UserError("Invalid value");
  return db.transaction(async (tx) => {
    const g = await lockOwnedGroup(tx, userId, groupId);
    const [existing] = await tx
      .select()
      .from(participants)
      .where(and(eq(participants.groupId, groupId), eq(participants.isAdmin, true)));
    if (on === Boolean(existing)) return { autoDiscarded: false };
    const result = await beforeRosterChange(tx, groupId, userId);
    if (on) {
      const u = await getUser(tx, userId);
      const [{ n }] = await tx.select({ n: count() }).from(participants).where(eq(participants.groupId, groupId));
      if (n >= MAX_PARTICIPANTS) throw new UserError(`A group can have at most ${MAX_PARTICIPANTS} participants.`);
      const key = nameKey(u.name);
      const [clash] = await tx
        .select({ id: participants.id })
        .from(participants)
        .where(and(eq(participants.groupId, groupId), eq(participants.nameKey, key)));
      if (clash) throw new UserError(`Someone named "${u.name}" is already in this group. Rename them first.`);
      const [p] = await tx
        .insert(participants)
        .values({ groupId, name: u.name, nameKey: key, email: u.email, isAdmin: true })
        .returning();
      await audit(tx, groupId, userId, "participant.added", { participantId: p.id, name: p.name, isAdmin: true });
    } else {
      await tx.delete(participants).where(inArray(participants.id, [existing!.id]));
      await audit(tx, groupId, userId, "participant.removed", {
        participantId: existing!.id,
        name: existing!.name,
        isAdmin: true,
      });
    }
    await tx.update(groups).set({ adminParticipates: on }).where(eq(groups.id, g.id));
    return result;
  });
}
