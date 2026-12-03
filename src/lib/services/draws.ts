import "server-only";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { db, type Tx } from "@/db";
import { assignments, draws, exclusions, groups, participants, revealLinks } from "@/db/schema";
import { audit } from "@/lib/audit";
import { canonicalInput, ENGINE_VERSION, runDraw, type DrawInput, type DrawResult } from "@/lib/engine";
import { generateToken, sha256Hex } from "@/lib/tokens";
import { maxGifts } from "@/lib/validation";
import { assertUuid, NotFoundError, UserError } from "./errors";
import { currentDraw } from "./draw-state";
import { lockOwnedGroup } from "./groups";

const TIME_BUDGET_MS = 5000;
type Edge = { giver: string; receiver: string };
type Group = typeof groups.$inferSelect;
type Draw = typeof draws.$inferSelect;

export type DrawFailure = Exclude<DrawResult, { ok: true }>;

/** Rules and history the engine needs. Previous pairings: last 3 locked/archived draws, newest first (§14). */
async function loadInput(tx: Tx, group: Group, seed: Uint8Array): Promise<DrawInput> {
  const [people, excl, prev] = await Promise.all([
    tx.select({ id: participants.id, household: participants.household }).from(participants).where(eq(participants.groupId, group.id)),
    tx.select({ giver: exclusions.giverId, receiver: exclusions.receiverId }).from(exclusions).where(eq(exclusions.groupId, group.id)),
    tx
      .select({ id: draws.id })
      .from(draws)
      .where(and(eq(draws.groupId, group.id), inArray(draws.status, ["locked", "archived"])))
      .orderBy(desc(draws.lockedAt))
      .limit(3),
  ]);
  const previousDraws = await Promise.all(prev.map((d) => edgesOf(tx, d.id)));
  return {
    participants: people,
    exclusions: excl,
    previousDraws,
    giftsPerPerson: group.giftsPerPerson,
    avoidRepeats: group.avoidRepeats,
    noSwaps: group.noSwaps,
    singleChain: group.singleChain && group.giftsPerPerson === 1,
    seed,
    timeBudgetMs: TIME_BUDGET_MS,
  };
}

const edgesOf = (tx: Tx, drawId: string): Promise<Edge[]> =>
  tx.select({ giver: assignments.giverId, receiver: assignments.receiverId }).from(assignments).where(eq(assignments.drawId, drawId));

/** Independent server-side re-check of a draw against every rule (§8.6 AC). Returns a reason or null. */
export function violation(input: DrawInput, relaxed: number, edges: Edge[]): string | null {
  const N = input.giftsPerPerson;
  const hh = new Map(input.participants.map((p) => [p.id, p.household]));
  const enforced = input.avoidRepeats ? input.previousDraws.length - relaxed : 0;
  const banned = new Set([...input.exclusions, ...input.previousDraws.slice(0, enforced).flat()].map((e) => `${e.giver}>${e.receiver}`));
  const set = new Set<string>();
  const out = new Map<string, number>();
  const inn = new Map<string, number>();
  for (const { giver: g, receiver: r } of edges) {
    if (!hh.has(g) || !hh.has(r)) return "unknown participant";
    if (g === r) return "self-assignment";
    if (hh.get(g) !== null && hh.get(g) === hh.get(r)) return "same household";
    if (banned.has(`${g}>${r}`)) return "excluded pair";
    if (set.has(`${g}>${r}`)) return "duplicate pair";
    set.add(`${g}>${r}`);
    out.set(g, (out.get(g) ?? 0) + 1);
    inn.set(r, (inn.get(r) ?? 0) + 1);
  }
  for (const id of hh.keys()) if (out.get(id) !== N || inn.get(id) !== N) return "uneven gift count";
  if (input.noSwaps && edges.some((e) => set.has(`${e.receiver}>${e.giver}`))) return "direct swap";
  if (input.singleChain) {
    const next = new Map(edges.map((e) => [e.giver, e.receiver]));
    const start = edges[0]?.giver;
    let cur: string | undefined = start;
    let len = 0;
    do {
      cur = cur === undefined ? undefined : next.get(cur);
      len++;
    } while (cur !== undefined && cur !== start && len <= edges.length);
    if (cur !== start || len !== hh.size) return "not a single chain";
  }
  return null;
}

async function engine(tx: Tx, group: Group) {
  const eligible = (await tx.select({ id: participants.id }).from(participants).where(eq(participants.groupId, group.id))).length;
  if (eligible < 2) throw new UserError("Add at least 2 participants before drawing.");
  if (group.giftsPerPerson > maxGifts(eligible)) {
    throw new UserError(`Gifts per person is ${group.giftsPerPerson}, but ${eligible} participants allow at most ${maxGifts(eligible)}. Change it on the Rules tab.`);
  }
  const seed = crypto.getRandomValues(new Uint8Array(32));
  const input = await loadInput(tx, group, seed);
  const result = runDraw(input);
  if (result.ok) {
    const bad = violation(input, result.relaxedPreviousDraws, result.assignments);
    if (bad) throw new Error(`engine produced an invalid draw: ${bad}`); // never expected; refuse to save
  }
  return { input, result, seed, inputsHash: await sha256Hex(canonicalInput(input)) };
}

export async function getDraw(tx: Tx | typeof db, groupId: string, drawId: string) {
  assertUuid(drawId);
  const [d] = await tx.select().from(draws).where(and(eq(draws.id, drawId), eq(draws.groupId, groupId)));
  if (!d) throw new NotFoundError();
  return d;
}

function requireStatus(d: Draw, status: Draw["status"]) {
  if (d.status !== status) throw new UserError(status === "draft" ? "This draw is no longer a draft." : "This draw isn't locked.");
}

export type CreateResult = { ok: true; drawId: string } | { ok: false; failure: DrawFailure };

/** §8.6 step 2. On failure nothing is saved. */
export async function createDraw(userId: string, groupId: string): Promise<CreateResult> {
  return db.transaction(async (tx) => {
    const group = await lockOwnedGroup(tx, userId, groupId);
    if (await currentDraw(tx, groupId)) throw new UserError("This group already has a current draw.");
    const { input, result, seed, inputsHash } = await engine(tx, group);
    if (!result.ok) return { ok: false, failure: result };
    const [d] = await tx
      .insert(draws)
      .values({
        groupId,
        status: "draft",
        giftsPerPerson: input.giftsPerPerson,
        options: { avoidRepeats: input.avoidRepeats, noSwaps: input.noSwaps, singleChain: input.singleChain },
        seed,
        engineVersion: ENGINE_VERSION,
        inputsHash,
        method: result.method,
        relaxedPreviousDraws: result.relaxedPreviousDraws,
      })
      .returning();
    await tx.insert(assignments).values(result.assignments.map((a) => ({ drawId: d.id, giverId: a.giver, receiverId: a.receiver })));
    await audit(tx, groupId, userId, "draw.created", { drawId: d.id, method: result.method, relaxed: result.relaxedPreviousDraws });
    return { ok: true, drawId: d.id };
  });
}

const hashEdges = (edges: Edge[]) => sha256Hex(edges.map((e) => `${e.giver}>${e.receiver}`).sort().join(","));

/** Same draw row, new assignments, redraw_count + 1 (§7.1). */
export async function redraw(userId: string, groupId: string, drawId: string): Promise<CreateResult> {
  return db.transaction(async (tx) => {
    const group = await lockOwnedGroup(tx, userId, groupId);
    const d = await getDraw(tx, groupId, drawId);
    requireStatus(d, "draft");
    const { input, result, seed, inputsHash } = await engine(tx, group);
    if (!result.ok) return { ok: false, failure: result };
    const previousHash = await hashEdges(await edgesOf(tx, d.id));
    await tx.delete(assignments).where(eq(assignments.drawId, d.id));
    await tx.insert(assignments).values(result.assignments.map((a) => ({ drawId: d.id, giverId: a.giver, receiverId: a.receiver })));
    const [u] = await tx
      .update(draws)
      .set({
        seed,
        inputsHash,
        method: result.method,
        relaxedPreviousDraws: result.relaxedPreviousDraws,
        giftsPerPerson: input.giftsPerPerson,
        options: { avoidRepeats: input.avoidRepeats, noSwaps: input.noSwaps, singleChain: input.singleChain },
        redrawCount: d.redrawCount + 1,
      })
      .where(eq(draws.id, d.id))
      .returning();
    await audit(tx, groupId, userId, "draw.redrawn", { drawId: d.id, redrawCount: u.redrawCount, previousHash });
    return { ok: true, drawId: d.id };
  });
}

/** g1→r1, g2→r2 becomes g1→r2, g2→r1, only if every rule still holds (§8.6). */
export async function swapAssignments(userId: string, groupId: string, drawId: string, a1: string, a2: string) {
  assertUuid(a1, a2);
  return db.transaction(async (tx) => {
    const group = await lockOwnedGroup(tx, userId, groupId);
    const d = await getDraw(tx, groupId, drawId);
    requireStatus(d, "draft");
    const rows = await tx.select().from(assignments).where(eq(assignments.drawId, d.id));
    const x = rows.find((r) => r.id === a1);
    const y = rows.find((r) => r.id === a2);
    if (!x || !y) throw new NotFoundError();
    if (x.id === y.id) throw new UserError("Pick two different pairings.");
    if (x.giverId === y.giverId || x.receiverId === y.receiverId) throw new UserError("That swap wouldn't change anything.");
    const next = rows.map((r) =>
      r.id === x.id ? { giver: r.giverId, receiver: y.receiverId } : r.id === y.id ? { giver: r.giverId, receiver: x.receiverId } : { giver: r.giverId, receiver: r.receiverId },
    );
    // Rules as they were when this draft was drawn (options are frozen on the draw).
    const input = await loadInput(tx, { ...group, giftsPerPerson: d.giftsPerPerson, ...d.options }, d.seed);
    const bad = violation(input, d.relaxedPreviousDraws, next);
    if (bad) throw new UserError(`That swap breaks a rule (${bad}).`);
    await tx.update(assignments).set({ receiverId: y.receiverId }).where(eq(assignments.id, x.id));
    await tx.update(assignments).set({ receiverId: x.receiverId }).where(eq(assignments.id, y.id));
    const names = new Map(
      (await tx.select({ id: participants.id, name: participants.name }).from(participants).where(inArray(participants.id, [x.giverId, y.giverId]))).map((p) => [p.id, p.name]),
    );
    await audit(tx, groupId, userId, "draw.swapped", {
      drawId: d.id,
      giver1: names.get(x.giverId),
      giver2: names.get(y.giverId),
      giver1Id: x.giverId,
      giver2Id: y.giverId,
    });
  });
}

export async function discardDraft(userId: string, groupId: string, drawId: string) {
  await db.transaction(async (tx) => {
    await lockOwnedGroup(tx, userId, groupId);
    const d = await getDraw(tx, groupId, drawId);
    requireStatus(d, "draft");
    await tx.delete(draws).where(eq(draws.id, d.id));
    await audit(tx, groupId, userId, "draw.discarded", { drawId: d.id });
  });
}

/** Freeze assignments and create one reveal link per participant (§7.1, §11). */
export async function lockDraw(userId: string, groupId: string, drawId: string) {
  await db.transaction(async (tx) => {
    await lockOwnedGroup(tx, userId, groupId);
    const d = await getDraw(tx, groupId, drawId);
    requireStatus(d, "draft");
    await tx.update(draws).set({ status: "locked", lockedAt: new Date() }).where(eq(draws.id, d.id));
    const people = await tx.select({ id: participants.id }).from(participants).where(eq(participants.groupId, groupId));
    await tx.insert(revealLinks).values(people.map((p) => ({ drawId: d.id, participantId: p.id, token: generateToken() })));
    await audit(tx, groupId, userId, "draw.locked", { drawId: d.id, links: people.length });
  });
}

async function endDraw(userId: string, groupId: string, drawId: string, status: "cancelled" | "archived") {
  await db.transaction(async (tx) => {
    await lockOwnedGroup(tx, userId, groupId);
    const d = await getDraw(tx, groupId, drawId);
    requireStatus(d, "locked");
    const now = new Date();
    await tx.update(draws).set({ status, endedAt: now }).where(eq(draws.id, d.id));
    await tx.update(revealLinks).set({ revokedAt: now }).where(and(eq(revealLinks.drawId, d.id), isNull(revealLinks.revokedAt)));
    await audit(tx, groupId, userId, status === "cancelled" ? "draw.cancelled" : "draw.archived", { drawId: d.id });
  });
}

/** Revokes every link. A cancelled draw is not used for repeat avoidance (§7.1). */
export async function cancelDraw(userId: string, groupId: string, drawId: string, confirmName: unknown) {
  const g = await db.transaction((tx) => lockOwnedGroup(tx, userId, groupId));
  if (typeof confirmName !== "string" || confirmName.trim() !== g.name) {
    throw new UserError("Type the group name exactly to confirm.", { confirm: "Doesn't match the group name" });
  }
  await endDraw(userId, groupId, drawId, "cancelled");
}

/** Archives the locked draw (kept for repeat avoidance) and unfreezes the roster. */
export const startNewDraw = (userId: string, groupId: string, drawId: string) => endDraw(userId, groupId, drawId, "archived");

/** Revoke one participant's active link and issue a new token (§8.9). */
export async function reissueLink(userId: string, groupId: string, drawId: string, participantId: string) {
  assertUuid(participantId);
  return db.transaction(async (tx) => {
    await lockOwnedGroup(tx, userId, groupId);
    const d = await getDraw(tx, groupId, drawId);
    requireStatus(d, "locked");
    const [p] = await tx.select().from(participants).where(and(eq(participants.id, participantId), eq(participants.groupId, groupId)));
    if (!p) throw new NotFoundError();
    await tx
      .update(revealLinks)
      .set({ revokedAt: new Date() })
      .where(and(eq(revealLinks.drawId, d.id), eq(revealLinks.participantId, p.id), isNull(revealLinks.revokedAt)));
    const [link] = await tx.insert(revealLinks).values({ drawId: d.id, participantId: p.id, token: generateToken() }).returning();
    await audit(tx, groupId, userId, "link.reissued", { drawId: d.id, participantId: p.id, name: p.name });
    return { token: link.token };
  });
}

/** Everything the Draw tab and exports need for one draw. */
export async function drawView(groupId: string, d: Draw) {
  const [people, edges, links] = await Promise.all([
    db.select().from(participants).where(eq(participants.groupId, groupId)).orderBy(participants.name),
    db.select().from(assignments).where(eq(assignments.drawId, d.id)),
    db.select().from(revealLinks).where(and(eq(revealLinks.drawId, d.id), isNull(revealLinks.revokedAt))),
  ]);
  const byId = new Map(people.map((p) => [p.id, p]));
  const linkOf = new Map(links.map((l) => [l.participantId, l]));
  const rows = people
    .filter((p) => edges.some((e) => e.giverId === p.id))
    .map((p) => ({
      giver: p,
      assignments: edges
        .filter((e) => e.giverId === p.id)
        .map((e) => ({ id: e.id, receiver: byId.get(e.receiverId)! }))
        .sort((a, b) => a.receiver.name.localeCompare(b.receiver.name)),
      link: linkOf.get(p.id) ?? null,
    }));
  return { draw: d, rows };
}
