import "server-only";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/session";
import { NotFoundError, UserError } from "@/lib/services/errors";
import { fieldErrors } from "@/lib/zod-errors";

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

/** Shared server-action wrapper: session check, error mapping. Ownership is checked inside the service. */
export async function runAction<T>(
  fn: (userId: string) => Promise<T>,
): Promise<ActionResult<T>> {
  const user = await requireUser();
  try {
    return { ok: true, data: await fn(user.id) };
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    if (e instanceof UserError) return { ok: false, error: e.message, fieldErrors: e.fieldErrors };
    if (e instanceof z.ZodError) return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(e) };
    throw e;
  }
}
