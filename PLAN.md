# PickPair: Build Specification

> **Version 2** · 2026-12-03 · Status: ready to build
> Product name: **PickPair**. Every user-facing string reads the name from `NEXT_PUBLIC_APP_NAME`, so renaming is a config change.

---

## 0. How to use this document (for the building agent)

- This document is the **source of truth**. If code and this spec disagree, the spec wins. If the spec is silent, choose the simplest behaviour consistent with §3 and record it in `DECISIONS.md` at the repo root.
- Build in the milestone order in §20. Do not start a milestone until the previous milestone's Definition of Done passes.
- **MUST**, **MUST NOT** and **SHOULD** are used in the RFC 2119 sense.
- Before writing framework code, read the installed docs (`node_modules/next/dist/docs/`, Better Auth, Drizzle, the Workflow SDK). Do not rely on remembered APIs.
- Each section ends with **Acceptance criteria (AC)**. They are what the tests in §19 check.

---

## 1. Product summary

A web app where an organizer (the **admin**) creates an account, then creates a **group**. They add **participants** by hand or by CSV and set **rules** about who must not draw whom (households, one-off exclusions). The app then runs a fair, random **draw**, where every participant gives to N others and receives from N others.

- **Free tier:** the admin sees all pairings and shares a private **reveal link** with each participant (copy or WhatsApp), or tells them in person.
- **Paid tier:** the app emails and/or texts each participant their reveal link. It is built in Phase 2 and enabled **only in Development and Preview** environments until the pre-production gates in §21 are cleared.

The first use case is gift exchanges (Secret Santa). The engine is written generically so other draw types can be added later (§22).

---

## 2. Glossary

| Term | Meaning |
|---|---|
| Admin | Account holder who owns a group. Phase 1 allows exactly one admin per group. |
| Participant | A person in a group. Has no account. May be the admin themself (`is_admin = true`). |
| Household | A label. Participants with the same household label (case-insensitive) never draw each other. |
| Exclusion | A one-way rule saying giver X must not draw receiver Y. "Mutual" means two rows. |
| N / gifts per person | Each participant gives to exactly N distinct others and receives from exactly N distinct others. |
| Draw | One execution of the engine for a group, with a lifecycle (§7.1). |
| Assignment | One giver→receiver edge inside a draw. |
| Reveal link | A private URL showing one participant their receiver(s) for one draw. |
| Current draw | The group's single draw whose status is `draft` or `locked`, if one exists. |

---

## 3. Locked decisions

These were decided with the product owner. **Do not change them.**

| # | Decision |
|---|---|
| D1 | The admin can toggle **include me in the draw** on or off. The admin **always sees every pairing**, including their own. |
| D2 | **Flexible 1-to-N**: the admin picks N. N=1 is classic Secret Santa. |
| D3 | Gift exchange first. The engine is generic. |
| D4 | Global from day one: international phone formats, multiple currencies, SMS routed by country. |
| D5 | A participant's **phone number and email are never shown to other participants**. Only the admin sees them, and they are used only for delivery. |
| D6 | Participants get a **private link** to a reveal page. They need no account. Messages contain the link, **never the pairing**. |
| D7 | The paid tier is a **per-draw fee** scaled by group size. |
| D8 | Next.js (App Router) + Postgres, deployed on Vercel. |

### 3.1 Defaults chosen for questions that v1 left open

These close the holes found in review. They may be revisited later, but the build follows them.

| # | Question | Default |
|---|---|---|
| O1 | Product name | `NEXT_PUBLIC_APP_NAME`, value `PickPair`. |
| O2 | Participant RSVP before the draw | **Not in Phase 1 or 2.** It is in the Phase 3 backlog. |
| O3 | Someone drops out after the draw is locked | The admin **cancels and redraws**. Automatic repair is in the Phase 3 backlog. |
| O4 | Group size limit | 2–500 participants for every tier. |
| O5 | Unlocking a locked draw | **Not allowed.** A locked draw can only be **cancelled** (revokes its links) or **archived** (replaced by a new draw). v1 offered "unlock", which allowed silent edits after links were shared. |
| O6 | UI language | English only. Dates, numbers and currency are formatted with `Intl` using the browser locale. |
| O7 | Max N | `min(10, participants − 1)`. |
| O8 | Yearly pass | Moved to Phase 3. Phase 2 sells per-draw delivery only. |
| O9 | PDF export | Not built. A print-friendly page is provided; the browser's "Save as PDF" covers it. |
| O10 | Google sign-in | Enabled only when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set. Email + password is always available. |

---

## 4. Scope by phase

| Phase | In scope | Environments |
|---|---|---|
| **1 – MVP (free)** | Auth, groups, participants (manual + CSV), households and exclusions, the include-me toggle, draw engine, draft→lock→cancel/archive lifecycle, manual swap, audit log, pairing table + CSV export + print page, reveal links + WhatsApp share, reveal page, account settings and deletion, legal pages | Production |
| **2 – Paid delivery** | Notification router (email + SMS), outbox sandbox, send workflow, delivery dashboard, resends, opt-outs, provider webhooks, pricing, Stripe + Paystack checkout, payment webhooks | Development + Preview only (feature flag) |
| **3 – Backlog** | §22 | — |

**Out of scope for everything:** native mobile apps, a participant account system, marketing email to participants, ads.

---

## 5. Roles and permissions

| Action | Anonymous | Admin (owner) | Participant (via reveal link) |
|---|---|---|---|
| Sign up / log in | ✅ | — | — |
| Create/read/update/delete own groups | ❌ | ✅ | ❌ |
| See all pairings | ❌ | ✅ | ❌ |
| See own receiver(s) | ❌ | ✅ (pairing table) | ✅ |
| See other participants' contact details | ❌ | ✅ | ❌ **never** |
| Opt out of messages | ❌ | — | ✅ |

**Every server action and route handler MUST:**
- load the session;
- check that the target group's `owner_id` equals the session user id;
- return 404 (not 403) when it does not, so the group's existence is not revealed.

---

## 6. Domain rules and validation limits

All validation lives in shared Zod schemas (`src/lib/validation.ts`) used by both client and server. **The server always re-validates.**

| Field | Rule |
|---|---|
| Group name | Trimmed, 1–60 chars |
| Occasion | Optional, ≤ 60 chars |
| Group notes | Optional, ≤ 500 chars, plain text, rendered escaped |
| Budget amount | Optional, decimal ≥ 0 and ≤ 1,000,000,000, 2 decimal places, stored as integer minor units |
| Budget currency | ISO 4217 code from `Intl.supportedValuesOf('currency')`. Required if an amount is set. |
| Exchange date | Optional, calendar date with no time or timezone (`date` column) |
| Groups per admin | ≤ 50 that are not deleted |
| Participant name | Trimmed, internal whitespace collapsed, 1–60 chars, **unique within the group** (case-insensitive) |
| Participant email | Optional, lowercased, must pass Zod `.email()`, ≤ 254 chars. Duplicates within a group are allowed but shown as a warning (families share inboxes). |
| Participant phone | Optional. Parsed with `libphonenumber-js` using the admin's default country when there is no `+`. Stored in E.164. Must be `isValid()`. Duplicates allowed with a warning. |
| Household | Optional, trimmed, 1–40 chars, compared case-insensitively |
| Participants per group | 2–500 |
| Exclusion | Giver ≠ receiver, both in the same group, no duplicate (giver, receiver) pair |
| N | Integer, 1 ≤ N ≤ min(10, eligible − 1), where eligible = participants in the draw |
| Admin default country | ISO 3166-1 alpha-2. Set at signup from the `x-vercel-ip-country` header, editable in settings. Falls back to `US`. |

**AC**
- Submitting any field outside these rules shows an inline error, and the server rejects the request with no write.
- Two participants named "ama mensah" and "Ama  Mensah" cannot coexist in one group.

---

## 7. State machines

### 7.1 Draw lifecycle

```
            draw()                 lock()
 (none) ───────────▶ draft ───────────────▶ locked ──── startNewDraw() ───▶ archived
                      │  ▲                     │
          redraw()    │  │                     │ cancel()
          swap()      └──┘                     ▼
                      │ discard()          cancelled
                      ▼
                  (deleted)
```

- **At most one current draw per group** (status `draft` or `locked`). This is enforced by a partial unique index (§14).
- **draft**
  - Visible only to the admin. No reveal links exist yet.
  - `redraw()` replaces the assignments, increments `redraw_count`, keeps the same draw row and writes an audit entry with the previous assignments' hash.
  - `discard()` deletes the draft row.
- **lock()**
  - Freezes the assignments and creates one reveal link per participant.
  - Sets `locked_at`.
  - From this point the roster is frozen (§7.3).
- **cancel()**
  - Allowed only on a locked draw.
  - Requires typing the group name to confirm.
  - Sets `cancelled`, revokes every reveal link, and stops any unsent messages.
  - A cancelled draw is **not** used to avoid repeat pairings.
- **startNewDraw()**
  - Allowed only on a locked draw (for example, "next year").
  - Sets `archived` and revokes its reveal links, which then show "This draw has ended".
  - Unfreezes the roster.
  - The archived draw **is** used to avoid repeat pairings.

### 7.2 Effects of edits on the current draw

| Edit | No current draw | Draft exists | Locked |
|---|---|---|---|
| Add/remove participant, change household, add/remove exclusion, include-me toggle | ✅ | ✅ **The draft is discarded automatically**, with a toast and an audit entry | ❌ Blocked. The UI explains: "Cancel or start a new draw to change the roster." |
| Edit participant name / email / phone | ✅ | ✅ (draft kept) | ✅ (identity is by id). The reveal page shows the new name. |
| Edit group name/occasion/budget/date/notes | ✅ | ✅ | ✅ (the reveal page shows live values) |
| Delete group | ✅ | ✅ | ✅ Requires typing the group name. Cascades everything. |

### 7.3 Include-me toggle

- **Turning it on** creates a participant row with `is_admin = true`, prefilled with the admin's name and email. The admin may edit the name and add a phone.
- **Turning it off** deletes that row and its exclusions.
- Both are blocked while a draw is locked (§7.2).

### 7.4 Message lifecycle (Phase 2)

```
queued → sending → sent → delivered
                     ↘ failed (provider error or undelivered report)
queued → skipped (opted_out | unsupported_country | no_contact)
```

### 7.5 Payment lifecycle (Phase 2)

```
pending → paid → (refunded)   pending → expired (checkout abandoned after 24h)
```

---

## 8. User flows

### 8.1 Account

- **Pages:** `/signup` (name, email, password ≥ 10 chars, default country), `/login`, `/verify-email`, `/forgot-password`, `/reset-password`.
- **Email verification is required** before the dashboard can be used. Verification and reset emails go through Resend in **every** phase. This is the only email in Phase 1.
- **`/settings`**: change name, default country and password, and delete the account (type `DELETE` to confirm). Deletion hard-deletes the user and cascades to groups, participants, draws, links, messages and the audit log. Payment rows are anonymised (`user_id` set to null) for accounting.

**AC**
- An unverified user who tries to reach `/dashboard` is redirected to `/verify-email`.
- After account deletion, none of the user's reveal links resolve.

### 8.2 Groups

- `/dashboard` lists groups (name, participant count, draw status badge, exchange date) and has a **New group** button.
- `/groups/new` asks for name, occasion, budget amount + currency (currency defaults from the admin's country), exchange date, notes and the include-me toggle. On submit it goes to the group page.
- `/groups/[groupId]` has tabs: **Participants · Rules · Draw · Delivery** (Phase 2, behind the flag) **· Activity**.

### 8.3 Participants (manual)

- Shown as an editable table: name, email, phone, household, plus a row menu with delete.
- Includes an **Add row** button and saves each row on blur.
- Validation errors appear inline per cell.
- The admin row shows a "You" badge.

### 8.4 CSV import

`/groups/[groupId]/import`

1. The page shows the format, a 4-row example (below) and a **Download template** link (`/templates/participants.csv`, a static file).
2. **Upload:**
   - `.csv` or `.txt`, ≤ 1 MB.
   - Parsed in the browser with Papa Parse: `header: true`, delimiter auto-detected (comma, semicolon or tab), UTF-8, BOM stripped, empty lines skipped.
3. **Mode:**
   - **Append** (the default).
   - **Replace all participants**, which is allowed only when there is no locked draw and shows a confirmation.
4. **Header mapping:**
   - Headers are matched case-insensitively and trimmed to `name`, `email`, `phone`, `household`, `exclude`.
   - `name` is required; if it is missing the upload is rejected with a clear message.
   - Unknown columns are ignored and listed as a warning.
5. **Preview table**, with a status for each row:
   - **Error** (row not importable until fixed): missing or long name, duplicate name (within the file or against existing participants in append mode), invalid email, invalid phone, `exclude` naming an unknown person or themself.
   - **Warning**: duplicate email or phone.
   - Cells are editable inline and re-validate on edit.
6. The checkbox **"Make exclusions mutual"** is on by default.
7. Buttons:
   - **Import N valid rows**: skips error rows. The exclusions of skipped rows are dropped, and so are exclusions that point to them.
   - **Cancel**.
8. **Server:**
   - Re-validates everything in one transaction.
   - The import is all-or-nothing for the rows submitted.
   - Writes one audit entry: `participants.imported` with counts.
   - Exceeding 500 total participants rejects the whole import.

```csv
name,email,phone,household,exclude
Ama Mensah,ama@example.com,+233241234567,Mensah,
Kofi Mensah,kofi@example.com,0201234567,Mensah,
Jane Doe,jane@example.com,+447700900123,,John Smith
John Smith,,+14155550123,,Jane Doe;Ama Mensah
```

(Kofi's local-format number is parsed using the admin's default country.)

**AC**
- A 500-row file with comma or semicolon delimiters imports in under 5 s end to end.
- A row with an invalid phone is flagged, and can be fixed inline or skipped.
- An `exclude` value with a different case ("jane doe") matches "Jane Doe".

### 8.5 Rules

The **Rules** tab:
- **Households:** a list of household labels, each with its members. The admin can assign a household from a participant's row.
- **Exclusions:** a list of "X ✕ Y" chips. **Add rule** opens a dialog: pick a giver and a receiver, with a mutual checkbox that is on by default. Delete removes one direction; mutual rules show a single chip that deletes both.
- **Draw settings** (saved on the group, used as the defaults for the next draw):
  - **Gifts per person (N):** number input, validated per §6.
  - **Avoid repeating recent pairings:** on by default. Looks at the last **3** locked or archived draws of this group.
  - **No direct swaps** (A→B and B→A both present): off by default. Available for any N.
  - **Single chain** (everyone in one loop): off by default. Available only when N = 1.

### 8.6 Draw

The **Draw** tab:

1. **With no current draw:**
   - A pre-flight summary: number of eligible participants, N, number of rules, whether repeat avoidance is on.
   - A **Draw names** button.
2. The server action runs the engine (§10) with a 5 s budget.
   - **Failure:** nothing is saved, and a red panel shows the engine's explanation (§10.6) with links to the Rules tab.
   - **Success:** a `draft` draw is saved.
3. **Draft view:**
   - A pairing table: giver → receiver(s). When N > 1, a giver's receivers appear comma-separated in one row.
   - If any repeat-avoidance was relaxed, a yellow banner says so, for example "Pairings from your oldest previous draw were allowed so this draw could work."
   - **Actions:**
     - **Redraw:** shows "Redraws so far: k", and that number is shown to participants after lock.
     - **Swap:** pick two assignments `g1→r1` and `g2→r2` to produce `g1→r2` and `g2→r1`. Before saving, the server checks that every rule still holds, that nobody gives to themself, and that no giver ends up with the same receiver twice. Swaps are logged.
     - **Discard.**
     - **Lock & create links** (confirmation dialog).
4. **Locked view:**
   - The same table, plus a per-participant **Copy link** button and a **WhatsApp** button:
     - If the participant has a phone: `https://wa.me/<E.164 without +>?text=<encoded message>`.
     - Otherwise: `https://wa.me/?text=<encoded message>`.
     - The message reads "Hi {name}! Your {group} draw result is ready: {url}".
   - **Export CSV** (`/groups/[groupId]/draws/[drawId]/export.csv`, columns `giver,receiver`, one row per assignment).
   - **Print** (`/groups/[groupId]/draws/[drawId]/print`).
   - **Cancel draw** and **Start a new draw** (§7.1).
5. **Admin's own row:**
   - When the admin is a participant, their row's receiver cell is **blurred** by default, with a "Reveal mine" button.
   - The blur is presentation only, so exports and print include everything (D1).
   - The button is keyboard-focusable and has an `aria-label`.

**AC**
- Drawing with a valid group produces a draft in under 5 s for 500 participants and N = 3.
- Every assignment respects every rule (checked server-side again before saving).
- An infeasible group shows an explanation that names the people involved.
- Two simultaneous `draw()` calls produce exactly one draft, enforced by the unique index plus a transaction.

### 8.7 Reveal page

`/r/[token]`, public, no account needed.

- **Lookup:** the token is matched to a reveal link. The page renders only if the link is not revoked and its draw is `locked`.
- **Shows:**
  - App name, group name, occasion, budget (formatted), exchange date.
  - "Hi {participant name}, you're buying for: **{receiver name(s)}**".
  - A notes block.
  - A secrecy reminder.
  - A fairness line: "Drawn on {locked_at date}. Redraws before locking: {redraw_count}."
  - A footer link: **Stop messages from {app}** (Phase 2), which goes to `/r/[token]/stop`.
- **MUST NOT show:** any email or phone, or anyone else's assignment.
- **Revoked link, cancelled draw or archived draw:** a neutral page reading "This link is no longer active. Contact your organizer." The page **does not** say why.
- **Unknown token:** the same neutral page with HTTP 404.
- **Headers:** `X-Robots-Tag: noindex, nofollow`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`.
- **Tracking:** `first_opened_at` is set on first view. The admin sees an "Opened" badge per participant in the locked view.

**AC**
- The HTML of a reveal page contains no `@` from participant emails and no phone digits.
- After cancel, the old URL shows the inactive page.

### 8.8 Activity (audit log)

- A reverse-chronological list showing action, actor and time, with a human-readable summary.
- Read-only, and never deletable except by deleting the group or account.
- **Actions logged:**
  - Group: `group.created`, `group.updated`
  - Participants: `participant.added`, `participant.updated`, `participant.removed`, `participants.imported`
  - Rules: `rule.added`, `rule.removed`, `settings.updated`
  - Draw: `draw.created`, `draw.redrawn`, `draw.swapped`, `draw.discarded`, `draw.auto_discarded`, `draw.locked`, `draw.cancelled`, `draw.archived`
  - Links: `link.revoked`, `link.reissued`
  - Phase 2: `delivery.paid`, `delivery.sent`, `delivery.resent`
- **Payloads MUST NOT contain emails or phone numbers.** Participant ids and names are fine.

### 8.9 Reissue a link

In the locked view, each participant has a **Reissue link** action (for when a link was forwarded by mistake). It revokes that participant's link, creates a new token and writes an audit entry.

### 8.10 Paid delivery (Phase 2, flag `PAID_DELIVERY_ENABLED=true`)

The **Delivery** tab appears only when the flag is on and the draw is locked.

1. **Summary:**
   - Counts of participants with an email, with a phone, with neither, and with a phone in an unsupported country (§12.3).
   - "Participants with neither will not receive anything. Share their link manually."
2. **Channel selection:** email (on by default) and SMS (on by default). Each participant gets one message per selected channel they have contact details for.
3. **Consent checkbox (required):** "I confirm these people know me and expect to receive one message about this draw from {app}." Stored as `consent_attested_at` on the draw.
4. **Price:** shown from §13 based on the participant count. **Pay & send** starts checkout.
5. **On payment confirmation (webhook):** start the send workflow (§12.5).
6. **Delivery dashboard:**
   - One row per participant × channel: status (§7.4), last update, error text.
   - A **Resend** button per row: at most 3 resends per participant per channel per draw, free, and blocked if the person opted out.
7. **Paid but no messages sent yet, then cancelled:** the payment is automatically re-attached to the group's next draw (audit `delivery.credit_carried`). If any message was already sent, the cancel dialog warns that the payment is used up.

---

## 9. CSV export format

`export.csv`:
- UTF-8 with BOM (so Excel opens it correctly), CRLF line endings, RFC 4180 quoting.
- Columns: `giver,receiver`.
- File name: `<group-slug>-draw-<locked date>.csv`.
- Cells beginning with `=`, `+`, `-` or `@` are prefixed with `'` to prevent CSV formula injection.

---

## 10. Draw engine

### 10.1 Placement

- `src/lib/engine/` is pure TypeScript: no I/O, no `Date`, no `Math.random`.
- It runs **only on the server**, inside the draw server action.
- `ENGINE_VERSION = "1"`. Bump it whenever the output for the same input and seed changes.

### 10.2 Interface

```ts
export type Id = string;

export interface DrawInput {
  participants: { id: Id; household: string | null }[]; // household already lowercased
  exclusions: { giver: Id; receiver: Id }[];
  previousDraws: { giver: Id; receiver: Id }[][];       // newest first, max 3
  giftsPerPerson: number;                               // N
  avoidRepeats: boolean;
  noSwaps: boolean;
  singleChain: boolean;                                 // only valid when N === 1
  seed: Uint8Array;                                     // 32 bytes
  timeBudgetMs: number;                                 // 5000
}

export type DrawResult =
  | { ok: true; assignments: { giver: Id; receiver: Id }[];
      relaxedPreviousDraws: number;                     // 0..3, oldest dropped first
      method: "rejection" | "guided" | "flow" | "chain" }
  | { ok: false; code: "TOO_FEW" | "INFEASIBLE" | "SWAP_RULE_UNSATISFIED"
                     | "CHAIN_NOT_FOUND" | "TIMEOUT";
      blockingGivers?: Id[];                            // for INFEASIBLE
      reachableReceivers?: Id[];                        // for INFEASIBLE
    };

export function runDraw(input: DrawInput): DrawResult;
```

### 10.3 Determinism and randomness

- At draw time, the server creates the seed with `crypto.getRandomValues(new Uint8Array(32))`. The seed is stored on the draw.
- **PRNG:** a ChaCha20 keystream from `@noble/ciphers`, keyed by the seed with a zero nonce. `randomInt(n)` reads 32-bit words and uses rejection sampling to avoid modulo bias.
- Participants are **sorted by id** before processing, so the output depends only on (sorted input, seed, `ENGINE_VERSION`).
- `inputs_hash` = SHA-256 of the canonical JSON of the sorted input, without the seed. It is stored on the draw.

**AC:** `runDraw(x)` called twice with the same `x` returns identical output.

### 10.4 Allowed-edge graph

`allowed(g, r)` is true when **all** of these hold:
- g ≠ r;
- they do not share a non-null household;
- there is no exclusion (g, r);
- if `avoidRepeats` is on, (g, r) does not appear in any of the previous draws currently being enforced.

### 10.5 Algorithm

```
runDraw(input):
  n = participants.length; N = giftsPerPerson
  if n < N + 1: return TOO_FEW
  enforced = avoidRepeats ? previousDraws.length : 0
  loop:
    G = buildAllowed(input, previousDraws[0 .. enforced))
    if feasible(G, N): break
    if enforced == 0: return INFEASIBLE(explain(G, N))
    enforced -= 1                        # drop oldest previous draw
  relaxed = (avoidRepeats ? previousDraws.length : 0) - enforced

  if N == 1 and singleChain:  return chain(G)           # §10.5.4
  if N == 1:                  return single(G)          # §10.5.2
  else:                       return multi(G, N)        # §10.5.3
```

**10.5.1 Feasibility**
- **N = 1:** Hopcroft–Karp maximum bipartite matching on G. Feasible exactly when the matching is perfect.
- **N ≥ 2:** Dinic max-flow:
  - edges: source → giver (capacity N), giver → receiver for each allowed edge (capacity 1), receiver → sink (capacity N);
  - feasible exactly when the max flow equals n·N.

**10.5.2 Single (N = 1)**
1. **Rejection:** up to 10,000 tries. Each try takes a Fisher–Yates shuffle as receivers. Accept when every edge is allowed and (if `noSwaps`) no 2-cycle exists. The result is exactly uniform.
2. **Guided fallback:** start from a Hopcroft–Karp perfect matching M. Then, for each giver in random order:
   - try their allowed, still-unused receivers in random order;
   - commit a receiver if it is already g's partner in M, or if M can be repaired by an augmenting path without that edge's endpoints;
   - the result is near-uniform and never dead-ends.
   - If `noSwaps` is on and the result has a 2-cycle, retry the guided fallback (up to 50 times), then return `SWAP_RULE_UNSATISFIED`.

**10.5.3 Multi (N ≥ 2)**
1. Up to 50 outer attempts. Each attempt runs N rounds:
   - each round is a `single()` draw over G minus the edges used in earlier rounds;
   - if any round reports infeasible, start the next attempt.
   - `noSwaps` is checked on the union of all rounds.
2. **Fallback:** Dinic max-flow on G with each giver's adjacency list shuffled. The integral flow gives a valid N-regular assignment. It is not uniform, which is acceptable and documented. `method = "flow"`.
3. If `noSwaps` still fails after the fallback, return `SWAP_RULE_UNSATISFIED`.

**10.5.4 Chain (N = 1, single loop)**
1. Up to 10,000 tries of Sattolo's algorithm (a uniform single cycle), accepting the first whose edges are all allowed.
2. **Fallback:** randomized DFS backtracking for a Hamiltonian cycle over G, until `timeBudgetMs` runs out.
3. If neither finds one, return `CHAIN_NOT_FOUND`. The UI then suggests turning off "Single chain".

**Global guard:** check elapsed time between attempts. Over budget returns `TIMEOUT`, and the UI shows "Try again, or relax some rules."

### 10.6 Infeasibility explanation

- **Step 1, simple degree check (any N):**
  - If a giver has fewer than N allowed receivers, report that giver alone: "{name} can only give to {k} people but needs {N}."
  - Do the same in reverse for a receiver with fewer than N allowed givers.
  - This catches most real cases.
- **Step 2, N = 1:** start from the unmatched givers of the maximum matching. Following alternating paths gives the set S (`blockingGivers`), and the receivers those paths reach are R (`reachableReceivers`). By Hall's theorem, |R| < |S|.
- **Step 2, N ≥ 2:** from the residual graph after max flow:
  - S = givers reachable from the source;
  - R = receivers reachable from the source.
  - Report S and R. The message below stays truthful even when part of the cut is single-edge capacity, because S really cannot place all its N·|S| gifts.
- **UI message:** "{names of S} can only give to {names of R} ({|R|} people), which isn't enough for {N·|S|} gifts. Remove a household or exclusion involving these people, or add more participants." Show at most 10 names, then "and k more".

### 10.7 Engine tests (required)

**Property-based** (fast-check, random groups of 2–60 people, random households and exclusions, N from 1 to 4). For every successful result:
- no self-assignment;
- every edge is allowed under the enforced rules;
- every giver has out-degree N and every receiver has in-degree N;
- no duplicate edges;
- `noSwaps` holds when requested;
- a single cycle exists when `singleChain` is set.

**Infeasibility check:** whenever the result is `INFEASIBLE`, a brute-force solver (n ≤ 8) confirms that no valid draw exists.

**Example tests:**
- couple-only group of 2 (TOO_FEW when the couple is in one household);
- the classic 3 couples with N = 1 (feasible);
- a household holding more than half the group (infeasible, with the right S);
- relaxing repeat avoidance;
- determinism;
- 500 participants with N = 3 and 10 % random exclusions finishing in < 5 s on a standard machine.

**Uniformity smoke test:** n = 4 with no rules, 90,000 runs. Each of the 9 derangements should appear 10,000 ± 600 times.

---

## 11. Reveal links

- **Token:** 32 random bytes encoded as base64url (43 chars). URL: `${APP_URL}/r/${token}`.
- **Stored in plaintext** with a unique index. The admin must be able to copy it again at any time, so hashing would break the share button. It is no more sensitive than the assignments stored next to it.
- One active link per (draw, participant). Reissue sets `revoked_at` on the old row and inserts a new one.
- Links are created inside the `lock()` transaction.
- **Known limitation, stated in the FAQ:** anyone holding the link can see that one result. That is why reissue exists.

---

## 12. Notifications (Phase 2)

### 12.1 Architecture

```
src/lib/notify/
  index.ts          sendEmail(), sendSms() → route to provider by env + country
  router.ts         country → provider map (§12.3)
  providers/
    outbox.ts       writes to messages only; used when NOTIFY_MODE=outbox
    resend.ts
    twilio.ts
    hubtel.ts
    termii.ts
    africastalking.ts
  templates.ts      email (React Email) + SMS strings
  sms.ts            GSM-7 sanitizer + segment counter
```

- `NOTIFY_MODE` is `outbox` (the default in Development and Preview) or `live`.
  - In `outbox` mode nothing leaves the system. Messages are marked `sent`, then `delivered` after 2 s.
  - They are viewable at `/dev/outbox`. That route returns 404 when `VERCEL_ENV === "production"`.
- **Auth emails** (verify/reset) always use Resend in every environment. They are not part of the outbox, because Phase 1 needs real email.

### 12.2 Templates

- **Email:**
  - From: `"${APP_NAME}" <results@mail.${APP_DOMAIN}>`.
  - Subject: `Your ${groupName} draw result is ready`.
  - Body: greeting with the participant's name, the organizer's name, a button linking to the reveal URL, the exchange date and budget if set, and a footer with the unsubscribe link (`/r/[token]/stop?c=email`) and the company postal address (`COMPANY_POSTAL_ADDRESS`).
  - Plain-text alternative included.
  - **No receiver name in the email.**
- **SMS:**
  - Text: `${APP_NAME}: your result for ${group} is ready: ${url}`, plus ` Reply STOP to opt out` when the route accepts replies (Twilio US/CA numbers).
  - `group` is sanitised to GSM-7: non-GSM characters are removed, the result is truncated to 30 chars, and emoji are stripped.
  - A unit test asserts that the longest possible message is ≤ 160 GSM-7 characters (one segment).

### 12.3 Routing and supported countries

| Destination country | Provider | Sender |
|---|---|---|
| US, CA | Twilio | Verified toll-free number (`TWILIO_FROM_TOLLFREE`) |
| GB, IE | Twilio | Alphanumeric sender ID = `SMS_SENDER_ID` (≤ 11 chars) |
| GH | Hubtel | Registered sender ID |
| NG | Termii | Registered sender ID, transactional route (`channel: "dnd"`) |
| KE | Africa's Talking | Registered sender ID |
| Anything else | — | Not supported in Phase 2. Status `skipped`, reason `unsupported_country`. |

The supported list lives in `router.ts` as one map. Adding a country is a one-line change plus a provider config.

### 12.4 Opt-outs

- `contact_opt_outs` (§14) is **global across all groups**. Entries are keyed by channel plus normalised address (lowercase email or E.164 phone).
- **Ways to opt out:**
  - `/r/[token]/stop` asks "Stop all emails/texts from {app}?" and records the participant's email and/or phone after a POST confirmation;
  - Twilio error 21610 (the recipient replied STOP) is recorded automatically;
  - Resend `email.complained` and hard `email.bounced` webhooks are recorded.
- Before every send, check opt-outs. Opted-out recipients are `skipped` with reason `opted_out`.

### 12.5 Send workflow

Built with the Vercel Workflow SDK (`workflow` package; check the installed version's docs).

```
sendDraw(drawId):
  step: load locked draw + participants; abort if draw not locked or not paid
  step: for each participant × selected channel:
          insert messages row (status queued) ON CONFLICT (draw_id, participant_id, channel, attempt) DO NOTHING
  for each queued message (concurrency 10):
    step: check opt-out / support → skipped
          else call provider → store provider_msg_id, status sent | failed(error)
```

- Each provider call is its own retried step: 3 attempts with exponential backoff, and only on network or 5xx errors.
- **Resend** = a new `messages` row with `attempt + 1`, sent through the same step function.
- **Delivery status webhooks** (`/api/webhooks/{twilio,resend,hubtel,termii,africastalking}`) update `status` to `delivered`/`failed` by `provider_msg_id`. Unknown ids are ignored with 200.

### 12.6 Webhook security

| Source | Verification |
|---|---|
| Stripe | `stripe.webhooks.constructEvent` with `STRIPE_WEBHOOK_SECRET` |
| Paystack | HMAC-SHA512 of the raw body with `PAYSTACK_SECRET_KEY`, compared to `x-paystack-signature` |
| Twilio | `twilio.validateRequest` with the auth token |
| Resend | Svix signature with `RESEND_WEBHOOK_SECRET` |
| Hubtel / Termii / Africa's Talking | A secret path segment `/api/webhooks/<provider>/<WEBHOOK_PATH_SECRET>`, compared in constant time |

- Every webhook is idempotent, keyed on the provider event/message id.
- An invalid signature returns 401 with no write.

---

## 13. Payments (Phase 2)

### 13.1 Pricing

The pricing lives in `src/lib/payments/pricing.ts`. **All values are placeholders** until gate G5 (§21).

| Participants | USD | GBP | EUR | GHS | NGN | KES |
|---|---|---|---|---|---|---|
| 2–30 | 3.99 | 3.49 | 3.99 | 30 | 3,000 | 260 |
| 31–100 | 9.99 | 8.49 | 9.99 | 75 | 7,500 | 650 |
| 101–500 | 24.99 | 19.99 | 24.99 | 190 | 19,000 | 1,600 |

- **Currency:**
  - the admin's country GH, NG or KE → local currency through **Paystack**;
  - GB → GBP through Stripe;
  - EU member states → EUR through Stripe;
  - everything else → USD through Stripe.
- The tier is decided by the **participant count of the locked draw**, which cannot change after lock (§7.2).

### 13.2 Checkout

1. The server action computes the amount on the server (never trusts the client) and inserts a `payments` row (`pending`, amount, currency, draw_id, provider).
2. It then creates a Stripe Checkout Session or a Paystack transaction initialisation, with `metadata.payment_id`, and redirects.
3. The success URL shows "Payment received, sending shortly…". **The webhook is the source of truth, not the redirect.**
4. **Webhook** (`checkout.session.completed` / `charge.success`):
   - check that the amount and currency match the row;
   - in one transaction, set the payment to `paid` and set `draws.delivery_paid_at`;
   - then start `sendDraw(drawId)`.
   - Duplicate events are no-ops.
5. **Refunds:** done manually in the provider dashboard. A `charge.refunded` webhook sets the payment to `refunded`. Nothing is automatic.

**AC (preview, Stripe test mode + outbox)**
- Paying with card `4242…` results in every participant with contact details showing `delivered` in the dashboard within 30 s.
- Replaying the webhook does not create duplicate messages.

---

## 14. Data model

Postgres via Drizzle ORM. Every id is `uuid` with default `gen_random_uuid()`. Every table has `created_at timestamptz not null default now()`. Foreign keys use `ON DELETE CASCADE` unless noted. Better Auth owns its own tables (`user`, `session`, `account`, `verification`); `user` is extended as shown.

```sql
-- Better Auth "user" table, plus:
--   default_country char(2) not null default 'US'

groups (
  id, owner_id uuid not null references "user"(id) on delete cascade,
  name text not null, occasion text, notes text,
  budget_minor bigint, budget_currency char(3),
  exchange_date date,
  admin_participates boolean not null default false,
  gifts_per_person int not null default 1,
  avoid_repeats boolean not null default true,
  no_swaps boolean not null default false,
  single_chain boolean not null default false,
  check (budget_minor is null or budget_currency is not null)
)
index (owner_id)

participants (
  id, group_id uuid not null references groups,
  name text not null, name_key text not null,          -- lower(collapsed name)
  email text, phone_e164 text, household text,         -- household stored lowercased
  is_admin boolean not null default false,
  unique (group_id, name_key)
)
partial unique index one_admin_row on participants(group_id) where is_admin

exclusions (
  id, group_id uuid not null references groups,
  giver_id uuid not null references participants,
  receiver_id uuid not null references participants,
  unique (giver_id, receiver_id),
  check (giver_id <> receiver_id)
)

draws (
  id, group_id uuid not null references groups,
  status text not null check (status in ('draft','locked','cancelled','archived')),
  gifts_per_person int not null, options jsonb not null,  -- {avoidRepeats,noSwaps,singleChain}
  seed bytea not null, engine_version text not null, inputs_hash text not null,
  method text not null, relaxed_previous_draws int not null default 0,
  redraw_count int not null default 0,
  locked_at timestamptz, ended_at timestamptz,
  consent_attested_at timestamptz, delivery_paid_at timestamptz,
  delivery_channels text[]                               -- {'email','sms'}
)
partial unique index one_current_draw on draws(group_id) where status in ('draft','locked')

assignments (
  id, draw_id uuid not null references draws,
  giver_id uuid not null references participants,
  receiver_id uuid not null references participants,
  unique (draw_id, giver_id, receiver_id)
)
-- names are not snapshotted: they stay live (§7.2)

reveal_links (
  id, draw_id uuid not null references draws,
  participant_id uuid not null references participants,
  token text not null unique,
  revoked_at timestamptz, first_opened_at timestamptz
)
partial unique index one_active_link on reveal_links(draw_id, participant_id) where revoked_at is null

messages (
  id, draw_id uuid not null references draws,
  participant_id uuid not null references participants,
  channel text not null check (channel in ('email','sms')),
  attempt int not null default 1,
  provider text, provider_msg_id text,
  status text not null check (status in ('queued','sending','sent','delivered','failed','skipped')),
  skip_reason text, error text,
  updated_at timestamptz not null default now(),
  unique (draw_id, participant_id, channel, attempt)
)
index (provider, provider_msg_id)

contact_opt_outs (
  id, channel text not null, address text not null,      -- lowercased email or E.164
  source text not null,                                  -- 'link' | 'twilio_stop' | 'bounce' | 'complaint'
  unique (channel, address)
)                                                        -- not cascaded: outlives groups

payments (
  id, user_id uuid references "user"(id) on delete set null,
  draw_id uuid references draws(id) on delete set null,
  group_id uuid references groups(id) on delete set null,
  provider text not null check (provider in ('stripe','paystack')),
  provider_ref text unique,
  amount_minor bigint not null, currency char(3) not null,
  status text not null check (status in ('pending','paid','refunded','expired'))
)

audit_log (
  id, group_id uuid not null references groups,
  actor_user_id uuid references "user"(id) on delete set null,
  action text not null, payload jsonb not null default '{}'
)
index (group_id, created_at desc)
```

**Previous pairings for repeat avoidance:** the assignments of the 3 most recent draws in the same group with status `locked` or `archived`, ordered by `locked_at desc`. Participants are matched by id, so a person removed and re-added counts as new. That is accepted and documented.

**AC:** migrations are generated with `drizzle-kit generate`, committed, and apply cleanly to an empty database.

---

## 15. Routes

| Route | Type | Auth | Phase |
|---|---|---|---|
| `/` | Landing (value prop, how it works, FAQ, pricing "coming soon") | Public | 1 |
| `/signup`, `/login`, `/verify-email`, `/forgot-password`, `/reset-password` | Pages | Public | 1 |
| `/api/auth/[...all]` | Better Auth handler | — | 1 |
| `/dashboard` | Page | Admin | 1 |
| `/groups/new` | Page | Admin | 1 |
| `/groups/[groupId]` | Page with tabs (Participants, Rules, Draw, Delivery, Activity) | Owner | 1 (Delivery: 2) |
| `/groups/[groupId]/import` | Page | Owner | 1 |
| `/groups/[groupId]/draws/[drawId]/print` | Page | Owner | 1 |
| `/groups/[groupId]/draws/[drawId]/export.csv` | Route handler | Owner | 1 |
| `/settings` | Page | Admin | 1 |
| `/r/[token]` | Reveal page | Token | 1 |
| `/r/[token]/stop` | Opt-out page + POST | Token | 2 |
| `/legal/privacy`, `/legal/terms` | Static pages | Public | 1 |
| `/templates/participants.csv` | Static file in `public/` | Public | 1 |
| `/dev/outbox` | Page (404 in production) | Admin | 2 |
| `/api/webhooks/stripe`, `/api/webhooks/paystack` | Route handlers | Signature | 2 |
| `/api/webhooks/twilio`, `/api/webhooks/resend` | Route handlers | Signature | 2 |
| `/api/webhooks/{hubtel,termii,africastalking}/[secret]` | Route handlers | Path secret | 2 |

### 15.1 Server actions

All live in `src/app/**/actions.ts`. Each one does three things:
1. checks the session and group ownership;
2. validates its input with Zod;
3. performs its writes in a transaction, with the audit entry in the same transaction.

| Area | Actions |
|---|---|
| Groups | `createGroup`, `updateGroup`, `deleteGroup`, `setAdminParticipates` |
| Participants | `addParticipant`, `updateParticipant`, `removeParticipant`, `importParticipants` |
| Rules | `addExclusion`, `removeExclusion`, `updateDrawSettings` |
| Draw | `createDraw`, `redraw`, `swapAssignments`, `discardDraft`, `lockDraw`, `cancelDraw`, `startNewDraw`, `reissueLink` |
| Account | `updateAccount`, `deleteAccount` |
| Delivery (Phase 2) | `startCheckout`, `resendMessage` |
| Public (no session; validates the token and uses POST) | `optOut` |

---

## 16. Tech stack

| Concern | Choice |
|---|---|
| Framework | Next.js (latest stable, App Router, TypeScript strict), Node runtime |
| UI | Tailwind CSS + shadcn/ui; mobile-first; WCAG 2.1 AA |
| DB | Neon Postgres (via Vercel Marketplace) + Drizzle ORM + drizzle-kit |
| Auth | Better Auth (email + password, email verification, optional Google), Drizzle adapter, built-in rate limiting |
| Validation | Zod |
| CSV | Papa Parse (client) |
| Phone | libphonenumber-js |
| Crypto | `@noble/ciphers` (ChaCha20), Web Crypto (seed, SHA-256) |
| Email | Resend + React Email |
| SMS | `twilio` SDK; plain `fetch` for Hubtel, Termii and Africa's Talking (no SDKs) |
| Background jobs | Vercel Workflow SDK |
| Payments | `stripe` SDK; Paystack through `fetch` |
| Bot protection | Vercel BotID on signup and login |
| Tests | Vitest + fast-check (unit/property), Playwright (e2e) |
| Analytics | Vercel Web Analytics (no PII, no custom events containing names) |

### 16.1 Project structure

```
src/
  app/
    (marketing)/page.tsx, legal/...
    (auth)/signup, login, verify-email, forgot-password, reset-password
    (app)/dashboard, groups/new, groups/[groupId]/..., settings
    r/[token]/page.tsx, r/[token]/stop/page.tsx
    dev/outbox/page.tsx
    api/auth/[...all]/route.ts
    api/webhooks/.../route.ts
  db/schema.ts, db/index.ts
  lib/
    auth.ts, session.ts (requireUser, requireGroupOwner)
    validation.ts, audit.ts, csv.ts, phone.ts, tokens.ts, flags.ts
    engine/{index,graph,matching,flow,chain,rng,explain}.ts + *.test.ts
    notify/... (§12.1)
    payments/{pricing,stripe,paystack}.ts
  workflows/send-draw.ts
drizzle/ (migrations)
e2e/ (Playwright)
public/templates/participants.csv
DECISIONS.md
```

### 16.2 Environment variables

| Variable | Phase | Notes |
|---|---|---|
| `DATABASE_URL` | 1 | Neon |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | 1 | |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | 1 (optional) | Google sign-in is shown only if both are set |
| `RESEND_API_KEY`, `EMAIL_FROM` | 1 | Auth emails |
| `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_APP_URL`, `APP_DOMAIN` | 1 | |
| `COMPANY_POSTAL_ADDRESS` | 2 | Email footer |
| `PAID_DELIVERY_ENABLED` | 2 | `"true"` only in Development/Preview until §21 |
| `NOTIFY_MODE` | 2 | `outbox` (default) or `live` |
| `RESEND_WEBHOOK_SECRET` | 2 | |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_TOLLFREE`, `SMS_SENDER_ID` | 2 | |
| `HUBTEL_CLIENT_ID`, `HUBTEL_CLIENT_SECRET`, `HUBTEL_SENDER_ID` | 2 | |
| `TERMII_API_KEY`, `TERMII_SENDER_ID` | 2 | |
| `AT_USERNAME`, `AT_API_KEY`, `AT_SENDER_ID` | 2 | |
| `WEBHOOK_PATH_SECRET` | 2 | ≥ 32 random chars |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | 2 | Test keys outside production |
| `PAYSTACK_SECRET_KEY` | 2 | Test key outside production |

`src/lib/flags.ts` MUST force `PAID_DELIVERY_ENABLED` to false when `VERCEL_ENV === "production"`, whatever the env value. This is a code-level guarantee against accidental launch. It is removed only as part of gate G8.

---

## 17. Security and privacy

- **Authorization:** see §5. Every owner check goes through `requireGroupOwner(groupId)`. The e2e suite includes a test where user B tries every group route and action on user A's group and gets 404.
- **Reveal pages:** see §8.7 for headers, and §11 for the token. Token entropy (256 bits) makes guessing impossible. Vercel Firewall should also carry a rate-limit rule on `/r/*` (60 req/min per IP), configured in the dashboard.
- **XSS:** user text is only ever rendered through React (escaped). No `dangerouslySetInnerHTML`.
- **CSV injection:** see §9.
- **Secrets:** environment variables only, never committed.
- **Logging:** logs MUST NOT include emails, phone numbers, tokens or receiver names. Log ids only.
- **Abuse:**
  - SMS is only sent after payment;
  - each draw sends at most 1 + 3 resends per participant per channel;
  - message text is a fixed template, and the only admin-controlled part is the group name, sanitised and truncated.
- **Data rights:**
  - account deletion (§8.1) removes everything except anonymised payment rows;
  - opt-out entries are kept indefinitely so opted-out recipients stay suppressed;
  - the privacy policy states this.
- **Legal pages:** a Phase 1 privacy policy and terms (plain template). They cover the admin as the party responsible for having permission to enter participants' details, data use limited to running the draw, sub-processors (Vercel, Neon, Resend, and in Phase 2 the SMS and payment providers), and retention. A lawyer reviews them before G8.

---

## 18. Non-functional requirements

| Area | Requirement |
|---|---|
| Performance | Pages: TTFB < 500 ms p75. Draw of 500 people: < 5 s. CSV import of 500 rows: < 5 s. |
| Availability | Rely on Vercel and Neon. No custom SLAs. |
| Responsiveness | Every page usable at 360 px width. The pairing table scrolls horizontally inside its container, never the whole page. |
| Accessibility | Labels on all inputs, focus states, keyboard-operable dialogs, colour contrast AA, and the "Reveal mine" blur toggle has an `aria-label`. |
| Browsers | The last 2 versions of Chrome, Safari, Firefox and Edge, plus iOS Safari 16+. |
| Time | All timestamps are UTC in the database and shown in the viewer's timezone. `exchange_date` has no timezone. |

---

## 19. Test plan

| Layer | What | Tool |
|---|---|---|
| Unit/property | Engine (§10.7), CSV parsing/validation, phone normalisation, pricing tier selection, SMS sanitiser + segment length, token generation, CSV export escaping | Vitest + fast-check |
| Integration | Server actions against a real Postgres (Neon branch or local Docker): ownership checks, draw lifecycle transitions, auto-discard on roster change, concurrent `createDraw` producing exactly one draft, cascade deletes | Vitest |
| E2E (Phase 1) | Sign up → verify (read the link from a test inbox or via a dev-only `/dev/last-email` in non-production) → create group → import the example CSV → add a mutual exclusion → draw → swap → lock → open a reveal link in a fresh context → check that no contact data is in the HTML → cancel → link inactive | Playwright |
| E2E (Phase 2) | Preview with `NOTIFY_MODE=outbox`, Stripe test mode: pay → webhook (Stripe CLI forward, or a signed fixture POST) → outbox shows messages → resend → opt out → resend skipped | Playwright |
| Security | Cross-tenant 404 test (§17); invalid webhook signature → 401 | Playwright/Vitest |

The CI (GitHub Actions, or Vercel's build step) runs typecheck, lint, unit and integration tests on every PR, and runs e2e against the Preview deployment.

---

## 20. Milestones

Each milestone ends with its **Definition of Done (DoD)** passing and a Preview deployment.

| # | Milestone | DoD |
|---|---|---|
| M0 | Scaffold: Next.js, Tailwind, shadcn, Drizzle + Neon, env validation, CI, `DECISIONS.md` | The app deploys to Preview, and `pnpm test` runs green on an empty suite |
| M1 | Auth: Better Auth, verification + reset emails through Resend, default country, `/settings`, account deletion, BotID | E2E: sign up → verify → log in → delete account |
| M2 | Groups + participants (manual) + include-me toggle + audit log | ACs in §6, §7.3, §8.2–8.3; cross-tenant test |
| M3 | CSV import with preview | §8.4 ACs |
| M4 | Rules tab + draw settings | §8.5 behaviours; integration tests for rule CRUD |
| M5 | Draw engine as a pure module | All tests in §10.7 pass |
| M6 | Draw lifecycle UI + swap + lock + links + export + print + WhatsApp share | §8.6 and §7 ACs |
| M7 | Reveal page + reissue | §8.7, §8.9 ACs; Phase 1 e2e green |
| M8 | Landing, legal pages, polish, accessibility pass | Lighthouse a11y ≥ 95 on the main pages. **Phase 1 is ready to ship to production.** |
| M9 | Notify module + outbox + templates + router + opt-outs + webhooks | Unit tests for sanitiser/segments; outbox page works |
| M10 | Send workflow + delivery dashboard + resend | §8.10 steps 5–6 working with the outbox |
| M11 | Pricing + Stripe + Paystack checkout + payment webhooks + credit carry-over | §13 ACs; Phase 2 e2e green on Preview |

---

## 21. Pre-production gates for the paid tier

These are outside the code. **All of them** must be done before `PAID_DELIVERY_ENABLED` may be turned on in production and before the code guard in §16.2 is removed.

| Gate | Item | Lead time |
|---|---|---|
| G1 | Sending domain: SPF, DKIM and DMARC (`p=quarantine`) on `mail.<domain>` | 1 day |
| G2 | Twilio toll-free verification (US/CA). The privacy policy and terms URLs must be live first. | 1–2 weeks |
| G3 | Sender IDs: Hubtel (Ghana NCA), Termii (Nigeria, per network), Africa's Talking (Kenya) | 1–3 weeks each, started in parallel |
| G4 | Stripe and Paystack live accounts activated (business verification) | 1–2 weeks |
| G5 | Prices validated with at least 10 real organizers. The placeholders in §13.1 are replaced. | — |
| G6 | Check real per-SMS costs from each provider's live price page against the prices (margin ≥ 50 % at the top of each tier) | 1 day |
| G7 | Tax: decide on Stripe Tax / VAT registration with an accountant | — |
| G8 | Lawyer review of the privacy policy and terms (GDPR/UK GDPR, Ghana Act 843, Nigeria NDPA, Kenya DPA, TCPA) | 1–2 weeks |
| G9 | Load test: one 500-person draw sent through live providers to test numbers, with no failures from rate limits | 1 day |

---

## 22. Phase 3 backlog (not specified; do not build)

- Participant RSVP before the draw, with automatic removal of people who don't respond
- Dropout auto-repair after lock (N = 1: the giver inherits the dropout's receiver when allowed)
- Wishlists and anonymous giver↔receiver messages on the reveal page
- WhatsApp Business delivery (utility template)
- Co-admins
- Yearly organizer pass
- Exchange-day reminders (Vercel Schedules)
- Automatic purge of groups inactive for 18 months
- Provably-fair mode (commit–reveal with a drand beacon)
- Other draw types: pick N winners plus a waitlist, random teams with keep-together/apart rules, random order/rota
- More SMS countries (India DLT, EU), and localisation of the UI

---

## 23. Competitive context (why these choices)

Every major competitor (Elfster, DrawNames, Sneaky Santa, SecretSantaOrganizer, Giftster, GiftList) is free and funded by ads or affiliate links.

**What we do differently:**
- **CSV import** for large groups.
- **1-to-N draws.** Almost nobody offers them.
- **Exact explanations** when a draw is impossible.
- **Full admin oversight with an audit log.** It fits offices, churches and schools.
- **No ads and no marketing email.**
- **Result links by SMS** in markets where email is weak.

**Table stakes we match:** exclusions/households, repeat avoidance, a private result per person, budget and date fields, reusable groups (through "start a new draw"), and a mobile web app with no install.

Research notes from 2026-12-03 are summarised from competitor sites, app stores and provider price pages. Prices and timelines must be re-checked at G5/G6.
