import type { Metadata } from "next";
import Link from "next/link";
import { googleEnabled } from "@/lib/env";
import { redirectIfSignedIn } from "@/lib/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to manage your gift-exchange groups and draws.",
  alternates: { canonical: "/login" },
  robots: { index: true, follow: true },
};

export default async function LoginPage() {
  await redirectIfSignedIn();
  return (
    <>
      <h1 className="title-2 text-center">Log in to {process.env.NEXT_PUBLIC_APP_NAME}</h1>
      <LoginForm google={googleEnabled} />
      <div className="grid gap-1 text-center text-[15px]">
        <Link className="text-link" href="/forgot-password">Forgot your password?</Link>
        <p className="text-ink-2">
          New here? <Link className="text-link" href="/signup">Create an account</Link>
        </p>
      </div>
    </>
  );
}
