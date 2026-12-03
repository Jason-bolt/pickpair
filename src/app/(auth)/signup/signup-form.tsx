"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Field, FormError, selectClass } from "@/components/form-bits";
import { authClient } from "@/lib/auth-client";
import { signupSchema } from "@/lib/validation";
import { fieldErrors } from "@/lib/zod-errors";

export function SignupForm({
  countries,
  defaultCountry,
}: {
  countries: { code: string; name: string }[];
  defaultCountry: string;
}) {
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = signupSchema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    setPending(true);
    const { error } = await authClient.signUp.email({ ...parsed.data, callbackURL: "/dashboard" });
    setPending(false);
    if (error) return setError(error.message ?? "Sign-up failed");
    router.push("/verify-email");
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <FormError message={error} />
      <Field id="name" name="name" label="Your name" autoComplete="name" required error={errors.name} />
      <Field id="email" name="email" type="email" label="Email" autoComplete="email" required error={errors.email} />
      <Field
        id="password"
        name="password"
        type="password"
        label="Password (at least 10 characters)"
        autoComplete="new-password"
        required
        error={errors.password}
      />
      <div className="grid gap-1.5">
        <Label htmlFor="defaultCountry" className="text-[15px] font-medium">Default country</Label>
        <select id="defaultCountry" name="defaultCountry" defaultValue={defaultCountry} className={selectClass}>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
        <p className="text-[13px] text-ink-2">Used to read local phone numbers and pick a default currency.</p>
      </div>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}
