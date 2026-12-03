import { describe, expect, it } from "vitest";
import { failureMessage } from "./draw-messages";

describe("failureMessage", () => {
  const name = (id: string) => id.toUpperCase();
  it("names the blocking people and truncates after 10", () => {
    const ids = Array.from({ length: 12 }, (_, i) => `p${i}`);
    const m = failureMessage({ ok: false, code: "INFEASIBLE", blockingGivers: ids, reachableReceivers: ["r1"] }, 1, name);
    expect(m).toContain("P0, P1");
    expect(m).toContain("and 2 more");
    expect(m).toContain("R1 (1 person), which isn't enough for 12 gifts");
  });
  it("uses the degree check wording", () => {
    const m = failureMessage({ ok: false, code: "INFEASIBLE", degree: { side: "giver", id: "a", count: 1 } }, 2, name);
    expect(m).toBe("A can only give to 1 person but needs 2. Remove a household or exclusion involving them, or add more participants.");
  });
});
