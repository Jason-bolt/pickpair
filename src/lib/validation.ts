import { z } from "zod";
import { isCountry } from "@/lib/countries";
import { toE164 } from "@/lib/phone";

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

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `${max} characters max`)
    .transform((s) => (s === "" ? null : s))
    .nullish()
    .transform((s) => s ?? null);

const CURRENCIES = new Set(Intl.supportedValuesOf("currency"));

export const groupSchema = z
  .object({
    name: z.string().trim().min(1, "Required").max(60, "60 characters max"),
    occasion: optionalText(60),
    notes: optionalText(500),
    budgetAmount: z
      .string()
      .trim()
      .regex(/^$|^\d+(\.\d{1,2})?$/, "Enter an amount like 25 or 25.50")
      .nullish(),
    budgetCurrency: z
      .string()
      .trim()
      .toUpperCase()
      .refine((c) => c === "" || CURRENCIES.has(c), "Unknown currency")
      .nullish(),
    exchangeDate: z
      .string()
      .trim()
      .regex(/^$|^\d{4}-\d{2}-\d{2}$/, "Use a date")
      .refine((d) => d === "" || !Number.isNaN(Date.parse(`${d}T00:00:00Z`)), "Use a real date")
      .nullish(),
  })
  .transform((g, ctx) => {
    const amount = g.budgetAmount ? Number(g.budgetAmount) : null;
    if (amount !== null && amount > 1_000_000_000) {
      ctx.addIssue({ code: "custom", path: ["budgetAmount"], message: "1,000,000,000 max" });
    }
    const currency = g.budgetCurrency || null;
    if (amount !== null && !currency) {
      ctx.addIssue({ code: "custom", path: ["budgetCurrency"], message: "Pick a currency" });
    }
    return {
      name: g.name,
      occasion: g.occasion,
      notes: g.notes,
      budgetMinor: amount === null ? null : Math.round(amount * 100),
      budgetCurrency: amount === null ? null : currency,
      exchangeDate: g.exchangeDate || null,
    };
  });
export type GroupInput = z.input<typeof groupSchema>;

/** Name key for case-insensitive uniqueness (§6, §14). */
export const nameKey = (name: string) => collapse(name).toLowerCase();

export const householdSchema = z
  .string()
  .trim()
  .max(40, "40 characters max")
  .transform((s) => (s === "" ? null : s.toLowerCase()))
  .nullish()
  .transform((s) => s ?? null);

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "254 characters max")
  .pipe(z.union([z.literal(""), z.email("Invalid email")]))
  .transform((s) => (s === "" ? null : s))
  .nullish()
  .transform((s) => s ?? null);

/** Participant fields. `country` is the admin's default country, used for local phone numbers. */
export const participantSchema = (country: string) =>
  z.object({
    name: personName,
    email: emailSchema,
    phone: z
      .string()
      .trim()
      .nullish()
      .transform((s, ctx) => {
        if (!s) return null;
        const e164 = toE164(s, country);
        if (!e164) {
          ctx.addIssue({ code: "custom", message: "Invalid phone number" });
          return z.NEVER;
        }
        return e164;
      }),
    household: householdSchema,
  });
export type ParticipantInput = z.input<ReturnType<typeof participantSchema>>;

export const maxGifts = (eligible: number) => Math.max(1, Math.min(10, eligible - 1));

export const drawSettingsSchema = (eligible: number) =>
  z
    .object({
      giftsPerPerson: z.coerce
        .number()
        .int("Whole number")
        .min(1, "At least 1")
        .max(maxGifts(eligible), `At most ${maxGifts(eligible)} for ${eligible} participants`),
      avoidRepeats: z.boolean(),
      noSwaps: z.boolean(),
      singleChain: z.boolean(),
    })
    .refine((s) => !s.singleChain || s.giftsPerPerson === 1, {
      path: ["singleChain"],
      message: "Single chain is only available when each person gives 1 gift",
    });

export const exclusionSchema = z.object({
  giverId: z.uuid("Pick a giver"),
  receiverId: z.uuid("Pick a receiver"),
  mutual: z.boolean(),
});
