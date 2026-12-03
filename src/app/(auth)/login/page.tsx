import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  const google = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  return (
    <>
      <h1 className="text-2xl font-semibold">Log in</h1>
      <LoginForm google={google} />
      <div className="flex justify-between text-sm text-muted-foreground">
        <Link className="underline" href="/forgot-password">Forgot password?</Link>
        <Link className="underline" href="/signup">Create an account</Link>
      </div>
    </>
  );
}
