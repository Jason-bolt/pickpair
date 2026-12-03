import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { runDraw, type DrawInput } from "./index";
import { Rng } from "./rng";

type Edge = { giver: string; receiver: string };
const id = (i: number) => `p${String(i).padStart(3, "0")}`;
const seedOf = (k: number) => {
  const s = new Uint8Array(32);
  new DataView(s.buffer).setUint32(0, k);
  return s;
};
const base = (n: number, over: Partial<DrawInput> = {}): DrawInput => ({
  participants: Array.from({ length: n }, (_, i) => ({ id: id(i), household: null })),
  exclusions: [],
  previousDraws: [],
  giftsPerPerson: 1,
  avoidRepeats: true,
  noSwaps: false,
  singleChain: false,
  seed: seedOf(1),
  timeBudgetMs: 5000,
  ...over,
});

/** Is (g, r) allowed under the rules the engine says it enforced? */
function allowedUnder(input: DrawInput, enforcedPrev: number) {
  const hh = new Map(input.participants.map((p) => [p.id, p.household]));
  const banned = new Set(
    [...input.exclusions, ...input.previousDraws.slice(0, enforcedPrev).flat()].map((e) => `${e.giver}>${e.receiver}`),
  );
  return (g: string, r: string) => g !== r && !(hh.get(g) !== null && hh.get(g) === hh.get(r)) && !banned.has(`${g}>${r}`);
}

function assertValid(input: DrawInput, res: Extract<ReturnType<typeof runDraw>, { ok: true }>) {
  const N = input.giftsPerPerson;
  const enforced = (input.avoidRepeats ? input.previousDraws.length : 0) - res.relaxedPreviousDraws;
  expect(enforced).toBeGreaterThanOrEqual(0);
  const ok = allowedUnder(input, enforced);
  const out = new Map<string, number>();
  const inn = new Map<string, number>();
  const seen = new Set<string>();
  for (const { giver, receiver } of res.assignments) {
    expect(giver).not.toBe(receiver);
    expect(ok(giver, receiver)).toBe(true);
    const k = `${giver}>${receiver}`;
    expect(seen.has(k)).toBe(false);
    seen.add(k);
    out.set(giver, (out.get(giver) ?? 0) + 1);
    inn.set(receiver, (inn.get(receiver) ?? 0) + 1);
  }
  for (const p of input.participants) {
    expect(out.get(p.id)).toBe(N);
    expect(inn.get(p.id)).toBe(N);
  }
  if (input.noSwaps) for (const { giver, receiver } of res.assignments) expect(seen.has(`${receiver}>${giver}`)).toBe(false);
  if (input.singleChain) {
    const next = new Map(res.assignments.map((a) => [a.giver, a.receiver]));
    let cur = input.participants[0].id;
    const visited = new Set<string>();
    while (!visited.has(cur)) {
      visited.add(cur);
      cur = next.get(cur)!;
    }
    expect(visited.size).toBe(input.participants.length);
  }
}

/** Brute force: does any N-regular assignment exist under households + exclusions? (n ≤ 8) */
function bruteFeasible(input: DrawInput): boolean {
  const ids = input.participants.map((p) => p.id);
  const ok = allowedUnder(input, 0);
  const N = input.giftsPerPerson;
  const n = ids.length;
  const inDeg = new Array(n).fill(0);
  const go = (g: number): boolean => {
    if (g === n) return inDeg.every((d) => d === N);
    const cands = ids.map((_, r) => r).filter((r) => ok(ids[g], ids[r]) && inDeg[r] < N);
    const pick = (start: number, left: number): boolean => {
      if (left === 0) return go(g + 1);
      for (let i = start; i < cands.length; i++) {
        inDeg[cands[i]]++;
        if (pick(i + 1, left - 1)) return true;
        inDeg[cands[i]]--;
      }
      return false;
    };
    return pick(0, N);
  };
  return go(0);
}

const arbInput = (maxN: number) =>
  fc
    .record({
      n: fc.integer({ min: 2, max: maxN }),
      N: fc.integer({ min: 1, max: 4 }),
      hh: fc.array(fc.option(fc.constantFrom("a", "b", "c", "d"), { nil: null }), { minLength: maxN, maxLength: maxN }),
      ex: fc.array(fc.tuple(fc.nat(maxN - 1), fc.nat(maxN - 1)), { maxLength: maxN * 2 }),
      prev: fc.array(fc.array(fc.tuple(fc.nat(maxN - 1), fc.nat(maxN - 1)), { maxLength: maxN }), { maxLength: 3 }),
      avoidRepeats: fc.boolean(),
      noSwaps: fc.boolean(),
      singleChain: fc.boolean(),
      seed: fc.uint8Array({ minLength: 32, maxLength: 32 }),
    })
    .map(({ n, N, hh, ex, prev, avoidRepeats, noSwaps, singleChain, seed }): DrawInput => {
      const edges = (xs: [number, number][]): Edge[] =>
        xs.filter(([g, r]) => g < n && r < n && g !== r).map(([g, r]) => ({ giver: id(g), receiver: id(r) }));
      return {
        participants: Array.from({ length: n }, (_, i) => ({ id: id(i), household: hh[i] })),
        exclusions: edges(ex),
        previousDraws: prev.map(edges),
        giftsPerPerson: N,
        avoidRepeats,
        noSwaps,
        singleChain: singleChain && N === 1,
        seed,
        timeBudgetMs: 5000,
      };
    });

describe("runDraw properties (§10.7)", () => {
  it("every successful result satisfies all enforced rules", () => {
    let slowest = 0;
    fc.assert(
      fc.property(arbInput(60), (input) => {
        const t = performance.now();
        const res = runDraw(input);
        slowest = Math.max(slowest, performance.now() - t);
        if (res.ok) assertValid(input, res);
        else expect(["TOO_FEW", "INFEASIBLE", "SWAP_RULE_UNSATISFIED", "CHAIN_NOT_FOUND"]).toContain(res.code);
      }),
      { numRuns: 300 },
    );
    console.info(`slowest property case: ${slowest.toFixed(0)} ms`);
  }, 120_000);

  it("INFEASIBLE is confirmed by brute force (n ≤ 8)", () => {
    let infeasible = 0;
    fc.assert(
      fc.property(arbInput(8), (input) => {
        const res = runDraw(input);
        if (!res.ok && res.code === "INFEASIBLE") {
          infeasible++;
          expect(bruteFeasible(input)).toBe(false);
        }
        if (res.ok) expect(bruteFeasible({ ...input, previousDraws: [] })).toBe(true);
      }),
      { numRuns: 1000 },
    );
    expect(infeasible).toBeGreaterThan(0); // the generator does produce impossible groups
  }, 120_000);
});

describe("runDraw examples", () => {
  it("couple-only group of 2 in one household is TOO_FEW or INFEASIBLE; N too big is TOO_FEW", () => {
    const res = runDraw(base(2, { participants: [{ id: "a", household: "x" }, { id: "b", household: "x" }] }));
    expect(res.ok).toBe(false);
    expect(runDraw(base(2, { giftsPerPerson: 2 }))).toMatchObject({ ok: false, code: "TOO_FEW" });
    expect(runDraw(base(1))).toMatchObject({ ok: false, code: "TOO_FEW" });
  });

  it("classic 3 couples, N = 1, is feasible", () => {
    const input = base(6, {
      participants: ["a", "a", "b", "b", "c", "c"].map((h, i) => ({ id: id(i), household: h })),
    });
    for (let s = 0; s < 50; s++) {
      const res = runDraw({ ...input, seed: seedOf(s) });
      expect(res.ok).toBe(true);
      if (res.ok) assertValid(input, res);
    }
  });

  it("a household holding more than half the group is infeasible and names it", () => {
    const input = base(5, {
      participants: ["big", "big", "big", null, null].map((h, i) => ({ id: id(i), household: h })),
    });
    const res = runDraw(input);
    expect(res).toMatchObject({ ok: false, code: "INFEASIBLE" });
    if (!res.ok) {
      expect(new Set(res.blockingGivers)).toEqual(new Set([id(0), id(1), id(2)]));
      expect(new Set(res.reachableReceivers)).toEqual(new Set([id(3), id(4)]));
    }
  });

  it("reports a single giver with too few options via the degree check", () => {
    const res = runDraw(base(4, {
      giftsPerPerson: 2,
      exclusions: [{ giver: id(0), receiver: id(1) }, { giver: id(0), receiver: id(2) }],
    }));
    expect(res).toMatchObject({ ok: false, code: "INFEASIBLE", degree: { side: "giver", id: id(0), count: 1 } });
  });

  it("relaxes repeat avoidance oldest-first", () => {
    // 3 people, N=1: only two derangements exist (the two 3-cycles).
    const cycA = [{ giver: id(0), receiver: id(1) }, { giver: id(1), receiver: id(2) }, { giver: id(2), receiver: id(0) }];
    const cycB = [{ giver: id(0), receiver: id(2) }, { giver: id(2), receiver: id(1) }, { giver: id(1), receiver: id(0) }];
    const one = runDraw(base(3, { previousDraws: [cycA] }));
    expect(one).toMatchObject({ ok: true, relaxedPreviousDraws: 0 });
    if (one.ok) expect(one.assignments).toEqual(expect.arrayContaining(cycB));
    const two = runDraw(base(3, { previousDraws: [cycA, cycB] })); // newest A, oldest B → B allowed again
    expect(two).toMatchObject({ ok: true, relaxedPreviousDraws: 1 });
    if (two.ok) expect(two.assignments).toEqual(expect.arrayContaining(cycB));
    expect(runDraw(base(3, { previousDraws: [cycA, cycB], avoidRepeats: false }))).toMatchObject({ ok: true, relaxedPreviousDraws: 0 });
  });

  it("is deterministic for the same input and seed, and order-independent", () => {
    const input = base(30, { giftsPerPerson: 3, exclusions: [{ giver: id(1), receiver: id(2) }] });
    const a = runDraw(input);
    const b = runDraw({ ...input, participants: [...input.participants].reverse() });
    expect(a).toEqual(b);
    expect(runDraw(input)).toEqual(a);
    expect(runDraw({ ...input, seed: seedOf(2) })).not.toEqual(a);
  });

  it("single chain forms one loop; noSwaps with 2 people fails cleanly", () => {
    const input = base(12, { singleChain: true });
    const res = runDraw(input);
    expect(res.ok).toBe(true);
    if (res.ok) assertValid(input, res);
    expect(runDraw(base(2, { noSwaps: true }))).toMatchObject({ ok: false, code: "SWAP_RULE_UNSATISFIED" });
  });

  it("500 participants, N = 3, 10% random exclusions finishes in < 5 s", () => {
    const rng = new Rng(seedOf(99));
    const exclusions: Edge[] = [];
    for (let g = 0; g < 500; g++) for (let r = 0; r < 500; r++) if (g !== r && rng.int(10) === 0) exclusions.push({ giver: id(g), receiver: id(r) });
    const input = base(500, { giftsPerPerson: 3, exclusions, noSwaps: true });
    const t = performance.now();
    const res = runDraw(input);
    const ms = performance.now() - t;
    expect(res.ok).toBe(true);
    if (res.ok) assertValid(input, res);
    expect(ms).toBeLessThan(5000);
  }, 20_000);
});

describe("uniformity smoke test (§10.7)", () => {
  it("n = 4, no rules: each of the 9 derangements appears 10,000 ± 600 times in 90,000 runs", () => {
    const counts = new Map<string, number>();
    const input = base(4, { avoidRepeats: false });
    for (let s = 0; s < 90_000; s++) {
      const res = runDraw({ ...input, seed: seedOf(s) });
      if (!res.ok) throw new Error("draw failed");
      const key = res.assignments.map((a) => a.receiver).join(",");
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    expect(counts.size).toBe(9);
    for (const c of counts.values()) expect(Math.abs(c - 10_000)).toBeLessThanOrEqual(600);
  }, 60_000);
});
