"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FormError, FormNotice, selectClass } from "@/components/form-bits";
import { failureMessage } from "@/lib/draw-messages";
import type { ActionResult } from "@/lib/action";
import type { CreateResult } from "@/lib/services/draws";
import { cancelDraw, createDraw, discardDraft, lockDraw, redraw, reissueLink, startNewDraw, swapAssignments } from "./actions";

type Row = {
  giverId: string;
  giver: string;
  isAdmin: boolean;
  phone: string | null;
  assignments: { id: string; receiver: string }[];
  url: string | null;
  opened: boolean;
};
type DrawData = { id: string; status: "draft" | "locked"; N: number; redrawCount: number; relaxed: number; rows: Row[] };

export function DrawPanel({
  groupId,
  groupName,
  shareFacts,
  names,
  preflight,
  draw,
}: {
  groupId: string;
  groupName: string;
  shareFacts: string;
  names: Record<string, string>;
  preflight: { eligible: number; N: number; rules: number; households: number; avoidRepeats: boolean };
  draw: DrawData | null;
}) {
  const [failure, setFailure] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function run(fn: () => Promise<ActionResult<CreateResult> | ActionResult<unknown>>, N = preflight.N) {
    setPending(true);
    setError(null);
    setFailure(null);
    try {
      const r = await fn();
      if (!r.ok) return setError(r.error);
      const d = r.data as CreateResult | undefined;
      if (d && typeof d === "object" && "ok" in d && !d.ok) setFailure(failureMessage(d.failure, N, (id) => names[id] ?? "Someone"));
    } finally {
      setPending(false);
    }
  }

  const failurePanel = failure && (
    <div role="alert" className="grid gap-2 rounded-[18px] border border-destructive/20 bg-destructive/5 p-6 text-[15px]">
      <p className="text-[17px] font-semibold text-destructive">This draw isn&apos;t possible</p>
      <p className="max-w-[60ch]">{failure}</p>
      <Link className="text-link justify-self-start" href={`/groups/${groupId}?tab=rules`}>
        Go to the Rules tab
      </Link>
    </div>
  );

  if (!draw) {
    const { eligible, N, rules, households, avoidRepeats } = preflight;
    const people = `${eligible} ${eligible === 1 ? "person" : "people"}`;
    const gifts = `${N} ${N === 1 ? "gift" : "gifts"} each`;
    const extra = [
      rules > 0 && `${rules} ${rules === 1 ? "exclusion" : "exclusions"}`,
      households > 0 && `${households} ${households === 1 ? "household" : "households"}`,
    ].filter(Boolean);
    return (
      <div className="grid gap-5">
        <div className="grid justify-items-start gap-5 rounded-[28px] bg-white p-8 sm:p-12">
          <h2 className="title-1">Ready to draw</h2>
          <p className="intro max-w-[36rem]">
            {people}, {gifts}.{extra.length > 0 && ` ${extra.join(" and ")}.`}{" "}
            {avoidRepeats ? "Recent pairings are avoided." : "Repeat pairings are allowed."} Only you will see the result
            until you lock it.
          </p>
          <FormError message={error} />
          <Button size="lg" disabled={pending} onClick={() => run(() => createDraw(groupId))}>
            {pending ? "Drawing…" : "Draw names"}
          </Button>
        </div>
        {failurePanel}
      </div>
    );
  }

  const locked = draw.status === "locked";
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid gap-1">
          <h2 className="title-2">{locked ? "Locked" : "Draft"}</h2>
          <p className="text-[15px] text-ink-2">
            {locked
              ? "Send each person their private link."
              : `Only you can see this. Redraws so far: ${draw.redrawCount}.`}
          </p>
        </div>
        {locked ? (
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <a className={buttonVariants({ variant: "secondary" })} href={`/groups/${groupId}/draws/${draw.id}/export.csv`}>
              Export CSV
            </a>
            <Link className={buttonVariants({ variant: "secondary" })} href={`/groups/${groupId}/draws/${draw.id}/print`}>
              Print
            </Link>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" disabled={pending} onClick={() => run(() => redraw(groupId, draw.id), draw.N)}>
              Redraw
            </Button>
            <SwapDialog groupId={groupId} draw={draw} />
            <ConfirmDialog
              primary
              trigger="Lock & create links"
              title="Lock this draw?"
              description="Pairings can't be changed after locking. Each person gets a private link. You can still cancel the draw later."
              confirm="Lock & create links"
              onConfirm={() => lockDraw(groupId, draw.id)}
            />
          </div>
        )}
      </div>
      {draw.relaxed > 0 && (
        <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-[15px] text-amber-900">
          {draw.relaxed === 1
            ? "Pairings from your oldest previous draw were allowed so this draw could work."
            : `Pairings from your ${draw.relaxed} oldest previous draws were allowed so this draw could work.`}
        </p>
      )}
      <FormError message={error} />
      {failurePanel}
      <PairingTable groupId={groupId} groupName={groupName} shareFacts={shareFacts} draw={draw} onError={setError} />
      {!locked ? (
        <Button
          variant="ghost"
          className="justify-self-start text-destructive hover:bg-destructive/8"
          disabled={pending}
          onClick={() => confirm("Discard this draft?") && run(() => discardDraft(groupId, draw.id))}
        >
          Discard
        </Button>
      ) : (
        <div className="grid gap-4 rounded-[18px] bg-white p-6 sm:flex sm:items-center sm:justify-between print:hidden">
          <div className="grid gap-1">
            <p className="font-medium">Done with this draw?</p>
            <p className="text-[15px] text-ink-2">
              Start a new one next year (these pairings are avoided), or cancel it if something went wrong.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ConfirmDialog
              trigger="Start a new draw"
              title="Start a new draw?"
              description="This draw is archived and its links stop working. Its pairings are avoided in the next draw when repeat avoidance is on."
              confirm="Start a new draw"
              onConfirm={() => startNewDraw(groupId, draw.id)}
            />
            <CancelDialog groupId={groupId} groupName={groupName} drawId={draw.id} />
          </div>
        </div>
      )}
    </div>
  );
}

function PairingTable({ groupId, groupName, shareFacts, draw, onError }: { groupId: string; groupName: string; shareFacts: string; draw: DrawData; onError: (e: string) => void }) {
  const locked = draw.status === "locked";
  return (
    <div className="rounded-[18px] bg-white px-2 sm:px-4">
      <table className="w-full text-[15px] max-sm:block">
        <caption className="sr-only">Pairings: who gives to whom</caption>
        <thead className="sr-only">
          <tr>
            <th scope="col">Giver</th>
            <th scope="col">Gives to</th>
            {locked && <th scope="col">Private link</th>}
          </tr>
        </thead>
        <tbody className="max-sm:block">
          {draw.rows.map((r) => (
            <tr
              key={r.giverId}
              className="border-b border-border last:border-0 max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:gap-x-3 max-sm:py-3"
              data-testid="pairing-row"
            >
              <th scope="row" className="py-3.5 pr-3 pl-2 text-left font-medium whitespace-nowrap max-sm:col-span-2 max-sm:py-0">
                <span className="inline-flex items-center gap-2">
                  {r.giver}
                  {r.isAdmin && <Badge variant="secondary">You</Badge>}
                </span>
              </th>
              <td className="py-3.5 pr-3 max-sm:col-span-2 max-sm:py-0 max-sm:pl-2">
                <span className="inline-flex flex-wrap items-center gap-2.5">
                  <svg viewBox="0 0 20 12" className="h-3 w-5 shrink-0 text-[#a0185a]" aria-hidden="true">
                    <path d="M1 6h16m-4-4 4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span className="sr-only">gives to</span>
                  <Receivers names={r.assignments.map((a) => a.receiver).join(", ")} blur={r.isAdmin} />
                </span>
              </td>
              {locked && (
                <td className="py-3 pr-2 max-sm:col-span-2 max-sm:pt-2 max-sm:pb-0 max-sm:pl-2">
                  <LinkActions groupId={groupId} groupName={groupName} shareFacts={shareFacts} drawId={draw.id} row={r} onError={onError} />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The admin's own receivers are blurred until revealed. Presentation only (D1). */
function Receivers({ names, blur }: { names: string; blur: boolean }) {
  const [shown, setShown] = useState(!blur);
  if (shown) return <span data-testid="receivers">{names}</span>;
  return (
    <span className="flex items-center gap-2">
      <span aria-hidden className="blur-[6px] select-none">{names}</span>
      <Button size="xs" variant="secondary" aria-label="Reveal mine: show who I give to" onClick={() => setShown(true)}>
        Reveal mine
      </Button>
    </span>
  );
}

function LinkActions({ groupId, groupName, shareFacts, drawId, row, onError }: { groupId: string; groupName: string; shareFacts: string; drawId: string; row: Row; onError: (e: string) => void }) {
  const [copied, setCopied] = useState(false);
  if (!row.url) return <span className="text-muted-foreground">No link</span>;
  // Link on its own line so WhatsApp builds the preview card from it.
  const text = [
    `Hi ${row.giver.split(/\s+/)[0]}! 🎁 Names have been drawn for ${groupName}.`,
    `Open your private link to see who you're buying for. Please keep it a secret and don't forward it:`,
    row.url,
    shareFacts,
  ].filter(Boolean).join("\n\n");
  const wa = `https://wa.me/${row.phone ? row.phone.replace(/^\+/, "") : ""}?text=${encodeURIComponent(text)}`;
  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5 max-sm:justify-start">
      {row.opened && (
        <span className="mr-1 inline-flex items-center gap-1.5 text-[13px] text-green-700">
          <span className="size-1.5 rounded-full bg-green-600" aria-hidden="true" />
          Opened
        </span>
      )}
      <Button
        size="xs"
        variant="secondary"
        aria-label={`Copy link for ${row.giver}`}
        data-url={row.url}
        onClick={async () => {
          await navigator.clipboard.writeText(row.url!).catch(() => {});
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      >
        {copied ? "Copied" : "Copy link"}
      </Button>
      <a className={buttonVariants({ size: "xs", variant: "secondary" })} href={wa} target="_blank" rel="noopener noreferrer" aria-label={`Share ${row.giver}'s link on WhatsApp`}>
        WhatsApp
      </a>
      <Button
        size="xs"
        variant="ghost"
        className="text-ink-2 hover:text-ink"
        aria-label={`Reissue link for ${row.giver}`}
        onClick={async () => {
          if (!confirm(`Reissue ${row.giver}'s link? The old link stops working.`)) return;
          const r = await reissueLink(groupId, drawId, row.giverId);
          if (!r.ok) onError(r.error);
        }}
      >
        Reissue
      </Button>
    </div>
  );
}

function SwapDialog({ groupId, draw }: { groupId: string; draw: DrawData }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const options = draw.rows.flatMap((r) => r.assignments.map((a) => ({ id: a.id, label: `${r.giver} → ${a.receiver}` })));
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="secondary" />}>Swap</DialogTrigger>
      <DialogContent>
        <form
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            setError(null);
            const r = await swapAssignments(groupId, draw.id, String(fd.get("a1")), String(fd.get("a2")));
            if (!r.ok) return setError(r.error);
            setError(null);
            setOpen(false);
          }}
        >
          <DialogHeader>
            <DialogTitle>Swap two receivers</DialogTitle>
            <DialogDescription>The two givers exchange receivers. Every rule is checked before saving.</DialogDescription>
          </DialogHeader>
          <FormError message={error} />
          {(["a1", "a2"] as const).map((k, i) => (
            <div key={k} className="grid gap-2">
              <Label htmlFor={k} className="text-[15px] font-medium">{i === 0 ? "First pairing" : "Second pairing"}</Label>
              <select id={k} name={k} className={selectClass} defaultValue={options[i]?.id}>
                {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
            </div>
          ))}
          <DialogFooter>
            <Button type="submit">Swap</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ConfirmDialog({
  trigger,
  title,
  description,
  confirm: confirmLabel,
  onConfirm,
  children,
  primary,
}: {
  primary?: boolean;
  trigger: string;
  title: string;
  description: string;
  confirm: string;
  onConfirm: () => Promise<ActionResult<unknown>>;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant={primary ? "default" : "secondary"} />}>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
        <FormError message={error} />
        <DialogFooter>
          <DialogClose render={<Button variant="ghost" />}>Keep it</DialogClose>
          <Button
            onClick={async () => {
              const r = await onConfirm();
              if (!r.ok) return setError(r.error);
              setOpen(false);
            }}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CancelDialog({ groupId, groupName, drawId }: { groupId: string; groupName: string; drawId: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="destructive" />}>Cancel draw</DialogTrigger>
      <DialogContent>
        <form
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const r = await cancelDraw(groupId, drawId, String(new FormData(e.currentTarget).get("confirm") ?? ""));
            if (!r.ok) return setError(r.error);
            setDone(true);
            setOpen(false);
          }}
        >
          <DialogHeader>
            <DialogTitle>Cancel this draw?</DialogTitle>
            <DialogDescription>Every private link stops working. Cancelled draws aren&apos;t used to avoid repeat pairings.</DialogDescription>
          </DialogHeader>
          <FormError message={error} />
          <FormNotice message={done ? "Cancelled." : null} />
          <Field id="confirm-cancel" name="confirm" label={`Type "${groupName}" to confirm`} autoComplete="off" />
          <DialogFooter>
            <Button type="submit" variant="destructive">Cancel draw</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
