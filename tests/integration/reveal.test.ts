import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/db";
import { revealLinks } from "@/db/schema";
import * as D from "@/lib/services/draws";
import * as G from "@/lib/services/groups";
import * as P from "@/lib/services/participants";
import { lookupReveal } from "@/lib/services/reveal";
import { makeUser } from "./helpers";

describe("lookupReveal", () => {
  it("shows the receiver, marks opened, never returns contact data, and goes inactive", async () => {
    const u = await makeUser();
    const g = await G.createGroup(u.id, { name: "G" });
    const ps = [];
    for (const n of ["A", "B", "C"]) ps.push((await P.addParticipant(u.id, g.id, { name: n, email: `${n}@example.com`, phone: "+14155550123" })).participant);
    const r = await D.createDraw(u.id, g.id);
    if (!r.ok) throw new Error();
    await D.lockDraw(u.id, g.id, r.drawId);
    const [link] = await db.select().from(revealLinks).where(eq(revealLinks.participantId, ps[0].id));
    const v = await lookupReveal(link.token);
    expect(v.state).toBe("active");
    expect(JSON.stringify(v)).not.toMatch(/@|4155550123/);
    if (v.state === "active") expect(v.receivers).toHaveLength(1);
    expect((await db.select().from(revealLinks).where(eq(revealLinks.id, link.id)))[0].firstOpenedAt).not.toBeNull();
    expect((await lookupReveal("short")).state).toBe("unknown");
    expect((await lookupReveal("a".repeat(43))).state).toBe("unknown");
    await D.startNewDraw(u.id, g.id, r.drawId);
    expect((await lookupReveal(link.token)).state).toBe("inactive");
  });
});
