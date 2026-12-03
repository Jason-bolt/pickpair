import { desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { devEmails } from "@/db/schema";

export const dynamic = "force-dynamic";

/** Dev-only inbox for auth emails when RESEND_API_KEY is unset (DECISIONS.md). */
export default async function LastEmailPage({ searchParams }: PageProps<"/dev/last-email">) {
  if (process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production") notFound();
  const { to } = await searchParams;
  const [mail] = await db
    .select()
    .from(devEmails)
    .where(typeof to === "string" ? eq(devEmails.to, to.toLowerCase()) : undefined)
    .orderBy(desc(devEmails.createdAt))
    .limit(1);
  if (!mail) return <main className="p-8">No emails yet.</main>;
  return (
    <main className="grid gap-3 p-8">
      <p><strong>To:</strong> {mail.to}</p>
      <p><strong>Subject:</strong> {mail.subject}</p>
      <pre className="whitespace-pre-wrap rounded bg-muted p-3 text-sm">{mail.text}</pre>
      {mail.url && <a id="email-link" className="underline" href={mail.url}>{mail.url}</a>}
    </main>
  );
}
