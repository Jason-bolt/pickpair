import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import type { ComponentProps } from "react";
import type * as React from "react";

/** Labelled input with an inline error (§6: errors are shown inline). */
export function Field({
  label,
  error,
  id,
  ...props
}: { label: string; error?: string; id: string } & ComponentProps<"input">) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id} className="text-[15px] font-medium text-ink">
        {label}
      </Label>
      <Input id={id} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-err` : undefined} {...props} />
      {error && (
        <p id={`${id}-err`} className="text-[14px] text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl bg-destructive/8 px-4 py-3 text-[15px] text-destructive">
      {message}
    </p>
  );
}

export function FormNotice({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p role="status" className="rounded-xl bg-band px-4 py-3 text-[15px]">
      {message}
    </p>
  );
}

export const selectClass = "select-field";

export const textareaClass =
  "w-full rounded-xl border border-hairline bg-white px-3.5 py-2.5 text-[17px] outline-none focus-visible:border-action focus-visible:ring-4 focus-visible:ring-action/20 aria-invalid:border-destructive";

/** Labelled group of controls inside a form, Apple Settings–style. */
export function Section({ title, description, children, tone }: { title: string; description?: string; children: React.ReactNode; tone?: "danger" }) {
  return (
    <section className="grid content-start gap-4 rounded-[18px] bg-white p-6 sm:p-8">
      <div className="grid gap-1">
        <h2 className={tone === "danger" ? "text-[21px] font-semibold text-destructive" : "text-[21px] font-semibold"}>{title}</h2>
        {description && <p className="text-[15px] text-ink-2">{description}</p>}
      </div>
      {children}
    </section>
  );
}
