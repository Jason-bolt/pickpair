import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { ResendButton } from "./resend-button";

export const metadata: Metadata = { title: "Verify your email" };

export default async function VerifyEmailPage() {
  const s = await getSession();
  if (s?.user.emailVerified) redirect("/dashboard");
  return (
    <>
      <h1 className="title-2 text-center">Check your inbox</h1>
      <p className="text-center text-ink-2">
        We sent a verification link{s ? <> to <strong>{s.user.email}</strong></> : null}. Open it to start using
        your account.
      </p>
      {s ? <ResendButton email={s.user.email} /> : <Link className="text-link text-center" href="/login">Back to log in</Link>}
    </>
  );
}
