import "server-only";
import { cache } from "react";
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
 * Read-only: link-preview bots (WhatsApp, iMessage, Slack) fetch the page too, so "opened"
 * is recorded by markRevealOpened when the person taps Reveal. Cached per request so the
 * page, its metadata and its share image share one query.
 */
export const lookupReveal = cache(async (token: string): Promise<Reveal> => {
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
  return {
    state: "active",
    name: row.name,
    receivers: recv.map((r) => r.name),
    group: row.group,
    lockedAt: row.lockedAt!,
    redrawCount: row.redrawCount,
  };
});

/** Records the first reveal. Only for active links; later reveals keep the first time. */
export async function markRevealOpened(token: string) {
  if (!TOKEN.test(token)) return;
  const [row] = await db
    .select({ id: revealLinks.id })
    .from(revealLinks)
    .innerJoin(draws, eq(draws.id, revealLinks.drawId))
    .where(and(eq(revealLinks.token, token), isNull(revealLinks.revokedAt), eq(draws.status, "locked")));
  if (row) await db.update(revealLinks).set({ firstOpenedAt: new Date() }).where(and(eq(revealLinks.id, row.id), isNull(revealLinks.firstOpenedAt)));
}
