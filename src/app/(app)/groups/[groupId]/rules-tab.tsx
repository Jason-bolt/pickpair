import { db } from "@/db";
import type { groups } from "@/db/schema";
import { listParticipants } from "@/lib/services/participants";
import { listRules } from "@/lib/services/rules";
import { currentDraw } from "@/lib/services/draw-state";
import { maxGifts } from "@/lib/validation";
import { DrawSettingsForm, ExclusionsEditor } from "./rules-client";

export async function RulesTab({ group }: { group: typeof groups.$inferSelect }) {
  const [people, rules, draw] = await Promise.all([
    listParticipants(group.id),
    listRules(group.id),
    db.transaction((tx) => currentDraw(tx, group.id)),
  ]);
  const locked = draw?.status === "locked";
  const households = new Map<string, string[]>();
  for (const p of people) if (p.household) households.set(p.household, [...(households.get(p.household) ?? []), p.name]);

  return (
    <div className="grid gap-10">
      {locked && (
        <p role="note" className="rounded-md bg-muted p-2 text-sm">
          The draw is locked. Cancel or start a new draw to change the rules.
        </p>
      )}
      <section className="grid gap-3" aria-labelledby="hh-h">
        <h2 id="hh-h" className="text-lg font-medium">Households</h2>
        <p className="text-sm text-muted-foreground">
          People in the same household never draw each other. Set a household on the Participants tab.
        </p>
        {households.size === 0 ? (
          <p className="text-sm">No households yet.</p>
        ) : (
          <ul className="grid gap-2">
            {[...households].map(([label, names]) => (
              <li key={label} className="rounded-md border p-2 text-sm">
                <span className="font-medium">{label}</span>: {names.join(", ")}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="grid gap-3" aria-labelledby="ex-h">
        <h2 id="ex-h" className="text-lg font-medium">Exclusions</h2>
        <ExclusionsEditor
          groupId={group.id}
          locked={locked}
          rules={rules}
          people={people.map((p) => ({ id: p.id, name: p.name }))}
        />
      </section>
      <section className="grid gap-3" aria-labelledby="ds-h">
        <h2 id="ds-h" className="text-lg font-medium">Draw settings</h2>
        <DrawSettingsForm
          groupId={group.id}
          eligible={people.length}
          max={maxGifts(people.length)}
          initial={{
            giftsPerPerson: group.giftsPerPerson,
            avoidRepeats: group.avoidRepeats,
            noSwaps: group.noSwaps,
            singleChain: group.singleChain,
          }}
        />
      </section>
    </div>
  );
}
