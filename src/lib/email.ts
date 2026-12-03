import "server-only";
import { Resend } from "resend";
import { db } from "@/db";
import { devEmails } from "@/db/schema";

type Mail = { to: string; subject: string; text: string; url?: string };

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

/** Auth emails (verify/reset). Resend when configured; otherwise stored for /dev/last-email. */
export async function sendEmail(mail: Mail) {
  if (resend) {
    const { error } = await resend.emails.send({
      from: process.env.EMAIL_FROM ?? "PickPair <no-reply@localhost>",
      to: mail.to,
      subject: mail.subject,
      text: mail.text,
    });
    if (error) throw new Error(`email send failed: ${error.name}`);
    return;
  }
  await db.insert(devEmails).values(mail);
  // Log the subject only: the body holds a one-time token and the address is personal data (§17).
  console.info(`[dev-email] stored "${mail.subject}" (view at /dev/last-email)`);
}
