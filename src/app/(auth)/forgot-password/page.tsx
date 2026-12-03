"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormNotice } from "@/components/form-bits";
import { authClient } from "@/lib/auth-client";

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  return (
    <>
      <h1 className="title-2 text-center">Reset your password</h1>
      {sent ? (
        <FormNotice message="If that email has an account, a reset link is on its way." />
      ) : (
        <form
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
            await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
            setSent(true); // same message either way, so accounts can't be enumerated
          }}
        >
          <Field id="email" name="email" type="email" label="Email" autoComplete="email" required />
          <Button type="submit" size="lg">Send reset link</Button>
        </form>
      )}
    </>
  );
}
