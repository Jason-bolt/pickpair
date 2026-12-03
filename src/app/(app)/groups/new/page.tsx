import type { Metadata } from "next";
import { requireUser } from "@/lib/session";
import { currencyForCountry } from "@/lib/countries";
import { NewGroupForm } from "./new-group-form";

export const metadata: Metadata = { title: "New group" };

export default async function NewGroupPage() {
  const user = await requireUser();
  return (
    <div className="grid gap-6">
      <h1 className="text-2xl font-semibold">New group</h1>
      <NewGroupForm currency={currencyForCountry(user.defaultCountry ?? "US")} currencies={Intl.supportedValuesOf("currency")} />
    </div>
  );
}
