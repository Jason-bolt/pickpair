import type { Graph } from "./graph";

/**
 * Dinic max-flow on: source → giver (cap N), giver → receiver (cap 1 per allowed edge),
 * receiver → sink (cap N). Node ids: source 0, givers 1..n, receivers n+1..2n, sink 2n+1.
 */
export class FlowNet {
  readonly size: number;
  readonly S = 0;
  readonly T: number;
  private head: Int32Array;
  private to: number[] = [];
  private cap: number[] = [];
  private next: number[] = [];
  private level: Int32Array;
  private it: Int32Array;

  constructor(
    private g: Graph,
    N: number,
    order?: number[][], // per-giver receiver order (shuffled for the fallback)
  ) {
    const n = g.n;
    this.size = 2 * n + 2;
    this.T = 2 * n + 1;
    this.head = new Int32Array(this.size).fill(-1);
    this.level = new Int32Array(this.size);
    this.it = new Int32Array(this.size);
    for (let u = 0; u < n; u++) this.edge(this.S, 1 + u, N);
    for (let v = 0; v < n; v++) this.edge(1 + n + v, this.T, N);
    // Edges are prepended to adjacency lists, so add in reverse to keep `order` as the traversal order.
    for (let u = 0; u < n; u++) {
      const rs = order ? order[u] : g.adj[u];
      for (let i = rs.length - 1; i >= 0; i--) this.edge(1 + u, 1 + n + rs[i], 1);
    }
  }

  private edge(a: number, b: number, c: number) {
    this.to.push(b, a);
    this.cap.push(c, 0);
    this.next.push(this.head[a], this.head[b]);
    this.head[a] = this.to.length - 2;
    this.head[b] = this.to.length - 1;
  }

  private bfs(): boolean {
    this.level.fill(-1);
    const q = [this.S];
    this.level[this.S] = 0;
    for (let i = 0; i < q.length; i++) {
      const u = q[i];
      for (let e = this.head[u]; e !== -1; e = this.next[e]) {
        const v = this.to[e];
        if (this.cap[e] > 0 && this.level[v] < 0) {
          this.level[v] = this.level[u] + 1;
          q.push(v);
        }
      }
    }
    return this.level[this.T] >= 0;
  }

  private dfs(u: number, f: number): number {
    if (u === this.T) return f;
    for (; this.it[u] !== -1; this.it[u] = this.next[this.it[u]]) {
      const e = this.it[u];
      const v = this.to[e];
      if (this.cap[e] > 0 && this.level[v] === this.level[u] + 1) {
        const d = this.dfs(v, Math.min(f, this.cap[e]));
        if (d > 0) {
          this.cap[e] -= d;
          this.cap[e ^ 1] += d;
          return d;
        }
      }
    }
    return 0;
  }

  maxFlow(): number {
    let flow = 0;
    while (this.bfs()) {
      this.it.set(this.head);
      let f: number;
      while ((f = this.dfs(this.S, Infinity)) > 0) flow += f;
    }
    return flow;
  }

  /** Giver→receiver edges carrying flow. */
  assignments(): [number, number][] {
    const n = this.g.n;
    const out: [number, number][] = [];
    for (let u = 0; u < n; u++) {
      for (let e = this.head[1 + u]; e !== -1; e = this.next[e]) {
        const v = this.to[e];
        if (e % 2 === 0 && v > n && v <= 2 * n && this.cap[e] === 0) out.push([u, v - n - 1]);
      }
    }
    return out;
  }

  /** Givers and receivers reachable from the source in the residual graph (§10.6, N ≥ 2). */
  residualReach(): { givers: number[]; receivers: number[] } {
    const n = this.g.n;
    const seen = new Uint8Array(this.size);
    const q = [this.S];
    seen[this.S] = 1;
    for (let i = 0; i < q.length; i++) {
      for (let e = this.head[q[i]]; e !== -1; e = this.next[e]) {
        const v = this.to[e];
        if (this.cap[e] > 0 && !seen[v]) {
          seen[v] = 1;
          q.push(v);
        }
      }
    }
    const givers: number[] = [];
    const receivers: number[] = [];
    for (let u = 0; u < n; u++) {
      if (seen[1 + u]) givers.push(u);
      if (seen[1 + n + u]) receivers.push(u);
    }
    return { givers, receivers };
  }
}
