import type { Metadata } from "next";
import { requireUser } from "@/lib/session";
import { countryOptions } from "@/lib/countries";
import { Section } from "@/components/form-bits";
import { DeleteAccount, PasswordForm, ProfileForm } from "./settings-forms";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  return (
    <div className="mx-auto grid w-full max-w-[600px] gap-5">
      <h1 className="title-1 pb-3">Settings</h1>
      <Section title="Profile" description={user.email}>
        <ProfileForm name={user.name} defaultCountry={user.defaultCountry ?? "US"} countries={countryOptions()} />
      </Section>
      <Section title="Password">
        <PasswordForm />
      </Section>
      <Section
        title="Delete account"
        tone="danger"
        description="Permanently deletes your account and every group, participant, draw and private link. You can't undo this."
      >
        <DeleteAccount />
      </Section>
    </div>
  );
}
