"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FormError, FormNotice } from "@/components/form-bits";
import { authClient } from "@/lib/auth-client";

export function ResendButton({ email }: { email: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="grid gap-2">
      <FormNotice message={msg} />
      <FormError message={err} />
      <Button
        variant="outline"
        size="lg"
        onClick={async () => {
          const { error } = await authClient.sendVerificationEmail({ email, callbackURL: "/dashboard" });
          if (error) setErr(error.message ?? "Couldn't send");
          else setMsg("Sent. Check your inbox.");
        }}
      >
        Resend verification email
      </Button>
    </div>
  );
}
