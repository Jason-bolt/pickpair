import { db } from "@/db";
import type { groups } from "@/db/schema";
import { listParticipants } from "@/lib/services/participants";
import { listRules } from "@/lib/services/rules";
import { currentDraw } from "@/lib/services/draw-state";
import { maxGifts } from "@/lib/validation";
import { Section } from "@/components/form-bits";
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
    <div className="grid gap-5">
      {locked && (
        <p role="note" className="rounded-xl bg-white px-4 py-3 text-[15px]">
          The draw is locked. Cancel it or start a new draw to change the rules.
        </p>
      )}
      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="Households" description="People in the same household never draw each other. Set households on the Participants tab.">
          {households.size === 0 ? (
            <p className="text-[15px] text-ink-2">No households yet.</p>
          ) : (
            <ul className="grid gap-3">
              {[...households].map(([label, names]) => (
                <li key={label} className="rounded-xl bg-band px-4 py-3">
                  <p className="text-[13px] text-ink-2 capitalize">{label}</p>
                  <p className="text-[15px]">{names.join(", ")}</p>
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Section title="Exclusions" description="One-off rules, like ex-partners or people who already swap gifts.">
          <ExclusionsEditor
            groupId={group.id}
            locked={locked}
            rules={rules}
            people={people.map((p) => ({ id: p.id, name: p.name }))}
          />
        </Section>
      </div>
      <Section title="Draw settings" description="Used for the next draw.">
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
      </Section>
    </div>
  );
}
