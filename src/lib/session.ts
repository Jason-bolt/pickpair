import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getOwnedGroup } from "@/lib/services/groups";
import { NotFoundError } from "@/lib/services/errors";

export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

/** Signed-in, verified admin. Redirects otherwise. */
export async function requireUser() {
  const s = await getSession();
  if (!s) redirect("/login");
  if (!s.user.emailVerified) redirect("/verify-email");
  return s.user;
}

/**
 * Log-in and sign-up pages: a signed-in, verified user goes straight to the dashboard.
 * Unverified sessions stay, so someone who signed up with a mistyped email can start over.
 */
export async function redirectIfSignedIn() {
  // A failed lookup (database hiccup) still shows the form; redirect() must stay outside the try.
  const s = await getSession().catch(() => null);
  if (s?.user.emailVerified) redirect("/dashboard");
}

/** The group, if the session user owns it; 404 otherwise (§5). */
export async function requireGroupOwner(groupId: string) {
  const user = await requireUser();
  try {
    return { user, group: await getOwnedGroup(user.id, groupId) };
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
}
