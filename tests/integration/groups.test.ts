import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/db";
import { auditLog, draws, exclusions, groups, participants } from "@/db/schema";
import { NotFoundError, UserError } from "@/lib/services/errors";
import * as G from "@/lib/services/groups";
import * as P from "@/lib/services/participants";
import * as account from "@/lib/services/account";
import { insertDraw, makeUser } from "./helpers";

const count = async (table: typeof participants | typeof groups, groupId: string) =>
  (await db.select().from(table).where(eq(table === groups ? groups.id : participants.groupId, groupId))).length;

describe("groups", () => {
  it("creates a group with the admin as a participant and audits it", async () => {
    const u = await makeUser("Ama Admin");
    const g = await G.createGroup(u.id, { name: "  Office  ", budgetAmount: "25.50", budgetCurrency: "ghs", adminParticipates: true });
    expect(g.name).toBe("Office");
    expect(g.budgetMinor).toBe(2550);
    expect(g.budgetCurrency).toBe("GHS");
    const ps = await P.listParticipants(g.id);
    expect(ps).toHaveLength(1);
    expect(ps[0]).toMatchObject({ isAdmin: true, name: "Ama Admin", email: u.email });
    const log = await db.select().from(auditLog).where(eq(auditLog.groupId, g.id));
    expect(log.map((l) => l.action).sort()).toEqual(["group.created", "participant.added"]);
  });

  it("rejects invalid input with no write", async () => {
    const u = await makeUser();
    await expect(G.createGroup(u.id, { name: "" })).rejects.toThrow();
    await expect(G.createGroup(u.id, { name: "x", budgetAmount: "10" })).rejects.toThrow(); // no currency
    await expect(G.createGroup(u.id, { name: "x", budgetAmount: "10.123", budgetCurrency: "USD" })).rejects.toThrow();
    await expect(G.createGroup(u.id, { name: "x", budgetCurrency: "ZZZ" })).rejects.toThrow();
    await expect(G.createGroup(u.id, { name: "a".repeat(61) })).rejects.toThrow();
    await expect(G.createGroup(u.id, { name: "x", notes: "n".repeat(501) })).rejects.toThrow();
    expect(await G.listGroups(u.id)).toHaveLength(0);
  });

  it("caps groups per admin at 50", async () => {
    const u = await makeUser();
    await db.insert(groups).values(Array.from({ length: 50 }, (_, i) => ({ ownerId: u.id, name: `g${i}` })));
    await expect(G.createGroup(u.id, { name: "one more" })).rejects.toBeInstanceOf(UserError);
  });

  it("returns not-found for another admin's group on every operation", async () => {
    const a = await makeUser("A");
    const b = await makeUser("B");
    const g = await G.createGroup(a.id, { name: "A's group", adminParticipates: true });
    const [p] = await P.listParticipants(g.id);
    const attempts = [
      () => G.getOwnedGroup(b.id, g.id),
      () => G.updateGroup(b.id, g.id, { name: "hacked" }),
      () => G.deleteGroup(b.id, g.id, "A's group"),
      () => G.setAdminParticipates(b.id, g.id, true),
      () => P.addParticipant(b.id, g.id, { name: "Mallory" }),
      () => P.updateParticipant(b.id, g.id, p.id, { name: "Mallory" }),
      () => P.removeParticipant(b.id, g.id, p.id),
      () => G.getOwnedGroup(b.id, "not-a-uuid"),
    ];
    for (const attempt of attempts) await expect(attempt()).rejects.toBeInstanceOf(NotFoundError);
    expect((await G.getOwnedGroup(a.id, g.id)).name).toBe("A's group");
    expect(await count(participants, g.id)).toBe(1);
  });

  it("deletes only with the exact group name", async () => {
    const u = await makeUser();
    const g = await G.createGroup(u.id, { name: "Family" });
    await expect(G.deleteGroup(u.id, g.id, "family")).rejects.toBeInstanceOf(UserError);
    await G.deleteGroup(u.id, g.id, "Family");
    expect(await count(groups, g.id)).toBe(0);
  });
});

describe("participants", () => {
  it("enforces case- and whitespace-insensitive unique names (§6 AC)", async () => {
    const u = await makeUser();
    const g = await G.createGroup(u.id, { name: "G" });
    await P.addParticipant(u.id, g.id, { name: "ama mensah" });
    await expect(P.addParticipant(u.id, g.id, { name: "Ama  Mensah" })).rejects.toBeInstanceOf(UserError);
    const { participant: kofi } = await P.addParticipant(u.id, g.id, { name: "Kofi" });
    await expect(P.updateParticipant(u.id, g.id, kofi.id, { name: " AMA mensah " })).rejects.toBeInstanceOf(UserError);
    expect(await count(participants, g.id)).toBe(2);
  });

  it("normalises email, phone and household", async () => {
    const u = await makeUser("Admin", "GH");
    const g = await G.createGroup(u.id, { name: "G" });
    const { participant } = await P.addParticipant(u.id, g.id, {
      name: "  Kofi   Mensah ",
      email: " KOFI@Example.com ",
      phone: "0201234567",
      household: " Mensah ",
    });
    expect(participant).toMatchObject({
      name: "Kofi Mensah",
      email: "kofi@example.com",
      phoneE164: "+233201234567",
      household: "mensah",
    });
    await expect(P.addParticipant(u.id, g.id, { name: "Bad", phone: "123" })).rejects.toThrow();
    await expect(P.addParticipant(u.id, g.id, { name: "Bad", email: "nope" })).rejects.toThrow();
    await expect(P.addParticipant(u.id, g.id, { name: "Bad", household: "h".repeat(41) })).rejects.toThrow();
    expect(await count(participants, g.id)).toBe(1);
  });

  it("include-me toggle adds and removes the admin row with its exclusions (§7.3)", async () => {
    const u = await makeUser("Admin Person");
    const g = await G.createGroup(u.id, { name: "G" });
    await G.setAdminParticipates(u.id, g.id, true);
    const [me] = await P.listParticipants(g.id);
    expect(me.isAdmin).toBe(true);
    const { participant: other } = await P.addParticipant(u.id, g.id, { name: "Other" });
    await db.insert(exclusions).values({ groupId: g.id, giverId: me.id, receiverId: other.id });
    await G.setAdminParticipates(u.id, g.id, false);
    expect((await P.listParticipants(g.id)).map((p) => p.name)).toEqual(["Other"]);
    expect(await db.select().from(exclusions).where(eq(exclusions.groupId, g.id))).toHaveLength(0);
    expect((await G.getOwnedGroup(u.id, g.id)).adminParticipates).toBe(false);
  });

  it("auto-discards a draft on roster change and keeps it on a name edit (§7.2)", async () => {
    const u = await makeUser();
    const g = await G.createGroup(u.id, { name: "G" });
    const { participant: a } = await P.addParticipant(u.id, g.id, { name: "A" });
    await insertDraw(g.id, "draft");
    expect((await P.updateParticipant(u.id, g.id, a.id, { name: "A renamed" })).autoDiscarded).toBe(false);
    expect(await db.select().from(draws).where(eq(draws.groupId, g.id))).toHaveLength(1);
    const r = await P.addParticipant(u.id, g.id, { name: "B" });
    expect(r.autoDiscarded).toBe(true);
    expect(await db.select().from(draws).where(eq(draws.groupId, g.id))).toHaveLength(0);
    const actions = (await db.select().from(auditLog).where(eq(auditLog.groupId, g.id))).map((l) => l.action);
    expect(actions).toContain("draw.auto_discarded");
  });

  it("blocks roster changes while a draw is locked but allows contact edits (§7.2)", async () => {
    const u = await makeUser();
    const g = await G.createGroup(u.id, { name: "G" });
    const { participant: a } = await P.addParticipant(u.id, g.id, { name: "A" });
    await insertDraw(g.id, "locked");
    await expect(P.addParticipant(u.id, g.id, { name: "B" })).rejects.toBeInstanceOf(UserError);
    await expect(P.removeParticipant(u.id, g.id, a.id)).rejects.toBeInstanceOf(UserError);
    await expect(P.updateParticipant(u.id, g.id, a.id, { name: "A", household: "x" })).rejects.toBeInstanceOf(UserError);
    await expect(G.setAdminParticipates(u.id, g.id, true)).rejects.toBeInstanceOf(UserError);
    await P.updateParticipant(u.id, g.id, a.id, { name: "A2", email: "a@example.com" });
    expect((await P.listParticipants(g.id))[0].name).toBe("A2");
  });

  it("audit payloads never contain emails or phones", async () => {
    const u = await makeUser();
    const g = await G.createGroup(u.id, { name: "G", adminParticipates: true });
    const { participant } = await P.addParticipant(u.id, g.id, { name: "P", email: "p@example.com", phone: "+14155550123" });
    await P.updateParticipant(u.id, g.id, participant.id, { name: "P", email: "q@example.com", phone: "+14155550124" });
    const log = JSON.stringify(await db.select().from(auditLog).where(eq(auditLog.groupId, g.id)));
    expect(log).not.toMatch(/@example\.com|415555/);
  });
});

describe("account deletion", () => {
  it("cascades to groups and participants", async () => {
    const u = await makeUser();
    const g = await G.createGroup(u.id, { name: "G", adminParticipates: true });
    await expect(account.deleteAccount(u.id, "delete")).rejects.toBeInstanceOf(UserError);
    await account.deleteAccount(u.id, "DELETE");
    expect(await count(groups, g.id)).toBe(0);
    expect(await count(participants, g.id)).toBe(0);
  });
});

describe("listGroups", () => {
  it("counts participants and reports the current draw status", async () => {
    const u = await makeUser();
    const g = await G.createGroup(u.id, { name: "Counted", adminParticipates: true });
    await P.addParticipant(u.id, g.id, { name: "Two" });
    await insertDraw(g.id, "draft");
    const other = await G.createGroup(u.id, { name: "Empty" });
    const rows = await G.listGroups(u.id);
    expect(rows.find((r) => r.id === g.id)).toMatchObject({ participantCount: 2, drawStatus: "draft" });
    expect(rows.find((r) => r.id === other.id)).toMatchObject({ participantCount: 0, drawStatus: null });
  });
});
