import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/db";
import { auditLog, exclusions } from "@/db/schema";
import { UserError } from "@/lib/services/errors";
import * as G from "@/lib/services/groups";
import * as P from "@/lib/services/participants";
import { importParticipants } from "@/lib/services/import";
import { insertDraw, makeUser } from "./helpers";

const row = (name: string, extra: Partial<Record<"email" | "phone" | "household" | "exclude", string>> = {}) => ({
  name,
  email: "",
  phone: "",
  household: "",
  exclude: "",
  ...extra,
});

describe("importParticipants", () => {
  it("imports rows and mutual exclusions in append mode", async () => {
    const u = await makeUser("Admin", "GH");
    const g = await G.createGroup(u.id, { name: "G", adminParticipates: true });
    await P.addParticipant(u.id, g.id, { name: "Existing" });
    const r = await importParticipants(u.id, g.id, {
      mode: "append",
      mutual: true,
      skipped: 1,
      rows: [row("Kofi", { phone: "0201234567", household: "Mensah" }), row("Jane", { exclude: "kofi;existing" })],
    });
    expect(r.imported).toBe(2);
    const ps = await P.listParticipants(g.id);
    expect(ps).toHaveLength(4);
    expect(ps.find((p) => p.name === "Kofi")?.phoneE164).toBe("+233201234567");
    expect(await db.select().from(exclusions).where(eq(exclusions.groupId, g.id))).toHaveLength(4);
    const [log] = await db.select().from(auditLog).where(eq(auditLog.action, "participants.imported"));
    expect(log.payload).toMatchObject({ imported: 2, skipped: 1, exclusions: 4, mode: "append" });
  });

  it("is all-or-nothing when any submitted row is invalid", async () => {
    const u = await makeUser();
    const g = await G.createGroup(u.id, { name: "G" });
    await expect(
      importParticipants(u.id, g.id, { mode: "append", mutual: false, skipped: 0, rows: [row("Ok"), row("Bad", { phone: "1" })] }),
    ).rejects.toBeInstanceOf(UserError);
    expect(await P.listParticipants(g.id)).toHaveLength(0);
  });

  it("replace mode removes non-admin participants first", async () => {
    const u = await makeUser("Me");
    const g = await G.createGroup(u.id, { name: "G", adminParticipates: true });
    await P.addParticipant(u.id, g.id, { name: "Old" });
    await importParticipants(u.id, g.id, { mode: "replace", mutual: true, skipped: 0, rows: [row("Old"), row("New")] });
    expect((await P.listParticipants(g.id)).map((p) => p.name).sort()).toEqual(["Me", "New", "Old"]);
  });

  it("rejects the whole import past 500 participants", async () => {
    const u = await makeUser();
    const g = await G.createGroup(u.id, { name: "G" });
    await importParticipants(u.id, g.id, {
      mode: "append",
      mutual: false,
      skipped: 0,
      rows: Array.from({ length: 499 }, (_, i) => row(`P${i}`)),
    });
    await expect(
      importParticipants(u.id, g.id, { mode: "append", mutual: false, skipped: 0, rows: [row("X"), row("Y")] }),
    ).rejects.toBeInstanceOf(UserError);
    expect(await P.listParticipants(g.id)).toHaveLength(499);
  });

  it("imports 500 rows quickly", async () => {
    const u = await makeUser();
    const g = await G.createGroup(u.id, { name: "G" });
    const t = performance.now();
    await importParticipants(u.id, g.id, {
      mode: "append",
      mutual: true,
      skipped: 0,
      rows: Array.from({ length: 500 }, (_, i) =>
        row(`Person ${i}`, { email: `p${i}@example.com`, phone: `+1415555${String(1000 + i).padStart(4, "0")}`, exclude: i ? `Person ${i - 1}` : "" }),
      ),
    });
    expect(performance.now() - t).toBeLessThan(5000);
    expect(await P.listParticipants(g.id)).toHaveLength(500);
  });

  it("is blocked while a draw is locked", async () => {
    const u = await makeUser();
    const g = await G.createGroup(u.id, { name: "G" });
    await insertDraw(g.id, "locked");
    await expect(
      importParticipants(u.id, g.id, { mode: "append", mutual: false, skipped: 0, rows: [row("A")] }),
    ).rejects.toBeInstanceOf(UserError);
  });
});
