# ilag

Prototype of the ilag application.

- `prototype/` — the original clickable HTML prototype. Reference/spec only; not part of the build. Published to <https://digdir.github.io/ilag/> on every change.
- `src/cms/` — Payload 3 (on Next.js 16), admin UI and REST/GraphQL API.
- `src/web/` — Astro 7 frontend (SSR via `@astrojs/node`).
- `src/shared/` — generated Payload types + the REST client (`@payloadcms/sdk`) shared by the frontend.
- `agent/` — an [agentctl](https://github.com/digdir/digdir-agents/tree/main/agentctl) Agent for developing ilag in a sandbox; see [`agent/README.md`](agent/README.md).

## Requirements

- Node 24 (`nvm use` — pinned in `.nvmrc`; Astro 7 requires >= 22.23.4)
- pnpm 12
- Docker (PostgreSQL only)

## Getting started

```bash
nvm use
pnpm install
pnpm setup      # creates .env files, generates a PAYLOAD_SECRET
pnpm db:up      # PostgreSQL 17 in Docker on localhost:5432
pnpm dev        # CMS on :3000, frontend on :4321
```

On first run, open http://localhost:3000/admin to create the first user, who
becomes an administrator. Every page on http://localhost:4321 needs a login;
the front page then verifies that the frontend can reach the CMS.

## Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Run CMS and frontend together |
| `pnpm dev:cms` / `pnpm dev:web` | Run one of them |
| `pnpm dev:wt [worktree]` | Move both dev servers to the worktree you are in, or to `[worktree]`, in the background; see [Switching worktrees](#switching-worktrees) |
| `pnpm dev:status` / `pnpm dev:logs` | Which checkout serves :3000 and :4321 / follow their output |
| `pnpm dev:stop` | Stop both dev servers, in whichever checkout they run (Astro can run as a detached daemon, so Ctrl+C alone may leave it running) |
| `pnpm build` | Production build of both |
| `pnpm setup` | Create missing `.env` files from the examples (safe to re-run) |
| `pnpm db:up` / `pnpm db:down` | Start/stop PostgreSQL |
| `pnpm db:reset` | Drop the volume and start a fresh database |
| `pnpm db:seed` | Fill the database with test data: an administrator (`admin@example.com`, password `ilag`), users for a teamleder, a teameier, an enhetsleder, a redaktør, HR and someone responsible for tools (see `users` in `src/cms/scripts/seed-data.ts`, same password), locations, roles and teams, and units and people imported from the files in `src/cms/scripts/seed-files/`. The imports mark other units and people inactive |
| `pnpm db:seed:reset` | Delete the test data and create it again |
| `pnpm db:seed:clear` | Delete the test data, and leave everything else |
| `pnpm generate:types` | Regenerate Payload types into `src/shared` |
| `pnpm make-admin <email>` | Make an existing user an administrator |
| `pnpm lint` | ESLint for the CMS |
| `pnpm check:web` | Type-check the frontend (`astro check`); `astro dev` and `astro build` don't |
| `pnpm check:cms` | Type-check the CMS, its tests and scripts (`tsc`); `next dev` doesn't, and ESLint isn't type-aware |
| `pnpm test` | All non-browser tests (CMS + frontend) |
| `pnpm test:int` | CMS integration tests (vitest, Payload Local API) |
| `pnpm test:web` | Frontend render tests (vitest, Astro container API) |
| `pnpm test:e2e` | End-to-end tests (Playwright, needs browsers installed) |

## Switching worktrees

`pnpm dev:wt` moves the dev servers to the
[Git worktree](https://git-scm.com/docs/git-worktree) you run it in (or the one
you name, as in `pnpm dev:wt begreper`): it stops them wherever they run and
starts them there in the background, still on :3000 and :4321. The first time, a
worktree still on `ilag_dev` gets a database of its own, `ilag_<worktree>`, so
branches don't drop each other's tables. It starts empty, not as a copy of
`ilag_dev`, which may hold another branch's tables. A worktree database with no
users gets the test data from `pnpm db:seed` once the CMS has loaded, so you can
log in as `admin@example.com`.

## Test data in a test environment

Where `TEST_DATA=on`, as in tt02, administrators get a **Testdata** page in the
admin panel (under «Testmiljø»). Tick the parts you want and click **Legg inn
testdata** or **Fjern testdata**.

- No users are created.
- Removing deletes only what the page added, and keeps records that have been
  edited or that other data still uses.

To try it locally, set `TEST_DATA=on` in `src/cms/.env`.

## Ports

| Service | Port |
| --- | --- |
| PostgreSQL | 5432 |
| Payload / Next.js | 3000 |
| Astro | 4321 |

## Tests

`pnpm test` runs both non-browser suites:

- `pnpm test:int` — CMS integration tests using Payload's Local API directly. No
  dev server needed, but the database must be up. They run in a database of
  their own, `<your database>_test` (`ilag_dev_test`), which they drop and
  create on every run, so they never touch your development data.
- `pnpm test:web` — frontend tests that render `.astro` pages through Astro's
  container API with `fetch` stubbed, so they need neither a server nor a database.
  They cover the seam to the CMS: the URL that gets requested, the rendered
  result, and the failure path when the CMS is unreachable.

`pnpm test:e2e` drives a real browser against the CMS and reuses a dev server on
:3000 if one is running. Install the browser once first:

```bash
pnpm --filter cms exec playwright install chromium
```

The e2e tests seed and then delete a `dev@payloadcms.com` user in whatever
database `DATABASE_URL` points at, so don't run them against anything but a
local database.

CI (`.github/workflows/ci.yml`) runs `pnpm lint`, `pnpm check:web`, `pnpm check:cms`, `pnpm test` and `pnpm test:e2e`
on every pull request to `main`, each against its own throwaway PostgreSQL.

## Login

Nothing is available without logging in (NF-11). The reasons for the design
are in [ADR-0001](docs/adr/0001-login-and-sessions.md). Payload owns the session: the
Astro middleware (`src/web/src/middleware.ts`) asks Payload who the
`payload-token` cookie belongs to and sends everyone else to `/logg-inn`. What a
logged-in user may see is decided by the collections' access functions.

- **Entra ID** (NF-02) is the main way in. The CMS runs the OpenID Connect flow
  (`src/cms/src/auth/`) and creates the user on their first login. Someone whose
  email matches an existing user gets linked to that user. Its button reads
  «Logg inn med Digdir-bruker», the name people know the account by.
- **Email and password** (NF-12) is Payload's own login, the fallback for when
  Entra ID doesn't work, meant for the break-glass account (ADR-0002). Users
  created by Entra ID have a random password, so this only works for users an
  administrator has given a password. Its form is on `/logg-inn/reserve`,
  which nothing links to; `/logg-inn` only shows it when no provider is
  configured, as in local development. People who can't log in are told to
  contact drift@digdir.no. The reasons are in
  [ADR-0017](docs/adr/0017-break-glass-login-on-its-own-page.md).

Someone already signed in to Microsoft doesn't see `/logg-inn`: it sends them
to Entra ID with `prompt=none`, and they come back logged in. Anyone else lands
on the login page as usual. It doesn't try again within a minute, after a
failed login, or after logging out. The reasons are in
[ADR-0012](docs/adr/0012-silent-login-with-entra-id.md).

Only administrators use the admin panel and change users and media. The first
user in an empty database becomes one; make others with `pnpm make-admin
<email>` or in the admin panel. Users from before roles existed have no role,
so run `pnpm make-admin` for yourself once.

To log in with Entra ID locally, set `ENTRA_TENANT_ID`, `ENTRA_CLIENT_ID` and
`ENTRA_CLIENT_SECRET` in `src/cms/.env`; ask the team for the values. The app
registration has `http://localhost:3000/api/brukere/oauth/entra/callback` as a
redirect URI, and the optional claims `given_name` and `family_name` in the ID
token (*Token configuration*), which fill in the user's first and last name on
every login. Without them only email and password is offered. The tests run
the Entra ID flow against a mock provider, so they don't need them.

Pages that read from the CMS pass the visitor's session on, so Payload's access
control applies: `sdk.find({ collection: 'personer' }, { headers: authHeaders(cookie) })` from
`@ilag/shared`. Payload ignores its cookie on server-to-server requests, so
`authHeaders` sends the token in the `Authorization` header instead.

## Imports

Units and people come from SAP through Ansattmottak, which posts a CSV file to
`POST /api/enheter/import` or `POST /api/personer/import`. The design is in
[ADR-0003](docs/adr/0003-imports-from-the-authoritative-source.md), and the
files are described in the [unit](docs/integrations/unit-import.md) and
[people](docs/integrations/people-import.md) contracts. The code is in
`src/cms/src/imports/`. To send a file by hand, use
[`Send-IlagImport.ps1`](docs/integrations/Send-IlagImport.ps1): it posts the
file to tt02 unless given `-BaseUrl`, and prints the result.

- **The integration user** sends the files. In the admin panel, create a user
  under *Brukere* with a long random password, give it only the role
  *Integrasjon*, tick *Enable API Key* and copy the key before you save. It can
  call the import endpoints and nothing else, and cannot log in.
- **Import runs** (*Importkjøringer*) show every file that arrived, what it
  changed and any errors. A file with fewer than half as many units or people as
  are active is held: set its status to *I kø* to apply it.
- **Jobs** run in the CMS every 10 seconds, in the `imports` queue. People files
  are removed from their runs after 90 days; unit files are kept.

To try it locally, post a file with the key:

```bash
curl -X POST http://localhost:3000/api/enheter/import \
  -H "Authorization: brukere API-Key <key>" \
  -H "Content-Type: text/csv; charset=utf-8" \
  --data-binary @enheter.csv
```

## Database schema

In development the Postgres adapter pushes the schema from the collection configs
on startup — no migration files needed while the content model is in flux. Before
anything is shared or deployed, snapshot it:

```bash
pnpm --filter cms payload migrate:create
```

and run `pnpm --filter cms payload migrate` on deploy with push disabled.

## Telemetry

Both apps send traces, metrics and logs with OpenTelemetry when
`OTEL_EXPORTER_OTLP_ENDPOINT` is set, and nothing otherwise
(`src/shared/src/telemetry.ts`). [`syncroot/README.md`](syncroot/README.md)
describes it in tt02 and prod.

Telemetry must not contain personal data. `src/shared/src/redact.ts` removes
query strings, who a page is about, IP addresses, browsers, email addresses and
values from the database before anything is sent. It can't recognise names in
free text, so never log them. A new page or endpoint about a person needs a
rule there.

To see it locally, start Grafana with a collector, on
<http://localhost:3001>:

```bash
podman run --rm -p 3001:3000 -p 4318:4318 docker.io/grafana/otel-lgtm
```

Add `OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318` and
`OTEL_SERVICE_NAME=ilag-cms` to `src/cms/.env` and restart the CMS. The frontend
sends only from its build: run
`OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318 OTEL_SERVICE_NAME=ilag-web node --import ./telemetry.ts dist/server/entry.mjs`
in `src/web` after `pnpm --filter web build`.

## Environment variables

`pnpm setup` creates both `.env` files from the committed `.env.example`
templates and generates a `PAYLOAD_SECRET` for this machine. Existing files are
left alone, so it is safe to re-run.

`PAYLOAD_SECRET` is not shared between developers: it signs session tokens and
encrypts encrypted fields, so each environment has its own. Changing it after
the fact logs everyone out and makes existing API keys and encrypted values
unreadable, so keep it stable once an environment is running.

The database credentials in the examples are local-only throwaways that match
`docker-compose.yml`.
