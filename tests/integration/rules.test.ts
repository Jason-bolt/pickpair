import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/db";
import { draws, exclusions } from "@/db/schema";
import { NotFoundError, UserError } from "@/lib/services/errors";
import * as G from "@/lib/services/groups";
import * as P from "@/lib/services/participants";
import * as R from "@/lib/services/rules";
import { insertDraw, makeUser } from "./helpers";

async function setup(names = ["A", "B", "C"]) {
  const u = await makeUser();
  const g = await G.createGroup(u.id, { name: "G" });
  const ps = [];
  for (const name of names) ps.push((await P.addParticipant(u.id, g.id, { name })).participant);
  return { u, g, ps };
}
const excl = (groupId: string) => db.select().from(exclusions).where(eq(exclusions.groupId, groupId));

describe("rules", () => {
  it("adds mutual and one-way rules and lists mutual pairs as one chip", async () => {
    const { u, g, ps: [a, b, c] } = await setup();
    await R.addExclusion(u.id, g.id, { giverId: a.id, receiverId: b.id, mutual: true });
    await R.addExclusion(u.id, g.id, { giverId: a.id, receiverId: c.id, mutual: false });
    expect(await excl(g.id)).toHaveLength(3);
    const chips = await R.listRules(g.id);
    expect(chips).toHaveLength(2);
    expect(chips.find((x) => x.receiver === "B")?.mutual).toBe(true);
    expect(chips.find((x) => x.receiver === "C")?.mutual).toBe(false);
  });

  it("rejects self, duplicates and people from other groups", async () => {
    const { u, g, ps: [a, b] } = await setup();
    const other = await setup(["X"]);
    await expect(R.addExclusion(u.id, g.id, { giverId: a.id, receiverId: a.id, mutual: false })).rejects.toBeInstanceOf(UserError);
    await R.addExclusion(u.id, g.id, { giverId: a.id, receiverId: b.id, mutual: false });
    await expect(R.addExclusion(u.id, g.id, { giverId: a.id, receiverId: b.id, mutual: false })).rejects.toBeInstanceOf(UserError);
    await expect(R.addExclusion(u.id, g.id, { giverId: a.id, receiverId: other.ps[0].id, mutual: false })).rejects.toBeInstanceOf(NotFoundError);
    await expect(R.addExclusion(other.u.id, g.id, { giverId: a.id, receiverId: b.id, mutual: false })).rejects.toBeInstanceOf(NotFoundError);
  });

  it("removes one direction or both", async () => {
    const { u, g, ps: [a, b] } = await setup();
    await R.addExclusion(u.id, g.id, { giverId: a.id, receiverId: b.id, mutual: true });
    await R.removeExclusion(u.id, g.id, { giverId: a.id, receiverId: b.id, mutual: false });
    expect((await excl(g.id)).map((e) => e.giverId)).toEqual([b.id]);
    await R.addExclusion(u.id, g.id, { giverId: a.id, receiverId: b.id, mutual: false });
    await R.removeExclusion(u.id, g.id, { giverId: b.id, receiverId: a.id, mutual: true });
    expect(await excl(g.id)).toHaveLength(0);
  });

  it("discards a draft on rule change and blocks while locked", async () => {
    const { u, g, ps: [a, b] } = await setup();
    await insertDraw(g.id, "draft");
    expect((await R.addExclusion(u.id, g.id, { giverId: a.id, receiverId: b.id, mutual: true })).autoDiscarded).toBe(true);
    expect(await db.select().from(draws).where(eq(draws.groupId, g.id))).toHaveLength(0);
    await insertDraw(g.id, "locked");
    await expect(R.removeExclusion(u.id, g.id, { giverId: a.id, receiverId: b.id, mutual: true })).rejects.toBeInstanceOf(UserError);
  });

  it("validates draw settings against the group size", async () => {
    const { u, g } = await setup(["A", "B", "C", "D"]);
    await R.updateDrawSettings(u.id, g.id, { giftsPerPerson: 3, avoidRepeats: false, noSwaps: true, singleChain: false });
    expect(await G.getOwnedGroup(u.id, g.id)).toMatchObject({ giftsPerPerson: 3, avoidRepeats: false, noSwaps: true });
    await expect(R.updateDrawSettings(u.id, g.id, { giftsPerPerson: 4, avoidRepeats: true, noSwaps: false, singleChain: false })).rejects.toThrow();
    await expect(R.updateDrawSettings(u.id, g.id, { giftsPerPerson: 2, avoidRepeats: true, noSwaps: false, singleChain: true })).rejects.toThrow();
    await expect(R.updateDrawSettings(u.id, g.id, { giftsPerPerson: 0, avoidRepeats: true, noSwaps: false, singleChain: false })).rejects.toThrow();
    await R.updateDrawSettings(u.id, g.id, { giftsPerPerson: 1, avoidRepeats: true, noSwaps: false, singleChain: true });
  });
});
