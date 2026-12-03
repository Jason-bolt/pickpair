import { z } from "zod";
import { isCountry } from "@/lib/countries";

/** Trim and collapse internal whitespace (§6 participant names). */
export const collapse = (s: string) => s.trim().replace(/\s+/g, " ");

const country = z
  .string()
  .trim()
  .toUpperCase()
  .refine(isCountry, "Pick a country");

export const personName = z.string().transform(collapse).pipe(z.string().min(1, "Required").max(60, "60 characters max"));

export const password = z.string().min(10, "At least 10 characters").max(128, "128 characters max");

export const signupSchema = z.object({
  name: personName,
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(254),
  password,
  defaultCountry: country,
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(1, "Required"),
});

export const accountSchema = z.object({ name: personName, defaultCountry: country });
