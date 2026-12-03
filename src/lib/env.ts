import "server-only";
import { z } from "zod";

const optional = z.preprocess((v) => (v === "" ? undefined : v), z.string().optional());

const schema = z.object({
  DATABASE_URL: z.string().url(),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.string().url(),
  GOOGLE_CLIENT_ID: optional,
  GOOGLE_CLIENT_SECRET: optional,
  RESEND_API_KEY: optional,
  RESEND_INBOUND_API_KEY: optional,
  RESEND_WEBHOOK_SECRET: optional,
  INBOUND_FORWARD_TO: optional,
  EMAIL_FROM: z.string().default("PickPair <no-reply@localhost>"),
  NEXT_PUBLIC_APP_NAME: z.string().default("PickPair"),
  NEXT_PUBLIC_APP_URL: z.string().url(),
  APP_DOMAIN: z.string().default("localhost"),
});

export const env = schema
  .superRefine((e, ctx) => {
    // Without a key, verification and reset emails are only stored for /dev/last-email, so nobody could sign up.
    if (process.env.VERCEL_ENV === "production" && !e.RESEND_API_KEY)
      ctx.addIssue({ code: "custom", path: ["RESEND_API_KEY"], message: "required in production" });
  })
  .parse(process.env);
export const googleEnabled = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
