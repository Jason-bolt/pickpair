import type { Metadata } from "next";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Your groups" };

export default async function DashboardPage() {
  await requireUser();
  return <h1 className="text-2xl font-semibold">Your groups</h1>;
}
