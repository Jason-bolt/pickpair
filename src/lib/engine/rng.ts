import { chacha20 } from "@noble/ciphers/chacha.js";

const BLOCKS = 16; // 64-byte ChaCha blocks generated per refill

/** Deterministic PRNG: ChaCha20 keystream keyed by the 32-byte seed, zero nonce (§10.3). */
export class Rng {
  private buf = new Uint32Array(0);
  private pos = 0;
  private counter = 0;
  private readonly nonce = new Uint8Array(12);

  constructor(private readonly seed: Uint8Array) {
    if (seed.length !== 32) throw new Error("seed must be 32 bytes");
  }

  private refill() {
    const bytes = chacha20(this.seed, this.nonce, new Uint8Array(64 * BLOCKS), undefined, this.counter);
    this.counter += BLOCKS;
    this.buf = new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
    this.pos = 0;
  }

  u32(): number {
    if (this.pos >= this.buf.length) this.refill();
    return this.buf[this.pos++];
  }

  /** Uniform integer in [0, n), rejection sampling to avoid modulo bias. */
  int(n: number): number {
    if (n <= 0 || n > 2 ** 32) throw new Error("bad range");
    const limit = 2 ** 32 - (2 ** 32 % n);
    for (;;) {
      const x = this.u32();
      if (x < limit) return x % n;
    }
  }

  /** In-place Fisher–Yates. */
  shuffle<T>(a: T[]): T[] {
    for (let i = a.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
}
