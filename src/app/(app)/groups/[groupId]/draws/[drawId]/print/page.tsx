import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { requireGroupOwner } from "@/lib/session";
import { drawView, getDraw } from "@/lib/services/draws";
import { NotFoundError } from "@/lib/services/errors";
import { formatBudget, formatDate } from "@/lib/format";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Print pairings" };

export default async function PrintPage({ params }: PageProps<"/groups/[groupId]/draws/[drawId]/print">) {
  const { groupId, drawId } = await params;
  const { group } = await requireGroupOwner(groupId);
  const draw = await getDraw(db, group.id, drawId).catch((e) => {
    if (e instanceof NotFoundError) notFound();
    throw e;
  });
  if (draw.status !== "locked") notFound();
  const { rows } = await drawView(group.id, draw);
  const budget = formatBudget(group.budgetMinor, group.budgetCurrency, "en");
  return (
    <div className="grid gap-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="title-2">{group.name}: pairings</h1>
          <p className="text-[15px] text-ink-2">
            {[group.occasion, budget && `Budget ${budget}`, formatDate(group.exchangeDate, "en"), `Locked ${draw.lockedAt!.toISOString().slice(0, 10)}`]
              .filter(Boolean)
              .join(", ")}
          </p>
        </div>
        <PrintButton />
      </div>
      <table className="w-full border-collapse rounded-[18px] bg-white text-[15px] print:bg-transparent">
        <thead>
          <tr className="border-b text-left">
            <th scope="col" className="py-1.5 pr-4">Giver</th>
            <th scope="col" className="py-1.5">Gives to</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.giver.id} className="border-b break-inside-avoid">
              <td className="py-1.5 pr-4">{r.giver.name}</td>
              <td className="py-1.5">{r.assignments.map((a) => a.receiver.name).join(", ")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
