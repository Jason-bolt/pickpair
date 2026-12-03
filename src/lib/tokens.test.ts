import { describe, expect, it } from "vitest";
import { generateToken } from "./tokens";

describe("generateToken", () => {
  it("is 43 base64url chars and unique", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      const t = generateToken();
      expect(t).toMatch(/^[A-Za-z0-9_-]{43}$/);
      seen.add(t);
    }
    expect(seen.size).toBe(1000);
  });
});
