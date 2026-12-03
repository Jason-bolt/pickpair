"use server";

import { redirect } from "next/navigation";
import { runAction } from "@/lib/action";
import * as G from "@/lib/services/groups";

export async function createGroup(input: unknown) {
  const r = await runAction((uid) => G.createGroup(uid, input));
  if (r.ok) redirect(`/groups/${r.data.id}`);
  return r;
}
