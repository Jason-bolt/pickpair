import { getCountries } from "libphonenumber-js";

export const COUNTRY_CODES = getCountries() as string[];
const countrySet = new Set(COUNTRY_CODES);

export function isCountry(code: string): boolean {
  return countrySet.has(code);
}

export function countryOptions(): { code: string; name: string }[] {
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  return COUNTRY_CODES.map((code) => ({ code, name: names.of(code) ?? code })).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
}

/** Currency used by default for an admin's country (falls back to USD). */
export function currencyForCountry(country: string): string {
  // Intl doesn't expose a region's currency, so use a small table.
  return REGION_CURRENCY[country] ?? (EURO.has(country) ? "EUR" : "USD");
}

const EURO = new Set([
  "AT", "BE", "HR", "CY", "EE", "FI", "FR", "DE", "GR", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PT", "SK", "SI", "ES",
]);
// shortcut: hand-picked map for common regions, extend when users ask for more.
const REGION_CURRENCY: Record<string, string> = {
  US: "USD", GB: "GBP", GH: "GHS", NG: "NGN", KE: "KES", ZA: "ZAR", CA: "CAD", AU: "AUD", NZ: "NZD", IN: "INR",
  JP: "JPY", CN: "CNY", BR: "BRL", MX: "MXN", CH: "CHF", SE: "SEK", NO: "NOK", DK: "DKK", PL: "PLN", UG: "UGX",
  TZ: "TZS", RW: "RWF", EG: "EGP", MA: "MAD", AE: "AED", SA: "SAR", SG: "SGD", PH: "PHP", IE: "EUR",
};
