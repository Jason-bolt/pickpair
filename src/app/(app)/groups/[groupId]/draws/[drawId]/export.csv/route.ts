import { db } from "@/db";
import { getSession } from "@/lib/session";
import { getOwnedGroup } from "@/lib/services/groups";
import { drawView, getDraw } from "@/lib/services/draws";
import { NotFoundError } from "@/lib/services/errors";
import { slugify, toCsv } from "@/lib/csv-export";

const notFound = () => new Response("Not found", { status: 404 });

/** §9 pairing export. Owner only; 404 otherwise (§5). */
export async function GET(_req: Request, ctx: RouteContext<"/groups/[groupId]/draws/[drawId]/export.csv">) {
  const { groupId, drawId } = await ctx.params;
  const s = await getSession();
  if (!s?.user.emailVerified) return notFound();
  try {
    const group = await getOwnedGroup(s.user.id, groupId);
    const draw = await getDraw(db, group.id, drawId);
    if (draw.status !== "locked") return notFound();
    const { rows } = await drawView(group.id, draw);
    const csv = toCsv(["giver", "receiver"], rows.flatMap((r) => r.assignments.map((a) => [r.giver.name, a.receiver.name])));
    const date = draw.lockedAt!.toISOString().slice(0, 10);
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${slugify(group.name)}-draw-${date}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    if (e instanceof NotFoundError) return notFound();
    throw e;
  }
}
