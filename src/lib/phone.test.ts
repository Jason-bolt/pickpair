import { describe, expect, it } from "vitest";
import { toE164 } from "./phone";

describe("toE164", () => {
  it("keeps international numbers", () => {
    expect(toE164("+233241234567", "US")).toBe("+233241234567");
    expect(toE164("+44 7911 123456", "GH")).toBe("+447911123456");
  });
  it("uses the default country for local numbers", () => {
    expect(toE164("0201234567", "GH")).toBe("+233201234567");
    expect(toE164("(415) 555-0123", "US")).toBe("+14155550123");
  });
  it("rejects invalid numbers", () => {
    expect(toE164("12345", "US")).toBeNull();
    expect(toE164("not a phone", "GH")).toBeNull();
    expect(toE164("", "GH")).toBeNull();
    // Ofcom's drama range, used in PLAN.md's CSV example: libphonenumber rejects it.
    expect(toE164("+447700900123", "GH")).toBeNull();
  });
});
