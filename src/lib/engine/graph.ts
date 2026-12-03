/** Allowed-edge graph over participant indices 0..n-1 (§10.4). */
export type Graph = { n: number; allowed: Uint8Array; adj: number[][] };

export function makeGraph(n: number, allowed: Uint8Array): Graph {
  const adj: number[][] = [];
  for (let g = 0; g < n; g++) {
    const row: number[] = [];
    for (let r = 0; r < n; r++) if (allowed[g * n + r]) row.push(r);
    adj.push(row);
  }
  return { n, allowed, adj };
}

export function buildAllowed(
  households: (string | null)[],
  forbidden: [number, number][],
): Uint8Array {
  const n = households.length;
  const a = new Uint8Array(n * n).fill(1);
  for (let g = 0; g < n; g++) {
    a[g * n + g] = 0;
    const h = households[g];
    if (h !== null) for (let r = 0; r < n; r++) if (households[r] === h) a[g * n + r] = 0;
  }
  for (const [g, r] of forbidden) a[g * n + r] = 0;
  return a;
}

/** Copy of `g` without the given edges. */
export function withoutEdges(g: Graph, edges: Iterable<[number, number]>): Graph {
  const a = g.allowed.slice();
  for (const [x, y] of edges) a[x * g.n + y] = 0;
  return makeGraph(g.n, a);
}
