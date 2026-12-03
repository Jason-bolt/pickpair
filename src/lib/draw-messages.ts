import type { DrawFailure } from "@/lib/services/draws";

const list = (names: string[]) => {
  const shown = names.slice(0, 10).join(", ");
  return names.length > 10 ? `${shown} and ${names.length - 10} more` : shown;
};

/** Human explanation of an engine failure (§10.6). `name` maps participant ids to names. */
export function failureMessage(f: DrawFailure, N: number, name: (id: string) => string): string {
  switch (f.code) {
    case "TOO_FEW":
      return `Not enough participants for ${N} gift${N === 1 ? "" : "s"} each. Add people or lower "Gifts per person".`;
    case "SWAP_RULE_UNSATISFIED":
      return 'No draw satisfies "No direct swaps" with these rules. Turn it off or relax some rules.';
    case "CHAIN_NOT_FOUND":
      return 'Couldn\'t find a single chain through everyone. Turn off "Single chain" and try again.';
    case "TIMEOUT":
      return "Try again, or relax some rules.";
    case "INFEASIBLE": {
      if (f.degree) {
        const who = name(f.degree.id);
        return f.degree.side === "giver"
          ? `${who} can only give to ${f.degree.count} ${f.degree.count === 1 ? "person" : "people"} but needs ${N}. Remove a household or exclusion involving them, or add more participants.`
          : `${who} can only receive from ${f.degree.count} ${f.degree.count === 1 ? "person" : "people"} but needs ${N}. Remove a household or exclusion involving them, or add more participants.`;
      }
      const byName = (a: string, b: string) => a.localeCompare(b);
      const S = (f.blockingGivers ?? []).map(name).sort(byName);
      const R = (f.reachableReceivers ?? []).map(name).sort(byName);
      return `${list(S)} can only give to ${list(R)} (${R.length} ${R.length === 1 ? "person" : "people"}), which isn't enough for ${N * S.length} gifts. Remove a household or exclusion involving these people, or add more participants.`;
    }
  }
}
