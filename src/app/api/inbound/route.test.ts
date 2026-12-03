import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ verify: vi.fn(), get: vi.fn(), send: vi.fn(), readKeys: [] as string[] }));
vi.mock("resend", () => ({
  Resend: class {
    webhooks = { verify: m.verify };
    emails: unknown;
    constructor(key: string) {
      this.emails = { receiving: { get: (...a: unknown[]) => (m.readKeys.push(key), m.get(...a)) }, send: m.send };
    }
  },
}));
import { POST } from "./route";

const DOMAIN = "pickpair.appiatu.com";
const event = (over: Record<string, unknown> = {}) => ({
  type: "email.received",
  data: { email_id: "em_1", from: "Jane <jane@x.com>", to: [`privacy@${DOMAIN}`], received_for: [`privacy@${DOMAIN}`], ...over },
});
const mail = (over: Record<string, unknown> = {}) => ({
  data: { from: "Jane <jane@x.com>", subject: "Delete my data", created_at: "2026-12-03T14:00:00Z", text: "hi", html: null, reply_to: null, attachments: [], ...over },
  error: null,
});
const post = () => POST(new Request("http://x/api/inbound", { method: "POST", body: "{}", headers: { "svix-id": "1", "svix-timestamp": "1", "svix-signature": "s" } }));

describe("POST /api/inbound", () => {
  beforeEach(() => {
    Object.assign(process.env, { RESEND_WEBHOOK_SECRET: "whsec", RESEND_INBOUND_API_KEY: "re_read", RESEND_API_KEY: "re_send", INBOUND_FORWARD_TO: "me@gmail.com", APP_DOMAIN: DOMAIN });
    m.verify.mockReset().mockReturnValue(event());
    m.get.mockReset().mockResolvedValue(mail());
    m.send.mockReset().mockResolvedValue({ data: { id: "s1" }, error: null });
    m.readKeys.length = 0;
  });

  it("forwards with the descriptive subject, Reply-To and an idempotency key", async () => {
    expect((await post()).status).toBe(204);
    const [payload, opts] = m.send.mock.calls[0];
    expect(payload).toMatchObject({ to: "me@gmail.com", from: `PickPair Inbox <inbox@${DOMAIN}>`, replyTo: "jane@x.com", subject: "PickPair · Privacy request from jane@x.com · Delete my data" });
    expect(opts).toEqual({ idempotencyKey: "inbound-em_1" });
    expect(m.get).toHaveBeenCalledWith("em_1", { html_format: "cid" });
  });

  it("prefers the sender's Reply-To and drops an unusable one", async () => {
    m.get.mockResolvedValue(mail({ reply_to: ["Home <jane@home.com>"] }));
    await post();
    expect(m.send.mock.calls[0][0].replyTo).toBe("jane@home.com");
    m.verify.mockReturnValue(event({ from: "" }));
    m.get.mockResolvedValue(mail({ from: "" }));
    await post();
    expect(m.send.mock.calls[1][0]).not.toHaveProperty("replyTo");
  });

  it("rejects a bad signature and skips mail that isn't ours or is from us", async () => {
    m.verify.mockImplementation(() => { throw new Error("bad"); });
    expect((await post()).status).toBe(401);
    m.verify.mockReset().mockReturnValue(event({ to: ["x@gmail.com"], received_for: [] }));
    expect((await post()).status).toBe(204);
    m.verify.mockReturnValue(event({ from: `inbox@${DOMAIN}` }));
    expect((await post()).status).toBe(204);
    expect(m.send).not.toHaveBeenCalled();
  });

  it("asks Resend to retry only temporary failures", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    m.send.mockResolvedValue({ data: null, error: { statusCode: 500, message: "down", name: "x" } });
    expect((await post()).status).toBe(502);
    m.send.mockResolvedValue({ data: null, error: { statusCode: 422, message: "invalid", name: "x" } });
    expect((await post()).status).toBe(200);
  });

  it("reads mail with the main key when no separate inbound key is set", async () => {
    expect((await post()).status).toBe(204);
    delete process.env.RESEND_INBOUND_API_KEY;
    expect((await post()).status).toBe(204);
    expect(m.readKeys).toEqual(["re_read", "re_send"]);
  });

  it("refuses when not configured", async () => {
    delete process.env.RESEND_WEBHOOK_SECRET;
    expect((await post()).status).toBe(503);
  });
});
