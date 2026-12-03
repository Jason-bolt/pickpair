import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { countryOptions, isCountry } from "@/lib/countries";
import { redirectIfSignedIn } from "@/lib/session";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = {
  title: "Create a free account",
  description: "Start a free Secret Santa draw in minutes. Only the organizer needs an account.",
  alternates: { canonical: "/signup" },
  robots: { index: true, follow: true },
};

export default async function SignupPage() {
  await redirectIfSignedIn();
  const ip = (await headers()).get("x-vercel-ip-country")?.toUpperCase() ?? "";
  return (
    <>
      <div className="grid gap-2 text-center">
        <h1 className="title-2">Create your account</h1>
        <p className="text-[15px] text-ink-2">Free. Only organizers need an account.</p>
      </div>
      <SignupForm countries={countryOptions()} defaultCountry={isCountry(ip) ? ip : "US"} />
      <p className="text-center text-[15px] text-ink-2">
        Already have an account? <Link className="text-link" href="/login">Log in</Link>
      </p>
    </>
  );
}
