"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormError } from "@/components/form-bits";
import { checkRows, isValidRow, MAX_FILE_BYTES, parseCsv, splitExclude, type ImportRow } from "@/lib/csv";
import { nameKey } from "@/lib/validation";
import { importParticipants } from "../actions";

const COLS: (keyof ImportRow)[] = ["name", "email", "phone", "household", "exclude"];

export function ImportWizard({
  groupId,
  country,
  hasDraft,
  existing,
}: {
  groupId: string;
  country: string;
  hasDraft: boolean;
  existing: { name: string; email: string | null; phoneE164: string | null; isAdmin: boolean }[];
}) {
  const router = useRouter();
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [unknown, setUnknown] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"append" | "replace">("append");
  const [mutual, setMutual] = useState(true);
  const [pending, setPending] = useState(false);

  // Replace mode removes everyone but the admin's own row before importing.
  const against = useMemo(() => (mode === "append" ? existing : existing.filter((e) => e.isAdmin)), [mode, existing]);
  const checks = useMemo(() => (rows ? checkRows(rows, country, against) : []), [rows, country, against]);
  const valid = checks.filter(isValidRow).length;

  async function onFile(file: File | undefined) {
    setError(null);
    setRows(null);
    if (!file) return;
    if (!/\.(csv|txt)$/i.test(file.name)) return setError("Choose a .csv or .txt file.");
    if (file.size > MAX_FILE_BYTES) return setError("The file is larger than 1 MB.");
    const parsed = parseCsv(await file.text());
    if (!parsed.ok) return setError(parsed.error);
    if (parsed.rows.length === 0) return setError("The file has no rows.");
    setUnknown(parsed.unknownHeaders);
    setRows(parsed.rows);
  }

  async function onImport() {
    if (!rows) return;
    if (mode === "replace" && !confirm("Replace all participants? Everyone currently in the group (except you) will be removed.")) return;
    const keep = rows.filter((_, i) => isValidRow(checks[i]));
    // Drop exclusions that point at skipped rows (§8.4 step 7).
    const skippedKeys = new Set(rows.filter((_, i) => !isValidRow(checks[i])).map((r) => nameKey(r.name)));
    const payload = keep.map((r) => ({
      ...r,
      exclude: splitExclude(r.exclude).filter((x) => !skippedKeys.has(nameKey(x))).join(";"),
    }));
    setPending(true);
    const r = await importParticipants(groupId, { mode, mutual, skipped: rows.length - keep.length, rows: payload });
    setPending(false);
    if (!r.ok) return setError(r.error);
    router.push(`/groups/${groupId}?tab=participants${r.data.autoDiscarded ? "&notice=discarded" : ""}`);
  }

  return (
    <section className="grid gap-5 rounded-[18px] bg-white p-6 sm:p-8" aria-labelledby="upload-h">
      <h2 id="upload-h" className="text-[21px] font-semibold">Upload</h2>
      <div className="grid max-w-sm gap-2">
        <Label htmlFor="csv-file" className="text-[15px] font-medium">CSV file (max 1 MB)</Label>
        <Input id="csv-file" type="file" className="h-12 py-1.5 text-[15px]" accept=".csv,.txt,text/csv,text/plain" onChange={(e) => onFile(e.target.files?.[0])} />
      </div>
      <FormError message={error} />
      {hasDraft && <p className="text-[15px] text-ink-2">Importing will discard your draft draw.</p>}
      {rows && (
        <>
          {unknown.length > 0 && (
            <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-[15px] text-amber-900">
              Ignored columns: {unknown.join(", ")}
            </p>
          )}
          <fieldset className="grid gap-2">
            <legend className="pb-2 text-[15px] font-medium">Mode</legend>
            <label className="flex items-center gap-3">
              <input type="radio" name="mode" checked={mode === "append"} onChange={() => setMode("append")} /> Append to the
              current participants
            </label>
            <label className="flex items-center gap-3">
              <input type="radio" name="mode" checked={mode === "replace"} onChange={() => setMode("replace")} /> Replace all
              participants
            </label>
          </fieldset>
          <label className="flex items-center gap-3">
            <input type="checkbox" checked={mutual} onChange={(e) => setMutual(e.target.checked)} />
            Make exclusions mutual
          </label>
          <div className="-mx-6 overflow-x-auto border-y border-border sm:-mx-8">
            <table className="w-full min-w-[52rem] text-[15px]">
              <caption className="sr-only">Import preview</caption>
              <thead className="text-left text-[13px] text-ink-2">
                <tr>
                  <th scope="col" className="py-2.5 pr-2 pl-6 font-normal sm:pl-8">Status</th>
                  {COLS.map((c) => (
                    <th key={c} scope="col" className="px-2 py-2.5 font-normal capitalize">{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => {
                  const c = checks[i];
                  const status = !isValidRow(c) ? "Error" : Object.keys(c.warnings).length ? "Warning" : "OK";
                  return (
                    <tr key={i} className="border-t border-border align-top" data-testid="import-row">
                      <td className="py-3.5 pr-2 pl-6 text-[14px] sm:pl-8">
                        <span className={status === "Error" ? "font-medium text-destructive" : status === "Warning" ? "text-amber-700 dark:text-amber-400" : ""}>
                          {status}
                        </span>
                      </td>
                      {COLS.map((col) => {
                        const msg = c.errors[col] ?? c.warnings[col];
                        const id = `r${i}-${col}`;
                        return (
                          <td key={col} className="px-2 py-1.5">
                            <Input
                              id={id}
                              aria-label={`Row ${i + 1} ${col}`}
                              className="h-10 rounded-lg text-[15px]"
                              aria-invalid={c.errors[col] ? true : undefined}
                              aria-describedby={msg ? `${id}-msg` : undefined}
                              value={row[col]}
                              onChange={(e) => {
                                const v = e.target.value;
                                setRows((rs) => rs!.map((r, j) => (j === i ? { ...r, [col]: v } : r)));
                              }}
                            />
                            {msg && (
                              <p id={`${id}-msg`} className={c.errors[col] ? "pt-1 text-[13px] text-destructive" : "pt-1 text-[13px] text-amber-700"}>
                                {msg}
                              </p>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="lg" onClick={onImport} disabled={pending || valid === 0}>
              {pending ? "Importing…" : `Import ${valid} valid ${valid === 1 ? "row" : "rows"}`}
            </Button>
            <Button variant="secondary" size="lg" onClick={() => router.push(`/groups/${groupId}`)}>
              Cancel
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
