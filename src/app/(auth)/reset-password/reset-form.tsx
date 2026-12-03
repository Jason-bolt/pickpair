"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormError } from "@/components/form-bits";
import { authClient } from "@/lib/auth-client";
import { password } from "@/lib/validation";

export function ResetForm({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="grid gap-4"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        const parsed = password.safeParse(new FormData(e.currentTarget).get("password"));
        if (!parsed.success) return setError(parsed.error.issues[0].message);
        const { error } = await authClient.resetPassword({ newPassword: parsed.data, token });
        if (error) return setError(error.message ?? "Reset failed");
        router.push("/login");
      }}
    >
      <FormError message={error} />
      <Field id="password" name="password" type="password" label="New password" autoComplete="new-password" />
      <Button type="submit" size="lg">Save password</Button>
    </form>
  );
}
