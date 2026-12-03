import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";

/** Parse to E.164 using the admin's country when there is no "+" (§6). Returns null if invalid. */
export function toE164(raw: string, defaultCountry: string): string | null {
  const p = parsePhoneNumberFromString(raw.trim(), defaultCountry as CountryCode);
  return p && p.isValid() ? p.number : null;
}
