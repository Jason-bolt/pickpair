"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Field, FormError, FormNotice, selectClass } from "@/components/form-bits";
import { groupSchema } from "@/lib/validation";
import { fieldErrors } from "@/lib/zod-errors";
import type { ActionResult } from "@/lib/action";

export type GroupFormValues = {
  name: string;
  occasion: string;
  budgetAmount: string;
  budgetCurrency: string;
  exchangeDate: string;
  notes: string;
};

export function GroupForm({
  initial,
  submitLabel,
  showIncludeMe,
  onSubmit,
  currencies,
}: {
  /** From the server: Node and browsers ship different currency lists, which breaks hydration. */
  currencies: string[];
  initial: GroupFormValues;
  submitLabel: string;
  showIncludeMe?: boolean;
  onSubmit: (input: GroupFormValues & { adminParticipates?: boolean }) => Promise<ActionResult<unknown> | void>;
}) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <form
      className="grid max-w-lg gap-4"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setNotice(null);
        const fd = new FormData(e.currentTarget);
        const values = Object.fromEntries(
          ["name", "occasion", "budgetAmount", "budgetCurrency", "exchangeDate", "notes"].map((k) => [k, String(fd.get(k) ?? "")]),
        ) as GroupFormValues;
        const parsed = groupSchema.safeParse(values);
        if (!parsed.success) return setErrors(fieldErrors(parsed.error));
        setErrors({});
        setPending(true);
        const r = await onSubmit({ ...values, ...(showIncludeMe ? { adminParticipates: fd.get("adminParticipates") === "on" } : {}) });
        setPending(false);
        if (r && !r.ok) {
          setError(r.error);
          setErrors(r.fieldErrors ?? {});
        } else if (r) {
          setError(null);
          setNotice("Saved.");
        }
      }}
    >
      <FormError message={error} />
      <FormNotice message={notice} />
      <Field id="name" name="name" label="Group name" defaultValue={initial.name} maxLength={60} error={errors.name} />
      <Field id="occasion" name="occasion" label="Occasion (optional)" defaultValue={initial.occasion} maxLength={60} error={errors.occasion} />
      <div className="grid grid-cols-[1fr_8rem] gap-3">
        <Field
          id="budgetAmount"
          name="budgetAmount"
          label="Budget (optional)"
          inputMode="decimal"
          defaultValue={initial.budgetAmount}
          error={errors.budgetAmount}
        />
        <div className="grid content-start gap-1.5">
          <Label htmlFor="budgetCurrency">Currency</Label>
          <select id="budgetCurrency" name="budgetCurrency" defaultValue={initial.budgetCurrency} className={selectClass}>
            {currencies.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          {errors.budgetCurrency && <p className="text-sm text-destructive">{errors.budgetCurrency}</p>}
        </div>
      </div>
      <Field id="exchangeDate" name="exchangeDate" type="date" label="Exchange date (optional)" defaultValue={initial.exchangeDate} error={errors.exchangeDate} />
      <div className="grid gap-1.5">
        <Label htmlFor="notes">Notes for participants (optional)</Label>
        <textarea
          id="notes"
          name="notes"
          rows={3}
          maxLength={500}
          defaultValue={initial.notes}
          aria-invalid={errors.notes ? true : undefined}
          className="rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
        {errors.notes && <p className="text-sm text-destructive">{errors.notes}</p>}
      </div>
      {showIncludeMe && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="adminParticipates" className="size-4" />
          Include me in the draw
        </label>
      )}
      <Button type="submit" disabled={pending} className="justify-self-start">
        {pending ? "Saving…" : submitLabel}
      </Button>
    </form>
  );
}
