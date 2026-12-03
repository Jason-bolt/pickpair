import { and, eq, isNull } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/db";
import { assignments, auditLog, draws, revealLinks } from "@/db/schema";
import { NotFoundError, UserError } from "@/lib/services/errors";
import * as D from "@/lib/services/draws";
import * as G from "@/lib/services/groups";
import * as P from "@/lib/services/participants";
import * as R from "@/lib/services/rules";
import * as account from "@/lib/services/account";
import { makeUser } from "./helpers";

async function group(names: string[], households: (string | null)[] = []) {
  const u = await makeUser();
  const g = await G.createGroup(u.id, { name: "Fam" });
  const ps = [];
  for (const [i, name] of names.entries()) ps.push((await P.addParticipant(u.id, g.id, { name, household: households[i] ?? "" })).participant);
  return { u, g, ps };
}
const drawRows = (groupId: string) => db.select().from(draws).where(eq(draws.groupId, groupId));
const edges = async (drawId: string) =>
  (await db.select().from(assignments).where(eq(assignments.drawId, drawId))).map((a) => `${a.giverId}>${a.receiverId}`).sort();

describe("draw lifecycle", () => {
  it("draft → redraw → lock → start new → draft avoids the archived pairings", async () => {
    const { u, g } = await group(["A", "B", "C"]);
    const r = await D.createDraw(u.id, g.id);
    if (!r.ok) throw new Error("draw failed");
    const first = await edges(r.drawId);
    await D.redraw(u.id, g.id, r.drawId);
    const [d] = await drawRows(g.id);
    expect(d.redrawCount).toBe(1);
    await D.lockDraw(u.id, g.id, r.drawId);
    const links = await db.select().from(revealLinks).where(eq(revealLinks.drawId, r.drawId));
    expect(links).toHaveLength(3);
    expect(links.every((l) => /^[A-Za-z0-9_-]{43}$/.test(l.token))).toBe(true);
    const locked = await edges(r.drawId);
    await D.startNewDraw(u.id, g.id, r.drawId);
    expect((await db.select().from(revealLinks).where(and(eq(revealLinks.drawId, r.drawId), isNull(revealLinks.revokedAt))))).toHaveLength(0);
    const r2 = await D.createDraw(u.id, g.id);
    if (!r2.ok) throw new Error("second draw failed");
    expect(await edges(r2.drawId)).not.toEqual(locked); // 3 people: the other 3-cycle
    expect(first).toHaveLength(3);
    const actions = (await db.select().from(auditLog).where(eq(auditLog.groupId, g.id))).map((l) => l.action);
    expect(actions).toEqual(expect.arrayContaining(["draw.created", "draw.redrawn", "draw.locked", "draw.archived"]));
  });

  it("infeasible groups save nothing and explain who is blocked", async () => {
    const { u, g, ps } = await group(["A", "B", "C"], ["x", "x", null]);
    const r = await D.createDraw(u.id, g.id);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.failure.code).toBe("INFEASIBLE");
    if (!r.ok) expect(r.failure.blockingGivers?.length).toBeGreaterThan(0);
    expect(await drawRows(g.id)).toHaveLength(0);
    expect(ps).toHaveLength(3);
  });

  it("two simultaneous createDraw calls produce exactly one draft", async () => {
    const { u, g } = await group(["A", "B", "C", "D"]);
    const results = await Promise.allSettled([D.createDraw(u.id, g.id), D.createDraw(u.id, g.id)]);
    expect(results.filter((r) => r.status === "fulfilled" && r.value.ok)).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected" && r.reason instanceof UserError)).toHaveLength(1);
    expect(await drawRows(g.id)).toHaveLength(1);
  });

  it("swap succeeds when rules hold and is refused when it breaks one", async () => {
    const { u, g, ps } = await group(["A", "B", "C", "D"]);
    const r = await D.createDraw(u.id, g.id);
    if (!r.ok) throw new Error();
    const rows = await db.select().from(assignments).where(eq(assignments.drawId, r.drawId));
    // Find a valid swap and an invalid one by brute force over pairs.
    let ok = 0;
    let refused = 0;
    for (const x of rows) for (const y of rows) {
      if (x.id >= y.id) continue;
      const before = await edges(r.drawId);
      try {
        await D.swapAssignments(u.id, g.id, r.drawId, x.id, y.id);
        ok++;
        await D.swapAssignments(u.id, g.id, r.drawId, x.id, y.id); // swap back
      } catch (e) {
        expect(e).toBeInstanceOf(UserError);
        refused++;
        expect(await edges(r.drawId)).toEqual(before);
      }
    }
    expect(ok + refused).toBe(6);
    expect(refused).toBeGreaterThan(0); // some swap creates a self-assignment
    expect(ps).toHaveLength(4);
  });

  it("cancel needs the group name, revokes links, and is ignored for repeat avoidance", async () => {
    const { u, g } = await group(["A", "B", "C"]);
    const r = await D.createDraw(u.id, g.id);
    if (!r.ok) throw new Error();
    await D.lockDraw(u.id, g.id, r.drawId);
    await expect(D.cancelDraw(u.id, g.id, r.drawId, "nope")).rejects.toBeInstanceOf(UserError);
    await D.cancelDraw(u.id, g.id, r.drawId, "Fam");
    const [d] = await drawRows(g.id);
    expect(d.status).toBe("cancelled");
    const r2 = await D.createDraw(u.id, g.id);
    expect(r2.ok && (await db.select().from(draws).where(eq(draws.id, r2.drawId)))[0].relaxedPreviousDraws).toBe(0);
  });

  it("lifecycle guards: no lock twice, no redraw after lock, other admins get not-found", async () => {
    const { u, g } = await group(["A", "B", "C"]);
    const other = await makeUser();
    const r = await D.createDraw(u.id, g.id);
    if (!r.ok) throw new Error();
    await expect(D.createDraw(u.id, g.id)).rejects.toBeInstanceOf(UserError);
    for (const f of [
      () => D.createDraw(other.id, g.id),
      () => D.redraw(other.id, g.id, r.drawId),
      () => D.lockDraw(other.id, g.id, r.drawId),
      () => D.discardDraft(other.id, g.id, r.drawId),
      () => D.cancelDraw(other.id, g.id, r.drawId, "Fam"),
      () => D.startNewDraw(other.id, g.id, r.drawId),
    ]) await expect(f()).rejects.toBeInstanceOf(NotFoundError);
    await D.lockDraw(u.id, g.id, r.drawId);
    await expect(D.lockDraw(u.id, g.id, r.drawId)).rejects.toBeInstanceOf(UserError);
    await expect(D.redraw(u.id, g.id, r.drawId)).rejects.toBeInstanceOf(UserError);
    await expect(D.discardDraft(u.id, g.id, r.drawId)).rejects.toBeInstanceOf(UserError);
  });

  it("rule changes auto-discard a draft; account deletion removes links", async () => {
    const { u, g, ps } = await group(["A", "B", "C", "D"]);
    const r = await D.createDraw(u.id, g.id);
    if (!r.ok) throw new Error();
    await R.addExclusion(u.id, g.id, { giverId: ps[0].id, receiverId: ps[1].id, mutual: true });
    expect(await drawRows(g.id)).toHaveLength(0);
    const r2 = await D.createDraw(u.id, g.id);
    if (!r2.ok) throw new Error();
    await D.lockDraw(u.id, g.id, r2.drawId);
    await account.deleteAccount(u.id, "DELETE");
    expect(await db.select().from(revealLinks).where(eq(revealLinks.drawId, r2.drawId))).toHaveLength(0);
  });

  it("reissue revokes the old link and creates a new one", async () => {
    const { u, g, ps } = await group(["A", "B", "C"]);
    const r = await D.createDraw(u.id, g.id);
    if (!r.ok) throw new Error();
    await D.lockDraw(u.id, g.id, r.drawId);
    const [old] = await db.select().from(revealLinks).where(eq(revealLinks.participantId, ps[0].id));
    const { token } = await D.reissueLink(u.id, g.id, r.drawId, ps[0].id);
    expect(token).not.toBe(old.token);
    const all = await db.select().from(revealLinks).where(eq(revealLinks.participantId, ps[0].id));
    expect(all.filter((l) => !l.revokedAt).map((l) => l.token)).toEqual([token]);
  });
});
