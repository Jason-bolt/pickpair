import { Resend } from "resend";
import { addressOf, forwardBanner, forwardBodies, forwardSubject, isAddress, isRetryable, ourRecipient } from "@/lib/inbound";

const app = process.env.NEXT_PUBLIC_APP_NAME ?? "PickPair";

/**
 * Resend "email.received" webhook: forwards mail sent to any address at APP_DOMAIN to
 * INBOUND_FORWARD_TO with a descriptive subject and Reply-To set to the original sender.
 * Reading a received email needs a full-access key: RESEND_INBOUND_API_KEY if set, else RESEND_API_KEY.
 */
export async function POST(req: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  const readKey = process.env.RESEND_INBOUND_API_KEY || process.env.RESEND_API_KEY;
  const sendKey = process.env.RESEND_API_KEY;
  const forwardTo = process.env.INBOUND_FORWARD_TO;
  const domain = process.env.APP_DOMAIN;
  if (!secret || !readKey || !sendKey || !forwardTo || !domain) return new Response("inbound not configured", { status: 503 });

  const payload = await req.text();
  const h = req.headers;
  let event;
  try {
    event = new Resend(readKey).webhooks.verify({
      payload,
      headers: {
        id: h.get("svix-id") ?? h.get("webhook-id") ?? "",
        timestamp: h.get("svix-timestamp") ?? h.get("webhook-timestamp") ?? "",
        signature: h.get("svix-signature") ?? h.get("webhook-signature") ?? "",
      },
      webhookSecret: secret,
    });
  } catch {
    return new Response("invalid signature", { status: 401 });
  }
  if (event.type !== "email.received") return new Response(null, { status: 204 });

  const d = event.data;
  const recipient = ourRecipient([...(d.received_for ?? []), ...(d.to ?? [])], domain);
  const sender = addressOf(d.from);
  // Ignore mail not for us, and anything we sent ourselves (no forwarding loops).
  if (!recipient || sender.toLowerCase().endsWith(`@${domain.toLowerCase()}`)) return new Response(null, { status: 204 });

  // "cid" keeps inline images as references instead of base64, so big messages stay under the send limit.
  const { data: mail, error: readError } = await new Resend(readKey).emails.receiving.get(d.email_id, { html_format: "cid" });
  if (readError || !mail) return failure("read", readError?.statusCode ?? null, readError?.message);

  const replyTo = [mail.reply_to?.[0], sender].map((a) => a && addressOf(a)).find((a) => a && isAddress(a));

  const banner = forwardBanner(recipient, mail.from, mail.created_at, mail.attachments.map((a) => a.filename ?? a.id));
  const { error } = await new Resend(sendKey).emails.send(
    {
      from: `${app} Inbox <inbox@${domain}>`,
      to: forwardTo,
      ...(replyTo && { replyTo }),
      subject: forwardSubject(app, recipient, mail.from, mail.subject),
      ...forwardBodies(banner, mail.text, mail.html),
    },
    { idempotencyKey: `inbound-${d.email_id}` }, // webhook retries never send a second copy
  );
  if (error) return failure("forward", error.statusCode, error.message);
  return new Response(null, { status: 204 });
}

/** 502 makes Resend redeliver; a permanent error is logged and acknowledged so it isn't retried forever. */
function failure(step: string, statusCode: number | null, message?: string) {
  console.error(`[inbound] ${step} failed (${statusCode ?? "no status"}): ${message ?? "unknown"}`);
  return new Response(`${step} failed`, { status: isRetryable(statusCode) ? 502 : 200 });
}
