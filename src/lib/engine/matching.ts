import type { Graph } from "./graph";

export type Matching = { matchG: Int32Array; matchR: Int32Array; size: number };

/** Hopcroft–Karp maximum bipartite matching, givers → receivers over g.adj. */
export function hopcroftKarp(g: Graph): Matching {
  const { n, adj } = g;
  const matchG = new Int32Array(n).fill(-1);
  const matchR = new Int32Array(n).fill(-1);
  const dist = new Int32Array(n);
  const INF = 1 << 30;
  let size = 0;

  const bfs = () => {
    const q: number[] = [];
    for (let u = 0; u < n; u++) {
      if (matchG[u] === -1) {
        dist[u] = 0;
        q.push(u);
      } else dist[u] = INF;
    }
    let found = false;
    for (let i = 0; i < q.length; i++) {
      const u = q[i];
      for (const v of adj[u]) {
        const w = matchR[v];
        if (w === -1) found = true;
        else if (dist[w] === INF) {
          dist[w] = dist[u] + 1;
          q.push(w);
        }
      }
    }
    return found;
  };

  const dfs = (u: number): boolean => {
    for (const v of adj[u]) {
      const w = matchR[v];
      if (w === -1 || (dist[w] === dist[u] + 1 && dfs(w))) {
        matchG[u] = v;
        matchR[v] = u;
        return true;
      }
    }
    dist[u] = INF;
    return false;
  };

  while (bfs()) for (let u = 0; u < n; u++) if (matchG[u] === -1 && dfs(u)) size++;
  return { matchG, matchR, size };
}

/**
 * Find an alternating path from unmatched giver `start` to a free receiver, avoiding
 * blocked givers/receivers, and flip it. Mutates the matching only on success.
 */
export function augment(g: Graph, m: Matching, start: number, blockedG: Uint8Array, blockedR: Uint8Array): boolean {
  const seen = new Uint8Array(g.n);
  const parentG = new Int32Array(g.n).fill(-1); // receiver -> giver that reached it
  const stack = [start];
  // Iterative DFS over givers; receivers are visited once.
  while (stack.length) {
    const u = stack.pop()!;
    for (const v of g.adj[u]) {
      if (seen[v] || blockedR[v]) continue;
      seen[v] = 1;
      parentG[v] = u;
      const w = m.matchR[v];
      if (w === -1) {
        // Flip the path back to start.
        let rv = v;
        while (rv !== -1) {
          const gu = parentG[rv];
          const prev = m.matchG[gu];
          m.matchG[gu] = rv;
          m.matchR[rv] = gu;
          rv = gu === start ? -1 : prev;
        }
        return true;
      }
      if (!blockedG[w]) stack.push(w);
    }
  }
  return false;
}

/** Hall violator for an imperfect maximum matching (§10.6 step 2, N = 1). */
export function hallSets(g: Graph, m: Matching): { givers: number[]; receivers: number[] } {
  const inS = new Uint8Array(g.n);
  const inR = new Uint8Array(g.n);
  const q: number[] = [];
  for (let u = 0; u < g.n; u++) {
    if (m.matchG[u] === -1) {
      inS[u] = 1;
      q.push(u);
    }
  }
  for (let i = 0; i < q.length; i++) {
    for (const v of g.adj[q[i]]) {
      if (inR[v]) continue;
      inR[v] = 1;
      const w = m.matchR[v];
      if (w !== -1 && !inS[w]) {
        inS[w] = 1;
        q.push(w);
      }
    }
  }
  const idx = (a: Uint8Array) => [...a.keys()].filter((i) => a[i]);
  return { givers: idx(inS), receivers: idx(inR) };
}
