import "server-only";
import { and, count, eq, ne } from "drizzle-orm";
import { db, type Tx } from "@/db";
import { groups, participants } from "@/db/schema";
import { audit } from "@/lib/audit";
import { nameKey, participantSchema } from "@/lib/validation";
import { assertUuid, NotFoundError, UserError } from "./errors";
import { beforeRosterChange } from "./draw-state";
import { getUser, lockOwnedGroup, MAX_PARTICIPANTS } from "./groups";

const NAME_TAKEN = "Someone with this name is already in the group";

async function assertNameFree(tx: Tx, groupId: string, key: string, exceptId?: string) {
  const [clash] = await tx
    .select({ id: participants.id })
    .from(participants)
    .where(
      and(
        eq(participants.groupId, groupId),
        eq(participants.nameKey, key),
        exceptId ? ne(participants.id, exceptId) : undefined,
      ),
    );
  if (clash) throw new UserError(NAME_TAKEN, { name: NAME_TAKEN });
}

export async function getParticipant(tx: Tx, groupId: string, participantId: string) {
  assertUuid(participantId);
  const [p] = await tx
    .select()
    .from(participants)
    .where(and(eq(participants.id, participantId), eq(participants.groupId, groupId)));
  if (!p) throw new NotFoundError();
  return p;
}

export async function listParticipants(groupId: string) {
  return db.select().from(participants).where(eq(participants.groupId, groupId)).orderBy(participants.createdAt, participants.name);
}

export async function addParticipant(userId: string, groupId: string, input: unknown) {
  return db.transaction(async (tx) => {
    await lockOwnedGroup(tx, userId, groupId);
    const { defaultCountry } = await getUser(tx, userId);
    const data = participantSchema(defaultCountry).parse(input);
    const key = nameKey(data.name);
    await assertNameFree(tx, groupId, key);
    const [{ n }] = await tx.select({ n: count() }).from(participants).where(eq(participants.groupId, groupId));
    if (n >= MAX_PARTICIPANTS) throw new UserError(`A group can have at most ${MAX_PARTICIPANTS} participants.`);
    const result = await beforeRosterChange(tx, groupId, userId);
    const [p] = await tx
      .insert(participants)
      .values({ groupId, name: data.name, nameKey: key, email: data.email, phoneE164: data.phone, household: data.household })
      .returning();
    await audit(tx, groupId, userId, "participant.added", { participantId: p.id, name: p.name });
    return { ...result, participant: p };
  });
}

/** Name/email/phone edits keep the draw; a household change is a roster change (§7.2). */
export async function updateParticipant(userId: string, groupId: string, participantId: string, input: unknown) {
  return db.transaction(async (tx) => {
    await lockOwnedGroup(tx, userId, groupId);
    const existing = await getParticipant(tx, groupId, participantId);
    const { defaultCountry } = await getUser(tx, userId);
    const data = participantSchema(defaultCountry).parse(input);
    const key = nameKey(data.name);
    await assertNameFree(tx, groupId, key, participantId);
    const result =
      data.household !== existing.household
        ? await beforeRosterChange(tx, groupId, userId)
        : { autoDiscarded: false };
    const [p] = await tx
      .update(participants)
      .set({ name: data.name, nameKey: key, email: data.email, phoneE164: data.phone, household: data.household })
      .where(eq(participants.id, participantId))
      .returning();
    const changed = (["name", "email", "phoneE164", "household"] as const).filter((f) => existing[f] !== p[f]);
    if (changed.length) {
      await audit(tx, groupId, userId, "participant.updated", { participantId, name: p.name, fields: changed });
    }
    return { ...result, participant: p };
  });
}

export async function removeParticipant(userId: string, groupId: string, participantId: string) {
  return db.transaction(async (tx) => {
    const g = await lockOwnedGroup(tx, userId, groupId);
    const p = await getParticipant(tx, groupId, participantId);
    const result = await beforeRosterChange(tx, groupId, userId);
    await tx.delete(participants).where(eq(participants.id, participantId));
    if (p.isAdmin && g.adminParticipates) {
      await tx.update(groups).set({ adminParticipates: false }).where(eq(groups.id, groupId));
    }
    await audit(tx, groupId, userId, "participant.removed", { participantId, name: p.name });
    return result;
  });
}
