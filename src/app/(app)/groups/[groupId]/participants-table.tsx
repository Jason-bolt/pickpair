"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormError, FormNotice } from "@/components/form-bits";
import { participantSchema } from "@/lib/validation";
import { fieldErrors } from "@/lib/zod-errors";
import { addParticipant, removeParticipant, setAdminParticipates, updateParticipant } from "./actions";

type Row = { id: string | null; key: string; name: string; email: string; phone: string; household: string; isAdmin: boolean };
type Fields = "name" | "email" | "phone" | "household";
const FIELDS: { f: Fields; label: string; type?: string }[] = [
  { f: "name", label: "Name" },
  { f: "email", label: "Email", type: "email" },
  { f: "phone", label: "Phone", type: "tel" },
  { f: "household", label: "Household" },
];

export const AUTO_DISCARD_NOTICE = "Your draft draw was discarded because the roster changed. Draw again when ready.";

export function ParticipantsTable({
  groupId,
  defaultCountry,
  locked,
  adminParticipates,
  initial,
  initialNotice,
}: {
  groupId: string;
  defaultCountry: string;
  locked: boolean;
  adminParticipates: boolean;
  initial: Omit<Row, "key">[];
  initialNotice?: boolean;
}) {
  const [rows, setRows] = useState<Row[]>(() => initial.map((r) => ({ ...r, key: r.id! })));
  // Last server-confirmed values per participant id.
  const saved = useRef<Record<string, Row>>(Object.fromEntries(initial.map((r) => [r.id!, { ...r, key: r.id! }])));
  const [errors, setErrors] = useState<Record<string, Record<string, string>>>({});
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(initialNotice ? AUTO_DISCARD_NOTICE : null);
  const [error, setError] = useState<string | null>(null);
  const schema = useMemo(() => participantSchema(defaultCountry), [defaultCountry]);

  // Duplicate email/phone are warnings, not errors (§6).
  const dupes = useMemo(() => {
    const seen = (f: "email" | "phone") => {
      const c = new Map<string, number>();
      for (const r of rows) if (r[f]) c.set(r[f].toLowerCase(), (c.get(r[f].toLowerCase()) ?? 0) + 1);
      return c;
    };
    return { email: seen("email"), phone: seen("phone") };
  }, [rows]);

  const setField = (key: string, f: Fields, v: string) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, [f]: v } : r)));

  function handle(r: { ok: true; data: { autoDiscarded?: boolean } | undefined } | { ok: false; error: string; fieldErrors?: Record<string, string> }, key: string) {
    if (!r.ok) {
      setErrors((e) => ({ ...e, [key]: r.fieldErrors && Object.keys(r.fieldErrors).length ? r.fieldErrors : { _: r.error } }));
      return false;
    }
    setErrors((e) => ({ ...e, [key]: {} }));
    if (r.data?.autoDiscarded) setNotice(AUTO_DISCARD_NOTICE);
    return true;
  }

  // Latest rows for async saves; avoids stale closures when the user keeps typing during a save.
  const rowsRef = useRef(rows);
  useEffect(() => {
    rowsRef.current = rows;
  }, [rows]);
  const inFlight = useRef(new Map<string, boolean>()); // key -> resave requested

  async function save(key: string) {
    if (inFlight.current.has(key)) return void inFlight.current.set(key, true);
    const row = rowsRef.current.find((r) => r.key === key);
    if (!row) return;
    const prev = row.id ? saved.current[row.id] : null;
    if (prev && FIELDS.every(({ f }) => prev[f] === row[f])) return;
    if (!row.id && !row.name.trim()) return; // new row: wait for a name
    const input = { name: row.name, email: row.email, phone: row.phone, household: row.household };
    const parsed = schema.safeParse(input);
    if (!parsed.success) return setErrors((e) => ({ ...e, [key]: fieldErrors(parsed.error) }));
    inFlight.current.set(key, false);
    const r = row.id ? await updateParticipant(groupId, row.id, input) : await addParticipant(groupId, input);
    const resave = inFlight.current.get(key);
    inFlight.current.delete(key);
    if (!handle(r, key) || !r.ok) return;
    const p = r.data.participant;
    const server: Row = { id: p.id, key, name: p.name, email: p.email ?? "", phone: p.phoneE164 ?? "", household: p.household ?? "", isAdmin: p.isAdmin };
    // Take the normalised server value only for fields the user hasn't changed since this save started.
    const current = rowsRef.current.find((x) => x.key === key) ?? row;
    const merged: Row = { ...current, id: p.id, isAdmin: p.isAdmin };
    for (const { f } of FIELDS) if (current[f] === input[f]) merged[f] = server[f];
    rowsRef.current = rowsRef.current.map((x) => (x.key === key ? merged : x));
    setRows(rowsRef.current);
    saved.current[p.id] = server;
    if (resave || FIELDS.some(({ f }) => merged[f] !== server[f])) await save(key);
  }

  async function remove(row: Row) {
    if (!row.id) return setRows((rs) => rs.filter((x) => x.key !== row.key));
    if (!confirm(`Remove ${row.name}?`)) return;
    const r = await removeParticipant(groupId, row.id);
    if (handle(r, row.key)) setRows((rs) => rs.filter((x) => x.key !== row.key));
  }

  return (
    <div className="grid gap-3">
      <FormNotice message={notice} />
      <FormError message={error} />
      {locked && (
        <p role="note" className="rounded-md bg-muted p-2 text-sm">
          The draw is locked. Cancel or start a new draw to change the roster. You can still edit names and contact details.
        </p>
      )}
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4"
          defaultChecked={adminParticipates}
          disabled={locked}
          onChange={async (e) => {
            const on = e.currentTarget.checked;
            const r = await setAdminParticipates(groupId, on);
            if (!r.ok) {
              setError(r.error);
              e.target.checked = !on;
            } else {
              setError(null);
              // The table is keyed on adminParticipates, so it remounts with the admin row added or removed.
              router.replace(`/groups/${groupId}?tab=participants${r.data.autoDiscarded ? "&notice=discarded" : ""}`);
              router.refresh();
            }
          }}
        />
        Include me in the draw
      </label>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[44rem] text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              {FIELDS.map(({ f, label }) => (
                <th key={f} scope="col" className="px-2 py-2 font-medium">
                  {label}
                </th>
              ))}
              <th scope="col" className="px-2 py-2">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => {
              const errs = errors[row.key] ?? {};
              return (
                <tr key={row.key} className="border-t align-top" data-testid="participant-row">
                  {FIELDS.map(({ f, label, type }) => {
                    const id = `p-${i}-${f}`;
                    const warn =
                      (f === "email" || f === "phone") && row[f] && (dupes[f].get(row[f].toLowerCase()) ?? 0) > 1
                        ? `Duplicate ${f}`
                        : null;
                    const msg = errs[f] ?? warn;
                    return (
                      <td key={f} className="px-2 py-1.5">
                        <div className="flex items-center gap-1">
                          <Input
                            id={id}
                            type={type ?? "text"}
                            aria-label={`${label}${row.name ? ` for ${row.name}` : ""}`}
                            aria-invalid={errs[f] ? true : undefined}
                            aria-describedby={msg ? `${id}-msg` : undefined}
                            value={row[f]}
                            disabled={locked && (f === "household" || !row.id)}
                            onChange={(e) => setField(row.key, f, e.target.value)}
                            onBlur={() => save(row.key)}
                          />
                          {f === "name" && row.isAdmin && <Badge variant="secondary">You</Badge>}
                        </div>
                        {msg && (
                          <p id={`${id}-msg`} className={errs[f] ? "pt-1 text-destructive" : "pt-1 text-amber-700 dark:text-amber-400"}>
                            {msg}
                          </p>
                        )}
                      </td>
                    );
                  })}
                  <td className="px-2 py-1.5">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={locked}
                      aria-label={`Remove ${row.name || "new row"}`}
                      onClick={() => remove(row)}
                    >
                      Remove
                    </Button>
                    {errs._ && <p className="pt-1 text-destructive">{errs._}</p>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Button
        variant="outline"
        className="justify-self-start"
        disabled={locked}
        onClick={() =>
          setRows((rs) => [...rs, { id: null, key: crypto.randomUUID(), name: "", email: "", phone: "", household: "", isAdmin: false }])
        }
      >
        Add row
      </Button>
    </div>
  );
}
