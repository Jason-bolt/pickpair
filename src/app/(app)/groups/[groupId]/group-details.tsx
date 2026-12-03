"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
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
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="secondary" className="print:hidden" />}>Edit details</DialogTrigger>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Group details</DialogTitle>
          <DialogDescription>Participants see these on their result page.</DialogDescription>
        </DialogHeader>
        <GroupForm
          currencies={currencies}
          initial={initial}
          submitLabel="Save details"
          onSubmit={async (v) => {
            const r = await updateGroup(groupId, v);
            if (r.ok) setOpen(false);
            return r;
          }}
        />
        <form
          className="mt-4 grid gap-3 border-t pt-6"
          onSubmit={async (e) => {
            e.preventDefault();
            const r = await deleteGroup(groupId, String(new FormData(e.currentTarget).get("confirm") ?? ""));
            if (r && !r.ok) setError(r.error);
          }}
        >
          <h3 className="text-[17px] font-semibold text-destructive">Delete group</h3>
          <p className="text-[15px] text-ink-2">
            Deletes every participant, rule, draw and private link in this group. You can&apos;t undo this.
          </p>
          <FormError message={error} />
          <Field id="confirm-delete" name="confirm" label={`Type "${groupName}" to confirm`} autoComplete="off" />
          <Button type="submit" variant="destructive" className="justify-self-start">
            Delete group
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
