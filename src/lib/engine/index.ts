import { hamiltonianCycle, mergeCycles, sattolo } from "./chain";
import { buildAllowed, makeGraph, withoutEdges, type Graph } from "./graph";
import { FlowNet } from "./flow";
import { augment, hallSets, hopcroftKarp } from "./matching";
import { Rng } from "./rng";

/** Bump whenever the output for the same input and seed changes (§10.1). */
export const ENGINE_VERSION = "1";

export type Id = string;
type Edge = { giver: Id; receiver: Id };

export interface DrawInput {
  participants: { id: Id; household: string | null }[]; // household already lowercased
  exclusions: Edge[];
  previousDraws: Edge[][]; // newest first, max 3
  giftsPerPerson: number;
  avoidRepeats: boolean;
  noSwaps: boolean;
  singleChain: boolean; // only valid when N === 1
  seed: Uint8Array; // 32 bytes
  timeBudgetMs: number; // 5000
}

export type DrawResult =
  | {
      ok: true;
      assignments: Edge[];
      relaxedPreviousDraws: number; // 0..3, oldest dropped first
      method: "rejection" | "guided" | "flow" | "chain";
    }
  | {
      ok: false;
      code: "TOO_FEW" | "INFEASIBLE" | "SWAP_RULE_UNSATISFIED" | "CHAIN_NOT_FOUND" | "TIMEOUT";
      blockingGivers?: Id[]; // for INFEASIBLE
      reachableReceivers?: Id[]; // for INFEASIBLE
      /** Set when the simple degree check (§10.6 step 1) found the cause. Extension of the §10.2 type. */
      degree?: { side: "giver" | "receiver"; id: Id; count: number };
    };

type Pairs = [number, number][];
type Outcome = { pairs: Pairs; method: "rejection" | "guided" | "flow" | "chain" } | { fail: "SWAP" | "CHAIN" | "TIMEOUT" | "INFEASIBLE" };

class Timeout extends Error {}

/** Canonical form used for `inputs_hash`: sorted input without the seed (§10.3). */
export function canonicalInput(input: DrawInput) {
  const byPair = (a: Edge, b: Edge) => (a.giver + a.receiver < b.giver + b.receiver ? -1 : a.giver + a.receiver > b.giver + b.receiver ? 1 : 0);
  return JSON.stringify({
    engineVersion: ENGINE_VERSION,
    participants: [...input.participants].sort((a, b) => (a.id < b.id ? -1 : 1)).map((p) => [p.id, p.household]),
    exclusions: [...input.exclusions].sort(byPair).map((e) => [e.giver, e.receiver]),
    previousDraws: input.previousDraws.map((d) => [...d].sort(byPair).map((e) => [e.giver, e.receiver])),
    giftsPerPerson: input.giftsPerPerson,
    avoidRepeats: input.avoidRepeats,
    noSwaps: input.noSwaps,
    singleChain: input.singleChain,
  });
}

function hasSwap(pairs: Pairs, n: number): boolean {
  const set = new Uint8Array(n * n);
  for (const [g, r] of pairs) set[g * n + r] = 1;
  return pairs.some(([g, r]) => set[r * n + g] === 1);
}

function feasible(G: Graph, N: number): boolean {
  if (N === 1) return hopcroftKarp(G).size === G.n;
  return new FlowNet(G, N).maxFlow() === G.n * N;
}

export function runDraw(input: DrawInput): DrawResult {
  const now = () => globalThis.performance.now(); // a clock, not Date: only used for the time budget
  const deadline = now() + input.timeBudgetMs;
  const check = () => {
    if (now() > deadline) throw new Timeout();
  };

  const people = [...input.participants].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const n = people.length;
  const N = input.giftsPerPerson;
  if (!Number.isInteger(N) || N < 1 || n < 2 || n < N + 1) return { ok: false, code: "TOO_FEW" };
  const index = new Map(people.map((p, i) => [p.id, i]));
  const toIdx = (edges: Edge[]): Pairs =>
    edges.flatMap((e) => {
      const g = index.get(e.giver);
      const r = index.get(e.receiver);
      return g === undefined || r === undefined ? [] : [[g, r] as [number, number]];
    });
  const households = people.map((p) => p.household);
  const exclusions = toIdx(input.exclusions);
  const previous = input.previousDraws.slice(0, 3).map(toIdx);
  const rng = new Rng(input.seed);

  // Drop previous draws oldest-first until a valid draw exists (§10.5).
  const total = input.avoidRepeats ? previous.length : 0;
  let enforced = total;
  let G: Graph;
  for (;;) {
    G = makeGraph(n, buildAllowed(households, [...exclusions, ...previous.slice(0, enforced).flat()]));
    if (feasible(G, N)) break;
    if (enforced === 0) return explain(G, N, people.map((p) => p.id));
    enforced--;
  }
  const relaxed = total - enforced;

  let out: Outcome;
  try {
    if (N === 1 && input.singleChain) out = chain(G, input.noSwaps);
    else if (N === 1) out = single(G, input.noSwaps);
    else out = multi(G, N, input.noSwaps);
  } catch (e) {
    if (e instanceof Timeout) return { ok: false, code: "TIMEOUT" };
    throw e;
  }
  if ("fail" in out) {
    const code = { SWAP: "SWAP_RULE_UNSATISFIED", CHAIN: "CHAIN_NOT_FOUND", TIMEOUT: "TIMEOUT", INFEASIBLE: "TIMEOUT" } as const;
    return { ok: false, code: code[out.fail] };
  }
  return {
    ok: true,
    assignments: out.pairs.map(([g, r]) => ({ giver: people[g].id, receiver: people[r].id })),
    relaxedPreviousDraws: relaxed,
    method: out.method,
  };

  // ---- N = 1 (§10.5.2) ----
  function rejection(G: Graph, noSwaps: boolean): Pairs | null {
    const perm = Array.from({ length: n }, (_, i) => i);
    for (let t = 0; t < 10_000; t++) {
      if (t % 256 === 0) check();
      // Lazy Fisher–Yates from the front, rejecting on the first disallowed edge. Equivalent to
      // shuffling fully then checking, so accepted permutations are exactly uniform.
      let ok = true;
      for (let i = 0; i < n && ok; i++) {
        const j = i + rng.int(n - i);
        [perm[i], perm[j]] = [perm[j], perm[i]];
        ok = G.allowed[i * n + perm[i]] === 1;
      }
      if (!ok) continue;
      if (noSwaps && perm.some((r, g) => perm[r] === g)) continue;
      return perm.map((r, g) => [g, r] as [number, number]);
    }
    return null;
  }

  function guided(G: Graph): Pairs | null {
    const m = hopcroftKarp(G);
    if (m.size < n) return null;
    const blockedG = new Uint8Array(n);
    const blockedR = new Uint8Array(n);
    for (const g of rng.shuffle(Array.from({ length: n }, (_, i) => i))) {
      check();
      for (const r of rng.shuffle(G.adj[g].filter((r) => !blockedR[r]))) {
        if (m.matchG[g] === r) {
          blockedG[g] = blockedR[r] = 1;
          break;
        }
        // Tentatively g→r: r's partner g2 loses its receiver and g's old receiver r2 is freed.
        const g2 = m.matchR[r];
        const r2 = m.matchG[g];
        m.matchG[g] = r;
        m.matchR[r] = g;
        m.matchG[g2] = -1;
        m.matchR[r2] = -1;
        blockedG[g] = blockedR[r] = 1;
        if (augment(G, m, g2, blockedG, blockedR)) break;
        // Revert.
        blockedG[g] = blockedR[r] = 0;
        m.matchG[g] = r2;
        m.matchR[r2] = g;
        m.matchG[g2] = r;
        m.matchR[r] = g2;
      }
    }
    return Array.from(m.matchG, (r, g) => [g, r] as [number, number]);
  }

  function single(G: Graph, noSwaps: boolean): Outcome {
    const r = rejection(G, noSwaps);
    if (r) return { pairs: r, method: "rejection" };
    for (let t = 0; t < 50; t++) {
      const p = guided(G);
      if (!p) return { fail: "INFEASIBLE" };
      if (!noSwaps || !hasSwap(p, n)) return { pairs: p, method: "guided" };
    }
    return { fail: "SWAP" };
  }

  // ---- N ≥ 2 (§10.5.3) ----
  function multi(G: Graph, N: number, noSwaps: boolean): Outcome {
    attempts: for (let a = 0; a < 50; a++) {
      check();
      let H = G;
      const all: Pairs = [];
      let allRejection = true;
      for (let round = 0; round < N; round++) {
        const res = single(H, false);
        if ("fail" in res) continue attempts;
        if (res.method !== "rejection") allRejection = false;
        all.push(...res.pairs);
        H = withoutEdges(H, res.pairs);
      }
      if (noSwaps && hasSwap(all, n)) continue;
      return { pairs: all, method: allRejection ? "rejection" : "guided" };
    }
    // Fallback: integral max-flow on shuffled adjacency. Valid and N-regular, not uniform (documented).
    check();
    const net = new FlowNet(G, N, G.adj.map((rs) => rng.shuffle([...rs])));
    if (net.maxFlow() !== n * N) return { fail: "INFEASIBLE" };
    const pairs = net.assignments();
    if (noSwaps && hasSwap(pairs, n)) return { fail: "SWAP" };
    return { pairs, method: "flow" };
  }

  // ---- Single chain (§10.5.4) ----
  function chain(G: Graph, noSwaps: boolean): Outcome {
    if (noSwaps && n === 2) return { fail: "SWAP" }; // a 2-person loop is a direct swap
    for (let t = 0; t < 10_000; t++) {
      if (t % 256 === 0) check();
      const p = sattolo(n, rng);
      if (p.every((r, g) => G.allowed[g * n + r] === 1)) return { pairs: p.map((r, g) => [g, r]), method: "chain" };
    }
    // Fallback 1: splice the loops of a valid draw together. Fallback 2: DFS until the budget runs out.
    for (let t = 0; t < 20; t++) {
      const cover = guided(G);
      const merged = cover && mergeCycles(cover.map(([, r]) => r), G, rng, check);
      if (merged) return { pairs: merged.map((r, g) => [g, r]), method: "chain" };
    }
    const p = hamiltonianCycle(G, rng, now, deadline);
    if (!p) return { fail: now() > deadline ? "TIMEOUT" : "CHAIN" };
    return { pairs: p.map((r, g) => [g, r]), method: "chain" };
  }
}

/** §10.6: degree check first, then the Hall / min-cut sets. */
function explain(G: Graph, N: number, ids: Id[]): DrawResult {
  const n = G.n;
  for (let g = 0; g < n; g++) {
    if (G.adj[g].length < N) {
      return { ok: false, code: "INFEASIBLE", blockingGivers: [ids[g]], reachableReceivers: G.adj[g].map((r) => ids[r]), degree: { side: "giver", id: ids[g], count: G.adj[g].length } };
    }
  }
  for (let r = 0; r < n; r++) {
    const givers: number[] = [];
    for (let g = 0; g < n; g++) if (G.allowed[g * n + r]) givers.push(g);
    if (givers.length < N) {
      return { ok: false, code: "INFEASIBLE", blockingGivers: givers.map((g) => ids[g]), reachableReceivers: [ids[r]], degree: { side: "receiver", id: ids[r], count: givers.length } };
    }
  }
  const sets =
    N === 1
      ? hallSets(G, hopcroftKarp(G))
      : (() => {
          const net = new FlowNet(G, N);
          net.maxFlow();
          return net.residualReach();
        })();
  return { ok: false, code: "INFEASIBLE", blockingGivers: sets.givers.map((i) => ids[i]), reachableReceivers: sets.receivers.map((i) => ids[i]) };
}
