"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FormError, FormNotice, selectClass } from "@/components/form-bits";
import { drawSettingsSchema } from "@/lib/validation";
import { fieldErrors } from "@/lib/zod-errors";
import type { RuleChip } from "@/lib/services/rules";
import { addExclusion, removeExclusion, updateDrawSettings } from "./actions";
import { AUTO_DISCARD_NOTICE } from "./participants-table";

type Person = { id: string; name: string };

export function ExclusionsEditor({ groupId, locked, rules, people }: { groupId: string; locked: boolean; rules: RuleChip[]; people: Person[] }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <div className="grid gap-3">
      <FormNotice message={notice} />
      <FormError message={error} />
      {rules.length === 0 ? (
        <p className="text-[15px] text-ink-2">No exclusions yet.</p>
      ) : (
        <ul className="flex flex-wrap gap-2" aria-label="Exclusion rules">
          {rules.map((r) => (
            <li key={`${r.giverId}:${r.receiverId}`} className="flex items-center gap-1 rounded-full bg-band py-1 pr-1 pl-3.5 text-[15px]">
              <span>
                {r.giver} <span className="text-ink-2">{r.mutual ? "✕" : "→✕"}</span> {r.receiver}
                <span className="sr-only">{r.mutual ? " (mutual: neither draws the other)" : ` (${r.giver} must not draw ${r.receiver})`}</span>
              </span>
              <Button
                variant="ghost"
                size="icon-xs"
                disabled={locked}
                aria-label={`Delete rule ${r.giver} ✕ ${r.receiver}`}
                onClick={async () => {
                  const res = await removeExclusion(groupId, { giverId: r.giverId, receiverId: r.receiverId, mutual: r.mutual });
                  if (!res.ok) setError(res.error);
                  else {
                    setError(null);
                    if (res.data.autoDiscarded) setNotice(AUTO_DISCARD_NOTICE);
                  }
                }}
              >
                ×
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger render={<Button variant="secondary" className="justify-self-start" disabled={locked || people.length < 2} />}>
          Add rule
        </DialogTrigger>
        <DialogContent>
          <form
            className="grid gap-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              const res = await addExclusion(groupId, {
                giverId: fd.get("giverId"),
                receiverId: fd.get("receiverId"),
                mutual: fd.get("mutual") === "on",
              });
              if (!res.ok) return setDialogError(res.error);
              setDialogError(null);
              if (res.data.autoDiscarded) setNotice(AUTO_DISCARD_NOTICE);
              setOpen(false);
            }}
          >
            <DialogHeader>
              <DialogTitle>Add exclusion</DialogTitle>
              <DialogDescription>The giver will never draw the receiver.</DialogDescription>
            </DialogHeader>
            <FormError message={dialogError} />
            <div className="grid gap-2">
              <Label htmlFor="giverId" className="text-[15px] font-medium">Giver</Label>
              <select id="giverId" name="giverId" className={selectClass} required defaultValue="">
                <option value="" disabled>Choose…</option>
                {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="receiverId" className="text-[15px] font-medium">Must not draw</Label>
              <select id="receiverId" name="receiverId" className={selectClass} required defaultValue="">
                <option value="" disabled>Choose…</option>
                {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <label className="flex items-center gap-3">
              <input type="checkbox" name="mutual" defaultChecked />
              Mutual (neither draws the other)
            </label>
            <DialogFooter>
              <Button type="submit">Add rule</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

type Settings = { giftsPerPerson: number; avoidRepeats: boolean; noSwaps: boolean; singleChain: boolean };

export function DrawSettingsForm({ groupId, eligible, max, initial }: { groupId: string; eligible: number; max: number; initial: Settings }) {
  const [n, setN] = useState(String(initial.giftsPerPerson));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const chainAllowed = n === "1";

  return (
    <form
      className="grid max-w-[34rem] gap-5"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setMsg(null);
        const fd = new FormData(e.currentTarget);
        const input = {
          giftsPerPerson: n,
          avoidRepeats: fd.get("avoidRepeats") === "on",
          noSwaps: fd.get("noSwaps") === "on",
          singleChain: chainAllowed && fd.get("singleChain") === "on",
        };
        const parsed = drawSettingsSchema(eligible).safeParse(input);
        if (!parsed.success) return setErrors(fieldErrors(parsed.error));
        const r = await updateDrawSettings(groupId, parsed.data);
        if (!r.ok) {
          setErrors(r.fieldErrors ?? {});
          return setError(r.error);
        }
        setErrors({});
        setError(null);
        setMsg("Settings saved. They apply to the next draw.");
      }}
    >
      <FormNotice message={msg} />
      <FormError message={error} />
      <Field
        id="giftsPerPerson"
        name="giftsPerPerson"
        type="number"
        inputMode="numeric"
        min={1}
        max={max}
        label={`Gifts per person (1–${max})`}
        value={n}
        onChange={(e) => setN(e.target.value)}
        error={errors.giftsPerPerson}
      />
      <label className="flex items-start gap-3">
        <input type="checkbox" name="avoidRepeats" defaultChecked={initial.avoidRepeats} className="mt-1" />
        <span>
          Avoid repeating recent pairings
          <span className="block text-[14px] text-ink-2">Looks at this group&apos;s last 3 completed draws.</span>
        </span>
      </label>
      <label className="flex items-start gap-3">
        <input type="checkbox" name="noSwaps" defaultChecked={initial.noSwaps} className="mt-1" />
        <span>
          No direct swaps
          <span className="block text-[14px] text-ink-2">Nobody gives to the person who gives to them.</span>
        </span>
      </label>
      <label className="flex items-start gap-3">
        <input type="checkbox" name="singleChain" defaultChecked={initial.singleChain} disabled={!chainAllowed} className="mt-1" />
        <span>
          Single chain
          <span className="block text-[14px] text-ink-2">Everyone in one loop. Only when each person gives 1 gift.</span>
        </span>
      </label>
      {errors.singleChain && <p className="text-[14px] text-destructive">{errors.singleChain}</p>}
      <Button type="submit" className="justify-self-start">Save settings</Button>
    </form>
  );
}
