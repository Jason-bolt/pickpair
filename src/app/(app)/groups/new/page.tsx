import type { Metadata } from "next";
import { requireUser } from "@/lib/session";
import { currencyForCountry } from "@/lib/countries";
import { NewGroupForm } from "./new-group-form";

export const metadata: Metadata = { title: "New group" };

export default async function NewGroupPage() {
  const user = await requireUser();
  return (
    <div className="mx-auto grid w-full max-w-[600px] gap-8">
      <div className="grid gap-2">
        <h1 className="title-1">New group</h1>
        <p className="intro">You can change any of this later.</p>
      </div>
      <div className="rounded-[28px] bg-white p-6 sm:p-10">
        <NewGroupForm currency={currencyForCountry(user.defaultCountry ?? "US")} currencies={Intl.supportedValuesOf("currency")} />
      </div>
    </div>
  );
}
