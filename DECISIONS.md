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
