import { describe, expect, it } from "vitest";
import { addressOf, forwardBanner, forwardBodies, forwardSubject, labelFor, ourRecipient } from "./inbound";

describe("inbound forwarding", () => {
  it("builds the descriptive subject", () => {
    expect(forwardSubject("PickPair", "privacy@pickpair.appiatu.com", "Jane Doe <jane@x.com>", "Please delete my data")).toBe(
      "PickPair · Privacy request from jane@x.com · Please delete my data",
    );
    expect(forwardSubject("PickPair", "support@pickpair.appiatu.com", "bob@y.org", "")).toBe("PickPair · Support request from bob@y.org · (no subject)");
  });

  it("strips line breaks so the subject can't inject headers", () => {
    expect(forwardSubject("PickPair", "privacy@d.com", "a@b.c", "Hi\r\nBcc: evil@x.com")).toBe("PickPair · Privacy request from a@b.c · Hi Bcc: evil@x.com");
  });

  it("finds our recipient among several and labels it", () => {
    expect(labelFor("privacy+gdpr@d.com")).toBe("Privacy");
    expect(ourRecipient(["Someone <x@gmail.com>", "Privacy <privacy@PickPair.appiatu.com>"], "pickpair.appiatu.com")).toBe("privacy@PickPair.appiatu.com");
    expect(ourRecipient(["x@gmail.com"], "pickpair.appiatu.com")).toBeUndefined();
    expect(labelFor("DATA@d.com")).toBe("Data");
    expect(addressOf("  plain@x.com ")).toBe("plain@x.com");
  });

  it("puts a banner above the original and escapes it in HTML", () => {
    const banner = forwardBanner("privacy@d.com", "<script>@x", "2026-12-03", ["id.pdf"]);
    expect(banner).toContain("Attachments (not forwarded, see Resend): id.pdf");
    const b = forwardBodies(banner, "hello", null);
    expect(b.text).toMatch(/^Sent to: privacy@d.com[\s\S]*Original message[\s\S]*hello$/);
    expect(b.html).not.toContain("<script>");
  });
});
