import { randomUUID } from "node:crypto";
import { db } from "@/db";
import { draws, user } from "@/db/schema";

export async function makeUser(name = "Admin", country = "GH") {
  const [u] = await db
    .insert(user)
    .values({ name, email: `${randomUUID()}@example.com`, emailVerified: true, defaultCountry: country })
    .returning();
  return u;
}

export async function insertDraw(groupId: string, status: "draft" | "locked" | "cancelled" | "archived") {
  const [d] = await db
    .insert(draws)
    .values({
      groupId,
      status,
      giftsPerPerson: 1,
      options: { avoidRepeats: true, noSwaps: false, singleChain: false },
      seed: new Uint8Array(32),
      engineVersion: "1",
      inputsHash: "x",
      method: "rejection",
      lockedAt: status === "draft" ? null : new Date(),
    })
    .returning();
  return d;
}
