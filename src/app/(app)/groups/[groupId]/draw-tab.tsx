import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { exclusions, type groups } from "@/db/schema";
import { listParticipants } from "@/lib/services/participants";
import { currentDraw } from "@/lib/services/draw-state";
import { drawView } from "@/lib/services/draws";
import { formatBudget, formatDate } from "@/lib/format";
import { DrawPanel } from "./draw-panel";

export async function DrawTab({ group }: { group: typeof groups.$inferSelect }) {
  const [people, draw, [{ n: rules }]] = await Promise.all([
    listParticipants(group.id),
    db.transaction((tx) => currentDraw(tx, group.id)),
    db.select({ n: count() }).from(exclusions).where(eq(exclusions.groupId, group.id)),
  ]);
  const households = new Set(people.map((p) => p.household).filter(Boolean)).size;
  const view = draw ? await drawView(group.id, draw) : null;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const budget = formatBudget(group.budgetMinor, group.budgetCurrency, "en");
  const date = formatDate(group.exchangeDate, "en");
  const shareFacts = [budget && `Budget: ${budget}`, date && `Exchange: ${date}`].filter(Boolean).join("\n");

  return (
    <DrawPanel
      groupId={group.id}
      groupName={group.name}
      shareFacts={shareFacts}
      names={Object.fromEntries(people.map((p) => [p.id, p.name]))}
      preflight={{ eligible: people.length, N: group.giftsPerPerson, rules, households, avoidRepeats: group.avoidRepeats }}
      draw={
        view && {
          id: view.draw.id,
          status: view.draw.status as "draft" | "locked",
          N: view.draw.giftsPerPerson,
          redrawCount: view.draw.redrawCount,
          relaxed: view.draw.relaxedPreviousDraws,
          rows: view.rows.map((r) => ({
            giverId: r.giver.id,
            giver: r.giver.name,
            isAdmin: r.giver.isAdmin,
            phone: r.giver.phoneE164,
            assignments: r.assignments.map((a) => ({ id: a.id, receiver: a.receiver.name })),
            url: r.link ? `${appUrl}/r/${r.link.token}` : null,
            opened: Boolean(r.link?.firstOpenedAt),
          })),
        }
      }
    />
  );
}
