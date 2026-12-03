"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Field, FormError, FormNotice, selectClass, textareaClass } from "@/components/form-bits";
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
      className="grid gap-5"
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
      <div className="grid grid-cols-[1fr_8.5rem] gap-3">
        <Field
          id="budgetAmount"
          name="budgetAmount"
          label="Budget (optional)"
          inputMode="decimal"
          defaultValue={initial.budgetAmount}
          error={errors.budgetAmount}
        />
        <div className="grid content-start gap-2">
          <Label htmlFor="budgetCurrency" className="text-[15px] font-medium">Currency</Label>
          <select id="budgetCurrency" name="budgetCurrency" defaultValue={initial.budgetCurrency} className={selectClass}>
            {currencies.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          {errors.budgetCurrency && <p className="text-[14px] text-destructive">{errors.budgetCurrency}</p>}
        </div>
      </div>
      <Field id="exchangeDate" name="exchangeDate" type="date" label="Exchange date (optional)" defaultValue={initial.exchangeDate} error={errors.exchangeDate} />
      <div className="grid gap-2">
        <Label htmlFor="notes" className="text-[15px] font-medium">Notes for participants (optional)</Label>
        <textarea
          id="notes"
          name="notes"
          rows={3}
          maxLength={500}
          defaultValue={initial.notes}
          aria-invalid={errors.notes ? true : undefined}
          className={textareaClass}
        />
        {errors.notes && <p className="text-[14px] text-destructive">{errors.notes}</p>}
      </div>
      {showIncludeMe && (
        <label className="flex items-start gap-3 rounded-xl bg-band px-4 py-3">
          <input type="checkbox" name="adminParticipates" className="mt-1" />
          <span className="grid">
            <span>Include me in the draw</span>
            <span className="text-[14px] text-ink-2">You&apos;ll still see every pairing. Your own is hidden until you choose to see it.</span>
          </span>
        </label>
      )}
      <Button type="submit" size="lg" disabled={pending} className="justify-self-start">
        {pending ? "Saving…" : submitLabel}
      </Button>
    </form>
  );
}
