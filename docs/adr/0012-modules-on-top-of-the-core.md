# ADR-0012: Modules on top of the core

- **Status:** Proposed
- **Requirements:** OK-01 to OK-08, FS-01, AL-04, NF-09, NF-11
- **Related:** [ADR-0001](0001-login-and-sessions.md),
  [ADR-0003](0003-imports-from-the-authoritative-source.md),
  [ADR-0004](0004-payload-sdk-for-cms-reads.md),
  [ADR-0005](0005-team-editors-use-the-admin-panel.md),
  [ADR-0010](0010-search-with-payloads-search-plugin.md)

## Context

ilag as it is now is fairly generic: units, people, teams, roles, mandates,
principles, tools and concepts are things most public organisations have. We
want to add larger features on top of that core as **modules**, such as OKR
(3.11, OK-01 to OK-08) and hearings and their responses (høringer og
høringssvar), without building a monolith where everything is connected in
the database.

What we want from modules, in order:

1. **Different organisations pick different modules.** One organisation runs
   ilag with OKR, another with hearings, a third with neither.
2. **Other teams and suppliers can build modules**, not only the team that
   builds the core.
3. **Modules can be added and removed cleanly**, without touching the core's
   data.

Some things shape the choice:

- The CMS is Payload, with one PostgreSQL database through Payload's Postgres
  adapter, and schema push in development (see «Database schema» in
  `CLAUDE.md`). Payload's plugins (`(options) => (config) => config`) add
  collections, hooks, endpoints, jobs and admin components to one config,
  and one config has one database adapter.
- The adapter's `schemaName` puts all of a config's tables in one PostgreSQL
  schema, not one schema per plugin. It is marked experimental, and it only
  works when no other schema in the database has tables or enums with the
  same names, which every Payload app has (`payload_migrations`,
  `payload_preferences`, `payload_locked_documents`, `payload_jobs`).
- Payload keeps one migration history for a project, generated from its whole
  config.
- The frontend is Astro, which reads the CMS as the visitor (ADR-0001, point
  6) through Payload's SDK (ADR-0004). Its middleware recognises the visitor
  by asking the CMS's `/api/brukere/me` (ADR-0001, point 5).
- A module has to show up where the core is: in the menu, on the front page,
  in the search (ADR-0010) and on the pages of teams, units and people. OK-02
  shows a team's OKRs on its page, and OK-05 adds them up through a unit's
  subunits and teams, so a module also needs the core's structure.
- A module that reads people must keep the same safeguards as the core
  (AL-04, NF-09).

## Options

### Where a module's backend runs

- **A Payload plugin in the core's CMS, with no rules.** The simplest: one
  app, one admin panel, one login, and the core's access functions for free.
  But the module's tables are in the core's database, its `relationship`
  fields to the core are foreign keys, and nothing stops it from adding
  fields to core collections. Every installation has one schema and one
  migration history for the core and every module it has, so organisations
  that pick different modules have different schema histories. A plugin
  runs with full access to the database and to the Local API, so a module
  from another team can read anything, such as allocations.
- **A Payload plugin in the core's CMS, with rules.** As above, but the core
  never refers to modules, modules refer to the core by stable IDs instead of
  `relationship` fields, and lint rules keep modules away from the core's
  code. That keeps foreign keys out, but the schema and the migration history
  are still shared, and the rules are conventions that a plugin running with
  full access can break, by mistake or not.
- **A Payload app of its own for each module, with its own schema in the
  core's database.** Separate migrations, and a database role that cannot
  read the core's schema. But it depends on `schemaName`, which is
  experimental and does not yet work for several Payload apps in one
  database, since they have tables with the same names.
- **A Payload app of its own for each module, with its own database on the
  same PostgreSQL server (chosen).** The same separation without depending on
  `schemaName`: each module has its own migrations, its own database role,
  and can be removed by dropping its database. Nothing can join across. It
  costs more: an app to run for each module, an admin panel of its own, and
  the module has to recognise the core's users.

### How a module reaches the user

- **One Astro app that modules plug into at build time (chosen).** Each module
  ships an Astro integration that adds its pages, and a manifest the core
  reads to put the module in the menu, on the front page, in the search and
  on the pages of teams, units and people. One header, one login check, one
  look. A module's pages are built and deployed with the frontend, so
  modules follow the core's Astro version.
- **A frontend of its own for each module**, under a path such as `/okr`
  behind a reverse proxy. Modules deploy on their own. But each would repeat
  the header, the menu, the login check and the concept marking (ADR-0009),
  the look would drift, and a module's panel on a team's page would mean
  fetching HTML, with its CSS and scripts, from another app.

## Decision

A module is a backend, an Astro integration and a manifest. The core does not
know about any module, and modules reach the core only through a contract the
core publishes.

### Boundaries

1. **The core never refers to a module.** No core collection, page or test
   depends on one, so removing a module never touches the core.
2. **Modules refer to the core by stable IDs**, never by database ID or
   foreign key. Units and people already have IDs from the authoritative
   source (ADR-0003). Teams and roles get IDs of the same kind, which are
   never changed or reused.
3. **Modules read the core through the core's contract**, a versioned API for
   modules: units and their structure, people, teams, memberships and roles,
   and who the visitor is and what they may do. It holds only what the
   specification lets a module see, so it is never a way around AL-04 or
   NF-09. The contract is versioned with SemVer, and each module states the
   version it needs.
4. **The core tells modules about changes.** When a team is renamed or ends,
   or a person leaves, the core sends an event to the modules that want it,
   through the jobs queue the imports use. A module may keep copies of what it
   shows, such as a team's name, and updates them from the events. Units and
   people are marked inactive rather than deleted, as the imports do, and
   modules do the same with what they keep about them.

### The backend

5. **Each module runs as a Payload app of its own**, with its own database on
   the PostgreSQL server the core uses, its own database role, and its own
   migrations. A module is written as a Payload plugin against the core's
   contract, so how it runs is not built into its code.
6. **Module backends recognise the visitor as the frontend does.** The
   frontend sends the visitor's session to the module, which asks the core's
   `/api/brukere/me` who it belongs to and keeps the answer for a short time.
   No module reads as a service account on a visitor's behalf, so each
   module's own access functions decide what the visitor may see.

### The frontend

7. **One Astro app.** Each module has an Astro integration, which adds its
   pages with `injectRoute`. The modules in the distribution are listed in
   one file in the frontend.
8. **The core builds its menu and pages from the manifests.** A module's
   manifest gives its menu group, its panels on the front page and on the
   pages of teams, units and people, and its search.
9. **Panels are server islands** (`server:defer`) with a fallback, so a page
   renders without waiting for a module, and a module that is slow or down
   only leaves its own panel empty.
10. **Shared layout.** The layout, header, cards, concept marking and
    Designsystemet's setup move into a package, `@ilag/ui`, which module
    pages use too.
11. **Modules add no middleware.** The core's middleware decides who is logged
    in (NF-11). A module that needs to act on every request gets a narrow
    hook from the core instead.
12. **The search asks each module.** The header search (ADR-0010) still
    searches the core's index, and also asks each module's search, as the
    visitor, in parallel and with a short time limit. Its hits are shown
    grouped by type, as the core's are. Modules do not write to the core's
    index, which would put copies of their data and their access rules in the
    core's database.

### Turning modules on

13. **One build has every module; each installation turns on its own.** The
    frontend's image holds every module in the distribution, and
    `ILAG_MODULES` says which are on. A module that is off is left out of the
    menu, the pages and the search, and its pages answer 404. Its backend is
    simply not deployed, and its database not created.
14. **Modules are reviewed into the distribution**, by the team that keeps the
    core, like contributions to an open-source project. Modules from outside
    that review are not supported yet.

### The first module

15. **OKR is built as the first module**, as a separate Payload app from the
    start, to try the contract and find out what logging in, access and a
    second admin panel cost in practice. If that turns out to cost more than
    it gives, a new record changes how modules run, and the contract stays.

## Consequences

- Organisations can run different modules without different schemas in the
  core: a module is deployed or not, and has a database of its own or none.
- Teams other than the core's can build modules against a contract, with
  their own migrations and release pace, and a module cannot read the core's
  data except through the contract.
- Removing a module is dropping its database and leaving it out of
  `ILAG_MODULES`. The core does not change.
- The core needs a contract it has not had: a versioned API for modules, its
  events, and stable IDs for teams and roles. Changing it means a new version
  that modules move to, so what goes into it needs care.
- Each module is another app to deploy, monitor and upgrade. They share one
  PostgreSQL server, but not one Node process.
- Each module has an admin panel of its own, so people who edit both teams and
  OKRs switch between two. A module's admin panel must recognise the core's
  users: either it is served on the same site as the core, so it gets the
  core's cookie, or it runs the login flow itself (ADR-0001). The first module
  decides which.
- Every request to a module also asks the core who the visitor is. Keeping the
  answer for a short time keeps that cheap, but a user whose access is taken
  away keeps it in modules for that time.
- A module gets the visitor's session, so it could also use it against the
  core, with the visitor's rights. That is acceptable for modules reviewed
  into the distribution, and one more reason modules from outside the review
  would need tokens limited to the contract.
- Copies a module keeps of the core's data can fall behind if an event is
  lost. Modules must be able to fetch again from the contract.
- Data from modules cannot be joined with the core's in SQL. A report across
  core and modules goes through their APIs.
- Search hits from modules are ranked apart from the core's, since they come
  from different places.
- Modules follow the core's versions of Astro, for their pages, and of
  Payload, if they build on it. Upgrading these means upgrading the modules in
  the distribution at the same time.
- Server islands encrypt their props with a key from the build, so rolling
  deployments of the frontend need a fixed `ASTRO_KEY`.
- OKR is in the specification (3.11), so it is built as a module here, but its
  requirements do not change. OK-02, OK-05 and OK-07 decide what the contract
  must give about units and teams, and where OKR's panels go.
- Still open:
  - **How organisations run ilag.** If each runs its own installation, a
    module is turned on per installation as above. If one installation serves
    several organisations, it is turned on per organisation, and every
    collection needs access by organisation. That is a decision of its own.
  - **Login across apps in the long run.** Asking the core about every
    session is the simplest start. Tokens from Entra ID that modules check
    themselves would remove that dependency, but change ADR-0001.
  - **Modules from outside the review**, such as a supplier's product with a
    frontend of its own. They would get the contract over the network and no
    place in the frontend's build.
