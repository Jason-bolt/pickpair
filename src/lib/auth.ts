import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { z } from "zod";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { sendEmail } from "@/lib/email";
import { isCountry } from "@/lib/countries";
import { env, googleEnabled } from "@/lib/env"; // validates env vars on first server use

const appName = env.NEXT_PUBLIC_APP_NAME;

export const auth = betterAuth({
  appName,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  advanced: { database: { generateId: "uuid" } },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    // Sessions are created before verification; requireUser() sends unverified users to /verify-email (DECISIONS.md).
    requireEmailVerification: false,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: `Reset your ${appName} password`,
        text: `Hi ${user.name},\n\nReset your password here:\n${url}\n\nIf you didn't ask for this, ignore this email.`,
        url,
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: `Verify your ${appName} email`,
        text: `Hi ${user.name},\n\nConfirm your email address:\n${url}`,
        url,
      });
    },
  },
  socialProviders: googleEnabled
    ? { google: { clientId: env.GOOGLE_CLIENT_ID!, clientSecret: env.GOOGLE_CLIENT_SECRET! } }
    : {},
  user: {
    additionalFields: {
      defaultCountry: {
        type: "string",
        required: false,
        defaultValue: "US",
        input: true,
        validator: { input: z.string().refine(isCountry, "Unknown country") },
      },
    },
  },
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
