"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { runAction } from "@/lib/action";
import * as G from "@/lib/services/groups";
import * as P from "@/lib/services/participants";
import * as I from "@/lib/services/import";
import * as R from "@/lib/services/rules";

const refresh = (groupId: string) => revalidatePath(`/groups/${groupId}`);

export async function updateGroup(groupId: string, input: unknown) {
  const r = await runAction((uid) => G.updateGroup(uid, groupId, input));
  refresh(groupId);
  return r;
}

export async function deleteGroup(groupId: string, confirmName: string) {
  const r = await runAction((uid) => G.deleteGroup(uid, groupId, confirmName));
  if (r.ok) {
    revalidatePath("/dashboard");
    redirect("/dashboard");
  }
  return r;
}

export async function setAdminParticipates(groupId: string, on: boolean) {
  const r = await runAction((uid) => G.setAdminParticipates(uid, groupId, on));
  refresh(groupId);
  return r;
}

export async function addParticipant(groupId: string, input: unknown) {
  const r = await runAction((uid) => P.addParticipant(uid, groupId, input));
  refresh(groupId);
  return r;
}

export async function updateParticipant(groupId: string, participantId: string, input: unknown) {
  const r = await runAction((uid) => P.updateParticipant(uid, groupId, participantId, input));
  refresh(groupId);
  return r;
}

export async function removeParticipant(groupId: string, participantId: string) {
  const r = await runAction((uid) => P.removeParticipant(uid, groupId, participantId));
  refresh(groupId);
  return r;
}

export async function importParticipants(groupId: string, input: unknown) {
  const r = await runAction((uid) => I.importParticipants(uid, groupId, input));
  refresh(groupId);
  return r;
}

export async function addExclusion(groupId: string, input: unknown) {
  const r = await runAction((uid) => R.addExclusion(uid, groupId, input));
  refresh(groupId);
  return r;
}

export async function removeExclusion(groupId: string, input: unknown) {
  const r = await runAction((uid) => R.removeExclusion(uid, groupId, input));
  refresh(groupId);
  return r;
}

export async function updateDrawSettings(groupId: string, input: unknown) {
  const r = await runAction((uid) => R.updateDrawSettings(uid, groupId, input));
  refresh(groupId);
  return r;
}
