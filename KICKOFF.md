# Kickoff brief: build PickPair Phase 1 (M0–M8)

Build PickPair Phase 1, milestones **M0 through M8**, exactly as specified in `PLAN.md` in this folder. Read `PLAN.md` in full first; it is the source of truth.

## What PickPair is

A web app for random gift-exchange draws (Secret Santa style).

- An admin signs up, creates a group, and adds participants by hand or by CSV.
- They set households and exclusions so certain people never draw each other.
- The app runs a fair 1-to-N draw: each person gives to N others and receives from N others.
- The admin always sees every pairing. Each participant gets a private reveal link.
- Phase 1 is the free tier. Phase 2 (paid email/SMS delivery) is **out of scope** for this build.

## How to work

- Follow the milestone order in `PLAN.md` §20. Do not start a milestone until the previous one's Definition of Done passes. Keep a task list of the milestones.
- Use **npm** (not pnpm) everywhere, including scripts and docs.
- **Don't delete or overwrite `PLAN.md` or `KICKOFF.md`.**
  - `create-next-app` refuses a non-empty folder. Scaffold into a temporary subfolder (e.g. `.scaffold/`), then move its contents up into this folder and delete the temp folder.
  - Afterwards, confirm both files are still here and unchanged.
- Before writing framework code, read the installed docs: `node_modules/next/dist/docs/`, Better Auth, Drizzle. Don't rely on remembered APIs.
- Git:
  - `git init` at M0.
  - Commit at the end of each milestone with a clear message.
  - Do **not** create a GitHub repo or push.

## Local-only setup

No external services are provisioned. The user chose this.

- **Database:** Postgres 16 via `docker-compose.yml`. Docker is installed and running on this Mac. Use it for dev and for the integration tests, with a separate test database.
- **Do not** link Vercel, provision Neon, or set up Resend. Drizzle must work with a plain `DATABASE_URL` so Neon can be swapped in later.
- **Email:**
  - If `RESEND_API_KEY` is set, send through Resend as the spec says.
  - If it's unset (the local default), log emails to the console and store recent emails in a table.
  - Expose them at a **non-production-only** `/dev/last-email` page. Playwright uses it to read verification links.
  - This deviates from §8.1/§12.1, so record it in `DECISIONS.md`.
- **BotID:** it's a Vercel feature. Make it a no-op locally if the package supports that; otherwise defer it and record that in `DECISIONS.md`.
- **Google sign-in:** stays off unless its env vars are set.
- **`.env.example`:** list every Phase 1 variable.
- **Node:** this machine has Node 25. Set `engines` to a version range that works, and say so if anything needs an LTS version.

## Decisions the spec doesn't cover

Choose the simplest option consistent with `PLAN.md` §3, record it in `DECISIONS.md`, and keep going. Only stop to ask the user when you are truly blocked.

## Done means (stop after M8)

- These all pass locally:
  - typecheck
  - lint
  - unit/property tests (including every engine test in §10.7)
  - integration tests
  - the Phase 1 Playwright e2e, including the cross-tenant 404 test and the reveal-page no-contact-data check
- Phase 2 (M9+) is **not** started.

## Final report

1. Each milestone's Definition of Done status, with a test output summary.
2. Everything deferred or deviated from, and why (also listed in `DECISIONS.md`).
3. How to run the app locally, with each command in its own bash block.
