import type { Metadata } from "next";
import Link from "next/link";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token, error } = await searchParams;
  if (error || typeof token !== "string") {
    return (
      <>
        <h1 className="text-2xl font-semibold">Link expired</h1>
        <p className="text-muted-foreground">This reset link is invalid or has expired.</p>
        <Link className="underline" href="/forgot-password">Request a new one</Link>
      </>
    );
  }
  return (
    <>
      <h1 className="text-2xl font-semibold">Choose a new password</h1>
      <ResetForm token={token} />
    </>
  );
}
