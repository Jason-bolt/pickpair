import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { exclusions, participants } from "@/db/schema";
import { audit } from "@/lib/audit";
import { checkRows, importSchema, isValidRow, splitExclude } from "@/lib/csv";
import { nameKey, participantSchema } from "@/lib/validation";
import { UserError } from "./errors";
import { beforeRosterChange } from "./draw-state";
import { getUser, lockOwnedGroup, MAX_PARTICIPANTS } from "./groups";

/** §8.4 step 8: re-validate everything, all-or-nothing in one transaction. */
export async function importParticipants(userId: string, groupId: string, input: unknown) {
  const { mode, mutual, skipped, rows } = importSchema.parse(input);
  return db.transaction(async (tx) => {
    await lockOwnedGroup(tx, userId, groupId);
    const { defaultCountry } = await getUser(tx, userId);
    const result = await beforeRosterChange(tx, groupId, userId);

    // Replace keeps the admin's own row; the include-me toggle owns that (DECISIONS.md).
    if (mode === "replace") {
      await tx.delete(participants).where(and(eq(participants.groupId, groupId), eq(participants.isAdmin, false)));
    }
    const existing = await tx.select().from(participants).where(eq(participants.groupId, groupId));
    if (existing.length + rows.length > MAX_PARTICIPANTS) {
      throw new UserError(`A group can have at most ${MAX_PARTICIPANTS} participants. This import would make ${existing.length + rows.length}.`);
    }
    const checks = checkRows(rows, defaultCountry, existing);
    const bad = checks.findIndex((c) => !isValidRow(c));
    if (bad !== -1) throw new UserError(`Row ${bad + 1} (${rows[bad].name || "no name"}) has errors. Fix or skip it and try again.`);

    const schema = participantSchema(defaultCountry);
    const inserted = await tx
      .insert(participants)
      .values(
        rows.map((r) => {
          const d = schema.parse(r);
          return { groupId, name: d.name, nameKey: nameKey(d.name), email: d.email, phoneE164: d.phone, household: d.household };
        }),
      )
      .returning();

    const idByKey = new Map([...existing, ...inserted].map((p) => [p.nameKey, p.id]));
    const pairs = new Map<string, { giverId: string; receiverId: string }>();
    const add = (giverId: string, receiverId: string) => pairs.set(`${giverId}:${receiverId}`, { giverId, receiverId });
    rows.forEach((r) => {
      const giver = idByKey.get(nameKey(r.name))!;
      for (const ex of splitExclude(r.exclude)) {
        const receiver = idByKey.get(nameKey(ex))!;
        add(giver, receiver);
        if (mutual) add(receiver, giver);
      }
    });
    if (pairs.size) {
      await tx
        .insert(exclusions)
        .values([...pairs.values()].map((p) => ({ groupId, ...p })))
        .onConflictDoNothing();
    }
    await audit(tx, groupId, userId, "participants.imported", {
      imported: inserted.length,
      skipped,
      exclusions: pairs.size,
      mode,
    });
    return { ...result, imported: inserted.length };
  });
}
