import { describe, expect, it } from "vitest";
import { redact } from "./analytics";

describe("analytics redact", () => {
  it("masks reveal tokens and drops query strings", () => {
    const r = (url: string) => redact({ type: "pageview", url }).url;
    expect(r("https://pickpair.appiatu.com/r/abcDEF123_-xyz")).toBe("https://pickpair.appiatu.com/r/[token]");
    expect(r("https://pickpair.appiatu.com/r/abc/opengraph-image")).toBe("https://pickpair.appiatu.com/r/[token]/opengraph-image");
    expect(r("https://pickpair.appiatu.com/reset-password?token=secret")).toBe("https://pickpair.appiatu.com/reset-password");
    expect(r("https://pickpair.appiatu.com/groups/1?tab=draw")).toBe("https://pickpair.appiatu.com/groups/1");
  });
});
