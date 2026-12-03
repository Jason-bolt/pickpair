"use client";

import { GroupForm } from "@/components/group-form";
import { createGroup } from "./actions";

export function NewGroupForm({ currency, currencies }: { currency: string; currencies: string[] }) {
  return (
    <GroupForm
      showIncludeMe
      currencies={currencies}
      submitLabel="Create group"
      initial={{ name: "", occasion: "", budgetAmount: "", budgetCurrency: currency, exchangeDate: "", notes: "" }}
      onSubmit={createGroup}
    />
  );
}
