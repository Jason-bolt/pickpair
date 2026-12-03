import type { Metadata } from "next";
import { requireUser } from "@/lib/session";
import { countryOptions } from "@/lib/countries";
import { DeleteAccount, PasswordForm, ProfileForm } from "./settings-forms";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  return (
    <div className="grid max-w-md gap-10">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <section className="grid gap-3" aria-labelledby="profile-h">
        <h2 id="profile-h" className="text-lg font-medium">Profile</h2>
        <ProfileForm name={user.name} defaultCountry={user.defaultCountry ?? "US"} countries={countryOptions()} />
      </section>
      <section className="grid gap-3" aria-labelledby="pw-h">
        <h2 id="pw-h" className="text-lg font-medium">Password</h2>
        <PasswordForm />
      </section>
      <section className="grid gap-3" aria-labelledby="del-h">
        <h2 id="del-h" className="text-lg font-medium text-destructive">Delete account</h2>
        <p className="text-sm text-muted-foreground">
          Permanently deletes your account, every group, participant, draw and reveal link. This can&apos;t be undone.
        </p>
        <DeleteAccount />
      </section>
    </div>
  );
}
