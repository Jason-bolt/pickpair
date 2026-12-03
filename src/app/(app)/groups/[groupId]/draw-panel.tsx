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
  names,
  preflight,
  draw,
}: {
  groupId: string;
  groupName: string;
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
    <div role="alert" className="grid gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm">
      <p className="font-medium text-destructive">This draw isn&apos;t possible</p>
      <p>{failure}</p>
      <Link className="justify-self-start underline" href={`/groups/${groupId}?tab=rules`}>
        Go to the Rules tab
      </Link>
    </div>
  );

  if (!draw) {
    return (
      <div className="grid gap-4">
        <dl className="grid max-w-md grid-cols-[1fr_auto] gap-x-6 gap-y-1 rounded-lg border p-4 text-sm">
          <dt>Eligible participants</dt>
          <dd className="font-medium">{preflight.eligible}</dd>
          <dt>Gifts per person</dt>
          <dd className="font-medium">{preflight.N}</dd>
          <dt>Exclusion rules</dt>
          <dd className="font-medium">{preflight.rules}</dd>
          <dt>Households</dt>
          <dd className="font-medium">{preflight.households}</dd>
          <dt>Avoid repeating recent pairings</dt>
          <dd className="font-medium">{preflight.avoidRepeats ? "On" : "Off"}</dd>
        </dl>
        <FormError message={error} />
        {failurePanel}
        <Button className="justify-self-start" disabled={pending} onClick={() => run(() => createDraw(groupId))}>
          {pending ? "Drawing…" : "Draw names"}
        </Button>
      </div>
    );
  }

  const locked = draw.status === "locked";
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={locked ? "default" : "secondary"}>{locked ? "Locked" : "Draft"}</Badge>
        <span className="text-sm text-muted-foreground">
          {locked ? "Share each person's private link." : "Only you can see this draft. Lock it to create links."}
        </span>
      </div>
      {draw.relaxed > 0 && (
        <p role="status" className="rounded-md bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          {draw.relaxed === 1
            ? "Pairings from your oldest previous draw were allowed so this draw could work."
            : `Pairings from your ${draw.relaxed} oldest previous draws were allowed so this draw could work.`}
        </p>
      )}
      <FormError message={error} />
      {failurePanel}
      <PairingTable groupId={groupId} groupName={groupName} draw={draw} onError={setError} />
      {!locked ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" disabled={pending} onClick={() => run(() => redraw(groupId, draw.id), draw.N)}>
            Redraw
          </Button>
          <span className="text-sm text-muted-foreground">Redraws so far: {draw.redrawCount}</span>
          <SwapDialog groupId={groupId} draw={draw} />
          <Button variant="ghost" disabled={pending} onClick={() => confirm("Discard this draft?") && run(() => discardDraft(groupId, draw.id))}>
            Discard
          </Button>
          <ConfirmDialog
            trigger="Lock & create links"
            title="Lock this draw?"
            description="Pairings can't be changed after locking. Each participant gets a private link. You can still cancel the draw later."
            confirm="Lock & create links"
            onConfirm={() => lockDraw(groupId, draw.id)}
          />
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <a className={buttonVariants({ variant: "outline" })} href={`/groups/${groupId}/draws/${draw.id}/export.csv`}>
            Export CSV
          </a>
          <Link className={buttonVariants({ variant: "outline" })} href={`/groups/${groupId}/draws/${draw.id}/print`}>
            Print
          </Link>
          <ConfirmDialog
            trigger="Start a new draw"
            title="Start a new draw?"
            description="This draw is archived and its links stop working. Its pairings are avoided in the next draw when repeat avoidance is on."
            confirm="Start a new draw"
            onConfirm={() => startNewDraw(groupId, draw.id)}
          />
          <CancelDialog groupId={groupId} groupName={groupName} drawId={draw.id} />
        </div>
      )}
    </div>
  );
}

function PairingTable({ groupId, groupName, draw, onError }: { groupId: string; groupName: string; draw: DrawData; onError: (e: string) => void }) {
  const locked = draw.status === "locked";
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full min-w-[36rem] text-sm">
        <caption className="sr-only">Pairings</caption>
        <thead className="bg-muted/50 text-left">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">Giver</th>
            <th scope="col" className="px-3 py-2 font-medium">Gives to</th>
            {locked && (
              <th scope="col" className="px-3 py-2 font-medium">Private link</th>
            )}
          </tr>
        </thead>
        <tbody>
          {draw.rows.map((r) => (
            <tr key={r.giverId} className="border-t align-top" data-testid="pairing-row">
              <th scope="row" className="px-3 py-2 text-left font-normal">
                {r.giver} {r.isAdmin && <Badge variant="secondary">You</Badge>}
              </th>
              <td className="px-3 py-2">
                <Receivers names={r.assignments.map((a) => a.receiver).join(", ")} blur={r.isAdmin} />
              </td>
              {locked && (
                <td className="px-3 py-2">
                  <LinkActions groupId={groupId} groupName={groupName} drawId={draw.id} row={r} onError={onError} />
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
      <span aria-hidden className="blur-sm select-none">{names}</span>
      <Button size="xs" variant="outline" aria-label="Reveal mine: show who I give to" onClick={() => setShown(true)}>
        Reveal mine
      </Button>
    </span>
  );
}

function LinkActions({ groupId, groupName, drawId, row, onError }: { groupId: string; groupName: string; drawId: string; row: Row; onError: (e: string) => void }) {
  const [copied, setCopied] = useState(false);
  if (!row.url) return <span className="text-muted-foreground">No link</span>;
  const text = `Hi ${row.giver}! Your ${groupName} draw result is ready: ${row.url}`;
  const wa = `https://wa.me/${row.phone ? row.phone.replace(/^\+/, "") : ""}?text=${encodeURIComponent(text)}`;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {row.opened && <Badge variant="outline">Opened</Badge>}
      <Button
        size="xs"
        variant="outline"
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
      <a className={buttonVariants({ size: "xs", variant: "outline" })} href={wa} target="_blank" rel="noopener noreferrer" aria-label={`Share ${row.giver}'s link on WhatsApp`}>
        WhatsApp
      </a>
      <Button
        size="xs"
        variant="ghost"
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
      <DialogTrigger render={<Button variant="outline" />}>Swap</DialogTrigger>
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
            <div key={k} className="grid gap-1.5">
              <Label htmlFor={k}>{i === 0 ? "First pairing" : "Second pairing"}</Label>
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
}: {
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
      <DialogTrigger render={<Button variant="outline" />}>{trigger}</DialogTrigger>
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
