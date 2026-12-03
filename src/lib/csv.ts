import Papa from "papaparse";
import { z } from "zod";
import { collapse, nameKey, participantSchema } from "@/lib/validation";

/** Shared by the import preview (browser) and importParticipants (server re-validation). */

export const KNOWN_HEADERS = ["name", "email", "phone", "household", "exclude"] as const;
export type ImportRow = { name: string; email: string; phone: string; household: string; exclude: string };
export type RowCheck = {
  errors: Partial<Record<keyof ImportRow, string>>;
  warnings: Partial<Record<keyof ImportRow, string>>;
};

export const MAX_FILE_BYTES = 1024 * 1024;

export type ParsedCsv =
  | { ok: true; rows: ImportRow[]; unknownHeaders: string[] }
  | { ok: false; error: string };

/** Parse CSV text: header row, delimiter auto-detected (comma, semicolon, tab), BOM stripped, empty lines skipped. */
export function parseCsv(text: string): ParsedCsv {
  const res = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ""), {
    header: true,
    skipEmptyLines: "greedy",
    delimitersToGuess: [",", ";", "\t"],
    transformHeader: (h) => h.trim().toLowerCase(),
  });
  const headers = res.meta.fields ?? [];
  if (!headers.includes("name")) return { ok: false, error: 'The file needs a "name" column in its first row.' };
  const unknownHeaders = headers.filter((h) => h && !(KNOWN_HEADERS as readonly string[]).includes(h));
  const rows = res.data.map((r) => ({
    name: (r.name ?? "").trim(),
    email: (r.email ?? "").trim(),
    phone: (r.phone ?? "").trim(),
    household: (r.household ?? "").trim(),
    exclude: (r.exclude ?? "").trim(),
  }));
  return { ok: true, rows, unknownHeaders };
}

export const splitExclude = (s: string) =>
  s
    .split(";")
    .map((x) => collapse(x))
    .filter(Boolean);

/**
 * Validate every row (§8.4 step 5). `existing` holds the group's current participants
 * (append mode) for duplicate-name and exclude lookups; pass [] for replace mode.
 */
export function checkRows(
  rows: ImportRow[],
  country: string,
  existing: { name: string; email: string | null; phoneE164: string | null }[],
): RowCheck[] {
  const schema = participantSchema(country);
  const parsed = rows.map((r) => schema.safeParse(r));
  const keyCount = new Map<string, number>();
  for (const r of rows) if (r.name.trim()) keyCount.set(nameKey(r.name), (keyCount.get(nameKey(r.name)) ?? 0) + 1);
  const existingKeys = new Set(existing.map((e) => nameKey(e.name)));
  const known = new Set([...keyCount.keys(), ...existingKeys]);

  // Duplicate contact details are warnings only.
  const emailCount = new Map<string, number>();
  const phoneCount = new Map<string, number>();
  const bump = (m: Map<string, number>, k: string | null | undefined) => k && m.set(k, (m.get(k) ?? 0) + 1);
  for (const e of existing) {
    bump(emailCount, e.email);
    bump(phoneCount, e.phoneE164);
  }
  for (const p of parsed) {
    if (p.success) {
      bump(emailCount, p.data.email);
      bump(phoneCount, p.data.phone);
    }
  }

  return rows.map((row, i) => {
    const errors: RowCheck["errors"] = {};
    const warnings: RowCheck["warnings"] = {};
    const p = parsed[i];
    if (!p.success) {
      for (const issue of p.error.issues) {
        const f = issue.path[0] as keyof ImportRow;
        errors[f] ??= f === "name" && !row.name.trim() ? "Name is required" : issue.message;
      }
    }
    const key = nameKey(row.name);
    if (row.name.trim() && !errors.name) {
      if ((keyCount.get(key) ?? 0) > 1) errors.name = "Duplicate name in this file";
      else if (existingKeys.has(key)) errors.name = "Already in the group";
    }
    for (const ex of splitExclude(row.exclude)) {
      const k = nameKey(ex);
      if (k === key) errors.exclude = "Can't exclude themself";
      else if (!known.has(k)) errors.exclude = `Unknown person: ${ex}`;
      if (errors.exclude) break;
    }
    if (p.success) {
      if (p.data.email && (emailCount.get(p.data.email) ?? 0) > 1) warnings.email = "Duplicate email";
      if (p.data.phone && (phoneCount.get(p.data.phone) ?? 0) > 1) warnings.phone = "Duplicate phone";
    }
    return { errors, warnings };
  });
}

export const isValidRow = (c: RowCheck) => Object.keys(c.errors).length === 0;

export const importSchema = z.object({
  mode: z.enum(["append", "replace"]),
  mutual: z.boolean(),
  skipped: z.number().int().min(0).max(100_000),
  rows: z
    .array(
      z.object({
        name: z.string().max(200),
        email: z.string().max(300),
        phone: z.string().max(100),
        household: z.string().max(100),
        exclude: z.string().max(10_000),
      }),
    )
    .min(1, "Nothing to import")
    .max(500, "A group can have at most 500 participants."),
});
export type ImportInput = z.infer<typeof importSchema>;
