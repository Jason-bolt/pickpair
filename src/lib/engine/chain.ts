import type { Graph } from "./graph";
import type { Rng } from "./rng";

/** Sattolo's algorithm: a uniform random single cycle. perm[i] = receiver of giver i. */
export function sattolo(n: number, rng: Rng): number[] {
  const p = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = rng.int(i);
    [p[i], p[j]] = [p[j], p[i]];
  }
  return p;
}

/** Randomized DFS backtracking for a Hamiltonian cycle; null when not found before `deadline`. */
export function hamiltonianCycle(g: Graph, rng: Rng, now: () => number, deadline: number): number[] | null {
  const n = g.n;
  const path = [0];
  const used = new Uint8Array(n);
  used[0] = 1;
  const choices: number[][] = [rng.shuffle([...g.adj[0]])];
  let steps = 0;
  while (path.length) {
    if (++steps % 1024 === 0 && now() > deadline) return null;
    const u = path[path.length - 1];
    if (path.length === n) {
      if (g.allowed[u * n + 0]) {
        const perm = new Array<number>(n);
        for (let i = 0; i < n; i++) perm[path[i]] = path[(i + 1) % n];
        return perm;
      }
    }
    const opts = choices[choices.length - 1];
    let next = -1;
    while (opts.length) {
      const v = opts.pop()!;
      if (!used[v]) {
        next = v;
        break;
      }
    }
    if (next === -1 || path.length === n) {
      used[path.pop()!] = 0;
      choices.pop();
      continue;
    }
    used[next] = 1;
    path.push(next);
    choices.push(rng.shuffle([...g.adj[next]]));
  }
  return null;
}

/**
 * Merge the cycles of a valid permutation into one loop: for givers a, c on different cycles,
 * if a→perm[c] and c→perm[a] are both allowed, swapping their receivers joins the two cycles.
 * Returns null when no merge applies (caller falls back to DFS).
 */
export function mergeCycles(perm: number[], g: Graph, rng: Rng, check: () => void): number[] | null {
  const n = g.n;
  const p = [...perm];
  const cyc = new Int32Array(n);
  for (;;) {
    check();
    cyc.fill(-1);
    let count = 0;
    for (let s = 0; s < n; s++) {
      if (cyc[s] !== -1) continue;
      for (let x = s; cyc[x] === -1; x = p[x]) cyc[x] = count;
      count++;
    }
    if (count === 1) return p;
    const order = rng.shuffle(Array.from({ length: n }, (_, i) => i));
    let merged = false;
    outer: for (const a of order) {
      for (const c of order) {
        if (cyc[a] !== cyc[c] && g.allowed[a * n + p[c]] && g.allowed[c * n + p[a]]) {
          [p[a], p[c]] = [p[c], p[a]];
          merged = true;
          break outer;
        }
      }
    }
    if (!merged) return null;
  }
}
