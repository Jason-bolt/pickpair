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
    <div className="grid gap-6">
      <div>
        <Link href={`/groups/${group.id}`} className="text-sm text-muted-foreground hover:underline">
          ← {group.name}
        </Link>
        <h1 className="text-2xl font-semibold">Import participants</h1>
      </div>
      <section className="grid gap-2 text-sm" aria-labelledby="fmt-h">
        <h2 id="fmt-h" className="font-medium">Format</h2>
        <p>
          A CSV file (comma, semicolon or tab separated) with a header row. Only <code>name</code> is required. Columns:{" "}
          <code>name</code>, <code>email</code>, <code>phone</code>, <code>household</code>, <code>exclude</code> (names
          this person must not draw, separated by <code>;</code>). Phone numbers without a <code>+</code> are read as{" "}
          {new Intl.DisplayNames(["en"], { type: "region" }).of(user.defaultCountry ?? "US")} numbers.
        </p>
        <pre className="overflow-x-auto rounded-md bg-muted p-3 text-xs">{EXAMPLE}</pre>
        <a href="/templates/participants.csv" download className="justify-self-start underline">
          Download template
        </a>
      </section>
      {draw?.status === "locked" ? (
        <p role="note" className="rounded-md bg-muted p-3 text-sm">{ROSTER_LOCKED}</p>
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
