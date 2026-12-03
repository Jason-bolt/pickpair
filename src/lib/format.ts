/** Formatting helpers (§3.1 O6: Intl, browser locale on the client; en on the server). */
export function formatBudget(minor: number | null, currency: string | null, locale?: string) {
  if (minor == null || !currency) return null;
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(minor / 100);
}

/** `date` column: no timezone, so format as UTC to avoid shifting the day. */
export function formatDate(date: string | null, locale?: string) {
  if (!date) return null;
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}

export const minorToAmount = (minor: number | null) => (minor == null ? "" : (minor / 100).toFixed(2));
