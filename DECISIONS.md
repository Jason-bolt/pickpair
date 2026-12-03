# Decisions

Choices the spec (`PLAN.md`) leaves open, and every place this build deviates from it. Newest at the bottom of each section.

## Environment / local-only setup (from KICKOFF.md)

- **No external services.** Postgres 16 runs from `docker-compose.yml` on `127.0.0.1:54329`. The `pickpair` database is for dev, `pickpair_test` for integration and e2e tests. Drizzle uses a plain `DATABASE_URL` (postgres-js driver), so Neon can be swapped in by changing the URL.
- **No Vercel link, no Preview deployments.** Every milestone DoD that says "deploys to Preview" is checked locally instead (`npm run build` + local server).
- **Package manager is npm.** The spec says `pnpm test`; the equivalent here is `npm test`.
- **Node.** `engines.node` is `>=20.9` (Next 16's minimum). The build was developed and tested on Node 25.8; CI uses Node 22 LTS.

## Framework

- **`cacheComponents` is off.** `create-next-app` enabled Cache Components and partial prefetching. Almost every page reads the session or a token, so they are dynamic anyway; the old dynamic-by-default model is simpler and avoids Suspense boundaries around every session read. Mutations call `revalidatePath`.
- **shadcn/ui** was initialised with its current default style (`base-nova`, built on Base UI, not Radix).

## Data model

- Better Auth's tables (`user`, `session`, `account`, `verification`) are written by hand in `src/db/schema.ts` with uuid ids (`advanced.database.generateId: "uuid"`). Column names are snake_case; Drizzle keys match Better Auth's field names.
- Phase 2 tables (`messages`, `contact_opt_outs`, `payments`) are **not created** in Phase 1. They come with M9–M11. The Phase 2 columns on `draws` (`consent_attested_at`, `delivery_paid_at`, `delivery_channels`) exist now because they are on a Phase 1 table.
- `dev_emails` is an extra table, used only when `RESEND_API_KEY` is unset (see Email below).

## Testing

- Server actions are thin: they read the session and call service functions in `src/lib/services/` that take the user id. Integration tests call the services directly against `pickpair_test`, so ownership checks, transactions and constraints are tested on a real database without a Next request context.
- `server-only` is aliased to an empty module inside Vitest.

## Auth (M1)

- **Email without Resend (deviates from §8.1 / §12.1).** If `RESEND_API_KEY` is set, verification and reset emails go through Resend. If it is unset (the local default), the email is stored in `dev_emails` and only its subject is logged (the body holds a one-time token). `/dev/last-email?to=<address>` shows the newest one; it returns 404 when `NODE_ENV` or `VERCEL_ENV` is `production`. Playwright reads verification and reset links from it.
- **Auth emails are plain text.** React Email is only needed for the Phase 2 delivery template, so it isn't installed yet.
- **Verification gate.** Better Auth's `requireEmailVerification` would refuse to create a session for an unverified user, so they could never be redirected to `/verify-email` (the §8.1 AC). Instead sessions are created at signup and `requireUser()` redirects any unverified user to `/verify-email`; every page and server action goes through it.
- **BotID** runs only on Vercel: the client is initialised only when `NEXT_PUBLIC_VERCEL_ENV` is set, and the auth route calls `checkBotId()` for sign-up/sign-in only when `VERCEL` is set. Locally (dev or `next start`) there is no BotID edge to verify against, so it is a no-op.
- **Default country** at signup is prefilled from `x-vercel-ip-country` (absent locally, so `US`), editable in the form and in `/settings`. The country list is `libphonenumber-js`'s `getCountries()` (ISO 3166-1 alpha-2 codes that have phone metadata), named with `Intl.DisplayNames`.
- **Admin name** (signup and settings) uses the participant-name rule: trimmed, whitespace collapsed, 1–60 chars. The spec gives no rule for it.
- **Account deletion** deletes the `user` row; every owned row cascades. There are no payment rows in Phase 1 to anonymise.
- **Password change** revokes the user's other sessions. Password reset revokes all sessions.

## Groups and participants (M2)

- **Budget minor units** are always amount × 100, whatever the currency. The spec fixes budgets at 2 decimal places, so zero-decimal currencies (JPY) are stored the same way and still display correctly.
- **Currency list** comes from the server's `Intl.supportedValuesOf("currency")` and is passed to the form: browsers and Node ship different lists, which broke hydration.
- **Default currency** for a new group comes from a small country→currency table in `src/lib/countries.ts` (Intl has no region→currency API). Unknown countries fall back to USD; euro-zone countries get EUR.
- **Group edit and delete** live in an "Edit group details" disclosure above the tabs, since the spec's tab list has no details tab.
- **Delete-group confirmation** requires the exact group name (trimmed, case-sensitive).
- **Household** is stored lowercased (§14) and displayed as stored.
- **Concurrency.** Every write transaction locks the group row (`SELECT … FOR UPDATE`) after the ownership check, which serialises writes per group; the partial unique indexes are the backstop.
- **The spec's sample UK number `+447700900123`** is in Ofcom's reserved drama range, which `libphonenumber-js` reports as invalid (§6 requires `isValid()`). The CSV example keeps it verbatim, so Jane Doe's row shows as an invalid phone in the import preview; the e2e test fixes it inline (§8.4 AC).
- **Cross-tenant test.** The e2e test covers pages and route handlers (404 status). Server actions can't be called from Playwright without their build-time ids, so the integration suite calls every service as another user and expects `NotFoundError` (which the action wrapper turns into `notFound()`).
- **Toast.** "Toast" notices (e.g. a draft auto-discarded by a roster change) are rendered as an inline `role="status"` banner above the table.

## CSV import (M3)

- **Replace mode keeps the admin's own row** (`is_admin = true`). The include-me toggle owns that row; replace removes everyone else.
- **Import while locked** (append or replace) is blocked, since both change the roster (§7.2). A draft is discarded automatically.
- **Exclude lookups** match names in the file and, in append mode, existing participants. Error rows are skipped; exclusions from them and pointing at them are dropped in the browser before submitting, and the server re-validates the submitted rows all-or-nothing.
- **Duplicate-contact warnings** also compare against existing participants in append mode.
- **The audit `skipped` count** comes from the browser (it's informational; the server validates it as a non-negative integer).
- **File type** is checked by extension (`.csv` / `.txt`) and size ≤ 1 MB in the browser. The server caps the payload at 500 rows.

## Rules (M4)

- **Adding or removing an exclusion** follows the §7.2 roster rule: it discards a draft and is blocked while locked.
- **Draw settings** don't discard a draft. They are saved on the group as defaults for the next draw (§8.5).
- **N's upper bound** is `max(1, min(10, participants − 1))` at save time; the draw re-checks it against eligible participants.
- **Mutual chips** list the pair alphabetically by giver; deleting one deletes both directions.

## Draw engine (M5)

- **Time budget clock.** The engine uses `performance.now()` (never `Date` or `Math.random`) only to enforce `timeBudgetMs`. Output is deterministic for (sorted input, seed, `ENGINE_VERSION`) unless the budget runs out.
- **Lazy rejection sampling.** Each rejection try shuffles Fisher–Yates from the front and stops at the first disallowed edge. Accepted permutations are exactly the ones a full shuffle would accept, so the result stays exactly uniform (the 90,000-run smoke test passes).
- **Single-chain fallback** adds a step before the spec's DFS: take a valid draw from the guided method and splice its loops together (swap two receivers on different loops when both new edges are allowed), up to 20 covers. Plain DFS backtracking timed out on dense household graphs in the property test.
- **`DrawResult` extension.** Failures may carry `degree: { side, id, count }` when the simple degree check (§10.6 step 1) found the cause, so the UI can say "{name} can only give to {k} people" or "can only receive from {k} people". For a receiver, `blockingGivers` lists the people who can give to them.
- **`noSwaps` with a 2-person single chain** returns `SWAP_RULE_UNSATISFIED` (the only 2-loop is a swap).
- **`inputs_hash`** is computed in the server action as SHA-256 of `canonicalInput(input)`, which the engine exports; the engine itself does no hashing.

## Draw lifecycle (M6)

- **Server re-check.** After the engine succeeds, `violation()` in `src/lib/services/draws.ts` independently re-checks every rule (self, household, exclusion, enforced repeat-avoidance, degree N, duplicates, noSwaps, single chain) before anything is saved. Swaps go through the same check, using the options frozen on the draw.
- **Concurrent `createDraw`.** Serialised by the group row lock; the second call sees the existing draft and fails with "This group already has a current draw." The `one_current_draw` index is the backstop. Tested with two parallel calls.
- **`N` too large for the current roster** (e.g. people removed after settings were saved) is refused before running the engine, with a pointer to the Rules tab.
- **Swap dialog** lists every assignment as "Giver → Receiver"; picking two swaps their receivers.
- **"Discard"** uses a native `confirm()`. Lock, start-new and cancel use dialogs; cancel requires the group name.
- **Export and print** are available only for a locked draw (404 otherwise, same as for other owners).
- **WhatsApp link** uses the participant's phone when present, otherwise `wa.me/?text=…` (§8.6).
- **The admin's blurred receiver** uses `aria-hidden` on the blurred text and a "Reveal mine" button labelled "Reveal mine: show who I give to".

## Reveal page (M7)

- **Status codes.** Unknown or malformed tokens return 404 with the neutral page. Revoked links and cancelled or archived draws return 200 with the same neutral page, so the page never says why (§8.7).
- **Locale on the reveal page** comes from the first `Accept-Language` entry (the page is server-rendered with no client JS); dates are formatted in UTC so the stored day doesn't shift.
- **"Opened"** was set on the first GET of an active link, so link previewers could trigger it. Superseded in the redesign: see "Link previews and SEO".
- **Reissue** lives in the locked view next to Copy link / WhatsApp, behind a `confirm()`.
- **Phase 1 e2e and swaps.** With the spec's example CSV plus a mutual exclusion, every valid draw differs from every other in at least three places, so no single swap is valid. `e2e/phase1.spec.ts` attempts a swap and accepts the server's refusal; `e2e/draw.spec.ts` covers an accepted swap on a looser group.
- **The Stop-messages footer link** (§8.7) is Phase 2 and isn't rendered.

## Landing, legal, accessibility (M8)

- **Legal pages** are plain templates marked "pending legal review" (gate G8). They cover the organizer's responsibility for participants' consent, use limited to running the draw, sub-processors (Vercel, Neon, Resend) and retention.
- **Landing page** pricing says the paid tier is "coming soon"; there are no prices in Phase 1.
- **Contrast fix.** The light-theme `--destructive` token is darkened from shadcn's default to `oklch(0.505 0.213 27.518)` (about Tailwind red-700) so destructive buttons on their 10% tint meet AA.
- **Accessibility checks.** `e2e/a11y.spec.ts` runs axe-core (WCAG 2.1 A/AA) on every main page and checks there's no horizontal page scroll at 360 px. `scripts/lighthouse-a11y.mts` runs Lighthouse's accessibility category; the M8 run scored 100 on all 12 main pages.
- **Lighthouse runs against the dev server** with Playwright's bundled Chromium. Accessibility scores don't depend on build mode.

## Redesign, link previews and SEO

- **"Opened" means revealed.** The reveal page is read-only; the first tap on Reveal records `first_opened_at` through a server action. WhatsApp, iMessage and Slack fetch the page to build previews, and that no longer counts as an open.
- **Reveal-link previews** carry the person's first name, group, budget and date, plus a 1200×630 image (`r/[token]/opengraph-image.tsx`). They never contain the receiver. Inactive links get a neutral card.
- **`/r/` is not blocked in robots.txt.** Some preview bots (X's) obey robots.txt, so blocking it would remove their cards. Reveal links stay out of search through the `noindex` meta tag and `X-Robots-Tag` header.
- **Indexing.** Only the landing page, sign-up, log-in and legal pages are indexable. The app and the other auth pages are `noindex`. The landing page carries WebApplication and FAQPage JSON-LD. Lighthouse SEO and best-practices scored 100 on every public page.
- **Share images use Geist Regular** (bundled with `next/og`), so no font files are shipped.

