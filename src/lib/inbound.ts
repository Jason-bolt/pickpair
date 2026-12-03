/**
 * Mail sent to any address at the app domain (privacy@, support@ …) arrives at Resend, which calls
 * /api/inbound. These helpers turn it into a clearly labelled copy for the operator's inbox.
 */

const oneLine = (s: string) => s.replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();

/** Bare address from "Jane Doe <jane@x.com>" or "jane@x.com". */
export function addressOf(from: string) {
  return (from.match(/<([^>]+)>/)?.[1] ?? from).trim();
}

/** "privacy@…" → "Privacy"; "privacy+gdpr@…" → "Privacy" (plus-addressing ignored). */
export function labelFor(recipient: string) {
  const local = (recipient.split("@")[0] ?? "").split("+")[0];
  return local ? local[0].toUpperCase() + local.slice(1).toLowerCase() : "Inbox";
}

/** Usable as Reply-To: has a local part and a domain. */
export const isAddress = (s: string) => /^[^\s@]+@[^\s@]+$/.test(s);

/** Resend status codes worth a webhook retry: rate limits and server errors. Others will fail the same way again. */
export const isRetryable = (statusCode: number | null) => statusCode == null || statusCode === 429 || statusCode >= 500;

/** The first recipient on our own domain (catch-all: any local part). */
export function ourRecipient(recipients: string[], domain: string) {
  return recipients.map(addressOf).find((r) => r.toLowerCase().endsWith(`@${domain.toLowerCase()}`));
}

/** "PickPair · Privacy request from jane@x.com · Please delete my data" */
export function forwardSubject(app: string, recipient: string, from: string, subject: string) {
  return oneLine(`${app} · ${labelFor(recipient)} request from ${addressOf(from)} · ${oneLine(subject) || "(no subject)"}`).slice(0, 250);
}

/** Plain-text banner placed above the original message. */
export function forwardBanner(recipient: string, from: string, receivedAt: string, attachmentNames: string[]) {
  const lines = [`Sent to: ${recipient}`, `From: ${oneLine(from)}`, `Received: ${receivedAt}`, "Reply to this email to answer the sender directly."];
  if (attachmentNames.length) lines.push(`Attachments (not forwarded, see Resend): ${attachmentNames.join(", ")}`);
  return lines.join("\n");
}

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function forwardBodies(banner: string, text: string | null, html: string | null) {
  const divider = "\n\n---------- Original message ----------\n\n";
  return {
    text: banner + divider + (text ?? "(This email had no plain-text part.)"),
    html:
      `<div style="font:14px/1.5 -apple-system,sans-serif;background:#f5f5f7;border-radius:8px;padding:12px 16px;margin-bottom:16px;white-space:pre-line">${escapeHtml(banner)}</div>` +
      (html ?? `<pre style="white-space:pre-wrap">${escapeHtml(text ?? "")}</pre>`),
  };
}
