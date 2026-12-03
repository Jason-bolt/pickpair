"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Field, FormError, FormNotice, selectClass } from "@/components/form-bits";
import { authClient } from "@/lib/auth-client";
import { accountSchema, password } from "@/lib/validation";
import { fieldErrors } from "@/lib/zod-errors";
import { deleteAccount, updateAccount } from "./actions";

export function ProfileForm({
  name,
  defaultCountry,
  countries,
}: {
  name: string;
  defaultCountry: string;
  countries: { code: string; name: string }[];
}) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <form
      className="grid gap-4"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setMsg(null);
        const parsed = accountSchema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
        if (!parsed.success) return setErrors(fieldErrors(parsed.error));
        const r = await updateAccount(parsed.data);
        setErrors(r.ok ? {} : (r.fieldErrors ?? {}));
        if (r.ok) setMsg("Saved.");
      }}
    >
      <FormNotice message={msg} />
      <Field id="name" name="name" label="Name" defaultValue={name} error={errors.name} />
      <div className="grid gap-2">
        <Label htmlFor="defaultCountry" className="text-[15px] font-medium">Default country</Label>
        <select id="defaultCountry" name="defaultCountry" defaultValue={defaultCountry} className={selectClass}>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <Button type="submit" className="justify-self-start">Save profile</Button>
    </form>
  );
}

export function PasswordForm() {
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <form
      className="grid gap-4"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const fd = new FormData(form);
        setMsg(null);
        const next = password.safeParse(fd.get("newPassword"));
        if (!next.success) return setError(next.error.issues[0].message);
        const { error } = await authClient.changePassword({
          currentPassword: String(fd.get("currentPassword")),
          newPassword: next.data,
          revokeOtherSessions: true,
        });
        if (error) return setError(error.message ?? "Couldn't change password");
        setError(null);
        setMsg("Password changed.");
        form.reset();
      }}
    >
      <FormError message={error} />
      <FormNotice message={msg} />
      <Field id="currentPassword" name="currentPassword" type="password" label="Current password" autoComplete="current-password" />
      <Field id="newPassword" name="newPassword" type="password" label="New password" autoComplete="new-password" />
      <Button type="submit" className="justify-self-start">Change password</Button>
    </form>
  );
}

export function DeleteAccount() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="grid gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const r = await deleteAccount(String(new FormData(e.currentTarget).get("confirm") ?? ""));
        if (!r.ok) return setError(r.error);
        await authClient.signOut().catch(() => {});
        router.push("/");
        router.refresh();
      }}
    >
      <FormError message={error} />
      <Field id="confirm" name="confirm" label="Type DELETE to confirm" autoComplete="off" />
      <Button type="submit" variant="destructive" className="justify-self-start">Delete my account</Button>
    </form>
  );
}
