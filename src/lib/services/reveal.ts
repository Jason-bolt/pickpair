import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { assignments, draws, groups, participants, revealLinks } from "@/db/schema";

const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export type Reveal =
  | { state: "unknown" }
  | { state: "inactive" }
  | {
      state: "active";
      name: string;
      receivers: string[];
      group: { name: string; occasion: string | null; notes: string | null; budgetMinor: number | null; budgetCurrency: string | null; exchangeDate: string | null };
      lockedAt: Date;
      redrawCount: number;
    };

/**
 * §8.7 lookup. Selects only names and group fields: never emails or phones.
 * Marks the link opened on first view.
 */
export async function lookupReveal(token: string): Promise<Reveal> {
  if (!TOKEN.test(token)) return { state: "unknown" };
  const [row] = await db
    .select({
      linkId: revealLinks.id,
      revokedAt: revealLinks.revokedAt,
      firstOpenedAt: revealLinks.firstOpenedAt,
      participantId: revealLinks.participantId,
      name: participants.name,
      drawId: draws.id,
      status: draws.status,
      lockedAt: draws.lockedAt,
      redrawCount: draws.redrawCount,
      group: {
        name: groups.name,
        occasion: groups.occasion,
        notes: groups.notes,
        budgetMinor: groups.budgetMinor,
        budgetCurrency: groups.budgetCurrency,
        exchangeDate: groups.exchangeDate,
      },
    })
    .from(revealLinks)
    .innerJoin(draws, eq(draws.id, revealLinks.drawId))
    .innerJoin(participants, eq(participants.id, revealLinks.participantId))
    .innerJoin(groups, eq(groups.id, draws.groupId))
    .where(eq(revealLinks.token, token));
  if (!row) return { state: "unknown" };
  if (row.revokedAt || row.status !== "locked") return { state: "inactive" };

  const recv = await db
    .select({ name: participants.name })
    .from(assignments)
    .innerJoin(participants, eq(participants.id, assignments.receiverId))
    .where(and(eq(assignments.drawId, row.drawId), eq(assignments.giverId, row.participantId)))
    .orderBy(participants.name);
  if (!row.firstOpenedAt) {
    await db.update(revealLinks).set({ firstOpenedAt: new Date() }).where(and(eq(revealLinks.id, row.linkId), isNull(revealLinks.firstOpenedAt)));
  }
  return {
    state: "active",
    name: row.name,
    receivers: recv.map((r) => r.name),
    group: row.group,
    lockedAt: row.lockedAt!,
    redrawCount: row.redrawCount,
  };
}

