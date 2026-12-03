import type { Metadata } from "next";
import Link from "next/link";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token, error } = await searchParams;
  if (error || typeof token !== "string") {
    return (
      <>
        <h1 className="title-2 text-center">Link expired</h1>
        <p className="text-center text-ink-2">This reset link is invalid or has expired.</p>
        <Link className="text-link text-center" href="/forgot-password">Request a new link</Link>
      </>
    );
  }
  return (
    <>
      <h1 className="title-2 text-center">Choose a new password</h1>
      <ResetForm token={token} />
    </>
  );
}
