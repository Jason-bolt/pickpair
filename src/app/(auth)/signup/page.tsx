import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { countryOptions, isCountry } from "@/lib/countries";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Sign up" };

export default async function SignupPage() {
  const ip = (await headers()).get("x-vercel-ip-country")?.toUpperCase() ?? "";
  return (
    <>
      <h1 className="text-2xl font-semibold">Create your account</h1>
      <SignupForm countries={countryOptions()} defaultCountry={isCountry(ip) ? ip : "US"} />
      <p className="text-sm text-muted-foreground">
        Already have an account? <Link className="underline" href="/login">Log in</Link>
      </p>
    </>
  );
}
