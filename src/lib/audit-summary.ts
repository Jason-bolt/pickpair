type P = Record<string, unknown>;
const s = (v: unknown) => (typeof v === "string" ? v : "");

/** Human-readable line for an audit entry (§8.8). */
export function summarize(action: string, p: P): string {
  switch (action) {
    case "group.created": return `Created the group "${s(p.name)}"`;
    case "group.updated": return "Updated group details";
    case "participant.added": return p.isAdmin ? `Added themself (${s(p.name)}) to the draw` : `Added ${s(p.name)}`;
    case "participant.updated": return `Edited ${s(p.name)}${Array.isArray(p.fields) ? ` (${(p.fields as string[]).join(", ")})` : ""}`;
    case "participant.removed": return p.isAdmin ? "Removed themself from the draw" : `Removed ${s(p.name)}`;
    case "participants.imported": return `Imported ${p.imported} participants (${p.skipped ?? 0} skipped, ${p.exclusions ?? 0} exclusions, mode: ${s(p.mode)})`;
    case "rule.added": return `Added rule: ${s(p.giver)} must not draw ${s(p.receiver)}${p.mutual ? " (mutual)" : ""}`;
    case "rule.removed": return `Removed rule: ${s(p.giver)} ✕ ${s(p.receiver)}${p.mutual ? " (mutual)" : ""}`;
    case "settings.updated": return "Changed draw settings";
    case "draw.created": return "Drew names (draft)";
    case "draw.redrawn": return `Redrew names (redraw ${p.redrawCount})`;
    case "draw.swapped": return `Swapped receivers of ${s(p.giver1)} and ${s(p.giver2)}`;
    case "draw.discarded": return "Discarded the draft draw";
    case "draw.auto_discarded": return "Draft draw discarded because the roster or rules changed";
    case "draw.locked": return "Locked the draw and created reveal links";
    case "draw.cancelled": return "Cancelled the draw and revoked its links";
    case "draw.archived": return "Started a new draw (previous draw archived)";
    case "link.revoked": return `Revoked the link for ${s(p.name)}`;
    case "link.reissued": return `Reissued the link for ${s(p.name)}`;
    default: return action;
  }
}
