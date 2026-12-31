# ilag

Prototype of the ilag application. See README.md for the full setup.

## Layout

- `src/cms` — Payload 3 on Next.js, admin panel and REST/GraphQL API
- `src/web` — Astro frontend, SSR, reads the CMS over REST
- `src/shared` — generated Payload types + REST client (`@payloadcms/sdk`), imported as `@ilag/shared`
- `docs/specification/kravspesifikasjon.md` — the requirements specification
  (Norwegian). The intention and starting point for the implementation, not a
  fixed contract. See «Specification» below before changing it.
- `docs/specification/decisions.md` — log of why the specification has changed.
- `docs/adr/` — architecture decision records: why ilag is built the way it is.
- `docs/integrations/` — contracts for systems that send data to ilag.
- `prototype/` — the original clickable HTML prototype. Use it for look, flow and
  wording, not as the specification. Never modify it.
- `agent/` — the agentctl Agent for developing ilag in a sandbox. See `agent/README.md`.

## Specification

`docs/specification/kravspesifikasjon.md` describes the intention behind ilag and
is the starting point for the implementation. It is the master copy of the
specification and is owned by Organisasjonslæring (VSU). It is a good start, but
requirements will change as we build, test with users and learn. If a Word version
is needed, generate it from the markdown
(`pandoc docs/specification/kravspesifikasjon.md -o kravspesifikasjon.docx`); never
edit a Word copy and treat it as the source.

- **Change the specification when the implementation changes it.** When the
  implementation needs to differ from a requirement — because it is unclear, turns
  out to be wrong, or a better solution emerges — update
  `docs/specification/kravspesifikasjon.md` so it describes what we actually build.
- **Make specification changes visible.** Put changes to the specification in their
  own commit, separate from code, and list the affected requirement IDs in the PR
  description. Add an entry to `docs/specification/decisions.md` with the reason.
  Keep existing requirement IDs stable: change the text of a requirement rather
  than renumbering, and mark removed requirements as removed instead of reusing
  their IDs.
- **Order of precedence.** An explicit instruction from the user comes first, then
  the specification, then the prototype.
  The prototype is useful for layout, interaction and texts, but it is older than
  most decisions. When the specification and the prototype disagree, follow the
  specification and mention the difference.
- **Safeguards are not a starting point.** Requirements that restrict access to or
  sharing of personal data (`AL-04`, `TO-13`, `NF-09`, `NF-10`, `AI-03`) only change
  when the user explicitly asks for it, and the change must be logged in
  `docs/specification/decisions.md`. Never relax them to simplify an implementation.
- **Requirement IDs.** Every requirement has an ID (e.g. `TO-01`, `AL-04`, `NF-09`).
  Reference the ID in commit messages, PR descriptions and test names for the code
  that implements it.
- **Priorities.** `Må`, `Bør` and `Kan` are MoSCoW (must, should, could). Build `Må`
  before `Bør` and `Bør` before `Kan` within a functional area.
- **Safeguards ship with the feature.** Some `Må` requirements restrict a feature
  that is itself `Bør` or `Kan` (allocation visibility, the personal user manual in
  the team contract, analytics, the AI assistant). Implement the restriction in the
  same change as the feature, never as a follow-up.
- **Access control lives in Payload.** Enforce visibility and edit rights in the
  collection access functions. Hiding a field or button in the frontend is not
  access control.
- **Read as the visitor.** Astro pages fetch from the CMS with the visitor's
  session (`authHeaders` from `@ilag/shared`), never with an API key or a
  service account, so the access functions see who is asking. See «Login» in
  README.md.
- **Open questions are not ours to decide.** The section «Åpne avklaringer» lists
  questions that need decisions outside the team. If a task depends on one of them,
  stop and ask instead of picking an answer in code.
- **Personal data.** Do not send personal data about employees to third parties
  (analytics, language models, external APIs) beyond what the specification allows.

### Known differences between prototype and specification (2026-10-24)

Follow the specification here, not the prototype, unless the specification is changed:

| Area | Prototype | Specification |
| --- | --- | --- |
| Folk / allocation | Visible and editable by everyone; shows an even split when nothing is registered | Visible only to the employee, team lead, team owner and line manager (`AL-04`); show nothing until allocation is registered |
| Team contract | Personal user manual visible to everyone | Visible only to team members (`TO-13`) |
| Analytics | Sends names of viewed colleagues; tracks after the user declines | No personal data about others (`NF-09`); anonymous without identifiers after decline (`NF-10`) |
| Innsatsområde | Status page about an ongoing decision | A text and an overview of focus areas, owner and linked teams (`IO-01`–`IO-07`); linked teams are not built yet |
| Tools | «Ansvarlig» shows a unit and a contact person | One responsible person, who may edit the tool (`VK-09`, `VK-10`) |
| Team data | Imported from Baksia | Baksia is not a data source; the data in the prototype is test data |
| Employees and units | Built from team members; units mostly missing | Fetched automatically from the HR system or Entra ID (`NF-07`, open question 6) |
| Tilbakemeldinger | Sent to an overview visible to everyone, with the sender's name | Visible only to administrators and the reporter, to teameier and teamleder for membership, and to redaktører for a new tool (`TB-02`); no overview (`TB-04` removed); anonymous unless the reporter may be contacted (`TB-05`) |
| Porteføljestyring | Explanatory page with a fixed model | A text, a model of the three levels and links, all edited in the admin panel (`PS-01`, `PS-02`); do not build more until open question 5 is settled |
| Name | Saman | ilag, always lowercase, also at the start of a sentence |

Remove a row when the prototype has been updated.

## Architecture decisions

`docs/adr/` records technical decisions; see `docs/adr/README.md` for when and how.

- **Follow accepted records.** Code that goes against an accepted record needs a
  new record that supersedes it, not a quiet exception.
- **Don't build proposed records.** A record with the status Proposed is still
  being discussed. Implement it only once it is Accepted.
- **Write a record** when a change makes a decision that is hard to reverse or
  picks one of several reasonable options, and propose it in its own pull
  request before the implementation.

## Endringer i ilag

The front page lists what is new to use in ilag (FS-06). Each change is a
markdown file in `src/web/src/content/endringer/`, written in the pull request
that makes it (ADR-0011).

- **When.** Add a file when the pull request adds or changes something readers
  see or use on the site: a new page, a new feature on a page, a clearly
  different way of doing something. Not for the admin panel, the backend,
  imports, refactors, dependencies, tests, CI, documentation or small fixes.
  When in doubt, ask whether a reader would notice and care.
- **The file.** `YYYY-MM-DD-short-name.md`, with today's date and a short
  English name in kebab-case. The frontmatter has `date`, `title` and, if the
  change has a page, `href`: a path in ilag, such as `/verktoy/veiviser`, or an
  `https://` address. A body below the frontmatter is optional, for a few
  sentences more; nothing shows it yet.
- **The text.** One short sentence in plain bokmål, from the reader's side:
  what they can now do or find. No requirement IDs, technical terms or names of
  components. Write «ilag» in lowercase.
- **In the pull request.** Mention the entry in the description, so the
  reviewer reads its wording. If the pull request waits, move the date to the
  day it is merged.

```markdown
---
date: 2026-11-27
title: Nå kan du søke i hele ilag fra toppen av hver side.
---
```

## Before running anything

On a developer machine, run `nvm use` first. The repo needs Node 24 (`.nvmrc`); the
default nvm alias on this machine is 22, and Astro refuses to start on it. In the
agent sandbox Node 24 is the system default and there is no nvm, so skip this step.

Use pnpm, never npm or yarn. Scripts live at the repo root — run them from there,
not from inside `src/*`.

## Ports

CMS `:3000`, frontend `:4321`, PostgreSQL `:5432` (Docker).

## Commands

| Command | Notes |
| --- | --- |
| `pnpm setup` | Creates `.env` files. Safe to re-run. |
| `pnpm db:up` | Starts PostgreSQL. `db:reset` destroys the volume and all data. |
| `pnpm db:seed` | Test data: units and people from `src/cms/scripts/seed-files/*.csv` through the import, the rest from `seed-data.ts`, and the administrator `admin@example.com` with the password `ilag` (the other users in `seed-data.ts`, such as the redaktør `redaktor@example.com` and HR `hr@example.com`, have the same password). `db:seed:reset` recreates it, `db:seed:clear` deletes it. Refuses when `NODE_ENV` is production. |
| `pnpm dev` | Both apps. `pnpm dev:stop` stops leftovers. |
| `pnpm dev:wt [worktree]` | Moves both dev servers to the worktree you are in (or `[worktree]`) in the background, on :3000 and :4321. A worktree on `ilag_dev` first gets its own empty database, `ilag_<worktree>`, and a worktree database with no users is seeded. `pnpm dev:status`, `pnpm dev:logs`, `pnpm dev:stop`. |
| `pnpm lint` | ESLint for the CMS. |
| `pnpm check:web` | Type-checks the frontend (`astro check`). Dev and build don't. |
| `pnpm check:cms` | Type-checks the CMS with its tests and scripts (`tsc`). Dev doesn't, and ESLint isn't type-aware. |
| `pnpm test` | CMS integration + frontend tests. Needs the database up. |
| `pnpm test:e2e` | Playwright. Needs `pnpm --filter cms exec playwright install chromium` once. |
| `pnpm generate:types` | Run after every change to a collection — regenerates types and copies them into `src/shared`. Then update the seed data. |
| `pnpm migrate:create <name>` | Run after every change to a collection, with `generate:types`. Payload writes the migration to `src/cms/src/migrations/`; `<name>` is a short label for the file, such as `add-team-links`. |
| `pnpm generate:theme` | Regenerates the Designsystemet theme from `src/web/designsystemet.config.json`. |
| `pnpm make-admin <email>` | Makes an existing user an administrator. |

## Database schema

Development uses the Postgres adapter's push mode: schema changes in collection
configs are applied on startup, with no migration files. Adding fields is safe;
removing a field or collection drops its column or table and the data in it.

Deployed environments run the migrations in `src/cms/src/migrations/` on
startup instead. Make them only with `pnpm migrate:create <name>`, which runs
Payload's generator for the schema `ilag`; never write or edit the SQL or the
snapshot by hand. CI fails when a collection changed without a migration. A
data migration is code added to the `up` and `down` of a generated migration.

Keep the test data in step with the collections. When a collection or field is
added, renamed or removed, update `src/cms/scripts/seed-data.ts` (and `src/cms/src/seed/seed.ts`
if needed) in the same change, and check it with `pnpm db:seed:reset`. A new
collection gets test data there too, unless it is filled some other way. Units
and people come from the CSV files in `src/cms/scripts/seed-files/`, in the
format of the [import contracts](docs/integrations/), and go through the import:
change the files, not the collections, and keep them in step with the contracts.
`enheter.csv` is Ansattmottak's first example org file, in the current format;
`personer.csv` is made up.

## Conventions

- Collections have a Norwegian `slug` and Norwegian `labels`, which show in the
  admin panel and the REST/GraphQL API, and an English `dbName` for the table:
  `slug: 'lokasjoner', dbName: 'locations'`. Field names and the TypeScript
  interface (`typescript.interface`) stay in English.
- Put small functions that can be reused and don't depend on a collection in
  `src/cms/src/utils/`, one file per topic (such as `codes.ts` for making and
  checking codes), not in the collection config. Hooks, validation messages and
  access functions tied to one collection's fields stay with that collection;
  access helpers go in `src/cms/src/access/`. Check `utils/` before writing a
  helper that may already exist, and avoid a catch-all `utils.ts`.
- `.env` files are per machine and never committed. `PAYLOAD_SECRET` is generated
  per environment; changing it logs everyone out and makes encrypted values and
  API keys unreadable.
- The frontend uses [Designsystemet](https://designsystemet.no) (`NF-04`): the
  `ds-*` classes and data attributes from `@digdir/designsystemet-css`, with
  behaviour from `@digdir/designsystemet-web`. Pages go in `src/web/src/layouts/Layout.astro`,
  which loads both. Look components up in <https://designsystemet.no/llms.txt>
  (add `.md` to any page URL) instead of guessing class names, and use `--ds-*`
  tokens for your own styles.
- Look Astro up in the Astro docs MCP server (`astro-docs` in `.mcp.json`) instead
  of answering from memory: the frontend is on Astro 7, and its APIs change between
  majors.
- The e2e tests write to whatever `DATABASE_URL` points at — they seed and delete
  a user and a media document. Local databases only. They find elements by
  role, label or text before `data-testid`, like the frontend's render tests
  (see «Finding elements in tests» in `src/web/CLAUDE.md`).

## Branches

Name branches `<type>/<short-description>`, or `<type>/<issue>-<short-description>`
when there is an issue: lowercase kebab-case, in English, describing the change.
One branch per PR, deleted after merge.

| Type | For | Example |
| --- | --- | --- |
| `feat/` | New functionality | `feat/42-ansattmottak-batch-endpoint` |
| `fix/` | Bug fixes | `fix/media-upload-alt-text` |
| `docs/` | Documentation only | `docs/architecture` |
| `refactor/` | Restructuring without changing behaviour | `refactor/shared-rest-client` |
| `test/` | Adding or fixing tests only | `test/e2e-admin-login` |
| `chore/` | Tooling, dependencies, setup, CI | `chore/agentctl-setup` |
