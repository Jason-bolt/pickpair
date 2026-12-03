import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { accountSchema } from "@/lib/validation";
import { UserError } from "./errors";

export async function updateAccount(userId: string, input: unknown) {
  const data = accountSchema.parse(input);
  await db.update(user).set(data).where(eq(user.id, userId));
}

/** Hard delete; FKs cascade to groups, participants, draws, links and the audit log (§8.1). */
export async function deleteAccount(userId: string, confirm: unknown) {
  if (confirm !== "DELETE") throw new UserError("Type DELETE to confirm.", { confirm: "Type DELETE to confirm." });
  await db.delete(user).where(eq(user.id, userId));
}
