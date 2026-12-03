import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { requireGroupOwner } from "@/lib/session";
import { listParticipants } from "@/lib/services/participants";
import { currentDraw, ROSTER_LOCKED } from "@/lib/services/draw-state";
import { ImportWizard } from "./import-wizard";

export const metadata: Metadata = { title: "Import participants" };

const EXAMPLE = `name,email,phone,household,exclude
Ama Mensah,ama@example.com,+233241234567,Mensah,
Kofi Mensah,kofi@example.com,0201234567,Mensah,
Jane Doe,jane@example.com,+447700900123,,John Smith
John Smith,,+14155550123,,Jane Doe;Ama Mensah`;

export default async function ImportPage({ params }: PageProps<"/groups/[groupId]/import">) {
  const { groupId } = await params;
  const { user, group } = await requireGroupOwner(groupId);
  const [existing, draw] = await Promise.all([listParticipants(group.id), db.transaction((tx) => currentDraw(tx, group.id))]);
  return (
    <div className="grid gap-8">
      <div className="grid gap-4">
        <Link href={`/groups/${group.id}`} className="text-link justify-self-start text-[15px]">
          {group.name}
        </Link>
        <h1 className="title-1">Import people</h1>
      </div>
      <section className="grid gap-3 rounded-[18px] bg-white p-6 text-[15px] sm:p-8" aria-labelledby="fmt-h">
        <h2 id="fmt-h" className="text-[21px] font-semibold">Format</h2>
        <p className="max-w-[70ch] text-ink-2">
          A CSV file (comma, semicolon or tab separated) with a header row. Only <code>name</code> is required. Columns:{" "}
          <code>name</code>, <code>email</code>, <code>phone</code>, <code>household</code>, <code>exclude</code> (names
          this person must not draw, separated by <code>;</code>). Phone numbers without a <code>+</code> are read as{" "}
          {new Intl.DisplayNames(["en"], { type: "region" }).of(user.defaultCountry ?? "US")} numbers.
        </p>
        <pre className="overflow-x-auto rounded-xl bg-band p-4 font-mono text-[13px] leading-relaxed">{EXAMPLE}</pre>
        <a href="/templates/participants.csv" download className="text-link justify-self-start">
          Download template
        </a>
      </section>
      {draw?.status === "locked" ? (
        <p role="note" className="rounded-xl bg-white px-4 py-3 text-[15px]">{ROSTER_LOCKED}</p>
      ) : (
        <ImportWizard
          groupId={group.id}
          country={user.defaultCountry ?? "US"}
          hasDraft={draw?.status === "draft"}
          existing={existing.map((p) => ({ name: p.name, email: p.email, phoneE164: p.phoneE164, isAdmin: p.isAdmin }))}
        />
      )}
    </div>
  );
}
