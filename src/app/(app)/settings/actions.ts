"use server";

import { revalidatePath } from "next/cache";
import { runAction } from "@/lib/action";
import * as account from "@/lib/services/account";

export async function updateAccount(input: { name: string; defaultCountry: string }) {
  const r = await runAction((uid) => account.updateAccount(uid, input));
  revalidatePath("/", "layout");
  return r;
}

export async function deleteAccount(confirm: string) {
  return runAction((uid) => account.deleteAccount(uid, confirm));
}
