"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormError } from "@/components/form-bits";
import { GroupForm, type GroupFormValues } from "@/components/group-form";
import { deleteGroup, updateGroup } from "./actions";

export function GroupDetails({
  groupId,
  groupName,
  initial,
  currencies,
}: {
  groupId: string;
  groupName: string;
  initial: GroupFormValues;
  currencies: string[];
}) {
  const [error, setError] = useState<string | null>(null);
  return (
    <details className="rounded-lg border p-3 print:hidden">
      <summary className="cursor-pointer text-sm font-medium">Edit group details</summary>
      <div className="grid gap-8 pt-4">
        <GroupForm currencies={currencies} initial={initial} submitLabel="Save details" onSubmit={(v) => updateGroup(groupId, v)} />
        <form
          className="grid max-w-lg gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const r = await deleteGroup(groupId, String(new FormData(e.currentTarget).get("confirm") ?? ""));
            if (r && !r.ok) setError(r.error);
          }}
        >
          <h2 className="font-medium text-destructive">Delete group</h2>
          <p className="text-sm text-muted-foreground">
            Deletes every participant, rule, draw and reveal link in this group. This can&apos;t be undone.
          </p>
          <FormError message={error} />
          <Field id="confirm-delete" name="confirm" label={`Type "${groupName}" to confirm`} autoComplete="off" />
          <Button type="submit" variant="destructive" className="justify-self-start">
            Delete group
          </Button>
        </form>
      </div>
    </details>
  );
}
