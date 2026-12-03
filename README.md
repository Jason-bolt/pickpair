# PickPair

Random gift-exchange draws (Secret Santa style): households, exclusions, 1-to-N draws, private reveal links.
The spec is `PLAN.md`; every deviation and open-question choice is in `DECISIONS.md`. Phase 1 (M0–M8) only.

## Run locally

Requirements: Node ≥ 20.9 (developed on 25, CI uses 22 LTS) and Docker.

```bash
npm install
cp .env.example .env   # then set BETTER_AUTH_SECRET (openssl rand -base64 36)
docker compose up -d   # Postgres 16 on 127.0.0.1:54329 (dev + test databases)
npm run db:migrate
npm run dev            # http://localhost:3000
```

With `RESEND_API_KEY` unset, verification and reset emails are not sent: open
`http://localhost:3000/dev/last-email?to=<your email>` to click the link.

## Checks

| Command | What |
| --- | --- |
| `npm run typecheck` | `next typegen` + `tsc` |
| `npm run lint` | ESLint |
| `npm test` | Unit and property tests (engine, CSV, phone, tokens, export) |
| `npm run db:migrate:test && npm run test:int` | Integration tests against `pickpair_test` |
| `npm run test:e2e` | Playwright (starts its own dev server on :3100 against the test DB) |
| `npm run a11y:lighthouse` | Lighthouse accessibility scores; needs a server on :3100 using the test DB and `CHROME_PATH` |
