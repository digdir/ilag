# ADR-0012: Modules on top of the core

- **Status:** Proposed
- **Requirements:** OK-01 to OK-08, FS-01, AL-04, NF-02, NF-09, NF-11, NF-12,
  NF-13
- **Related:** [ADR-0001](0001-login-and-sessions.md),
  [ADR-0002](0002-password-login-only-for-break-glass-accounts.md),
  [ADR-0003](0003-imports-from-the-authoritative-source.md),
  [ADR-0004](0004-payload-sdk-for-cms-reads.md),
  [ADR-0005](0005-team-editors-use-the-admin-panel.md),
  [ADR-0010](0010-search-with-payloads-search-plugin.md)

## Context

ilag as it is now is fairly generic: units, people, teams, roles, mandates,
principles, tools and concepts are things most public organisations have. We
want to add larger features on top of that core as **modules**, such as OKR,
where teams and units set objectives and key results for each tertial and
follow how confident they are of reaching them (OK-01 to OK-08), and
hearings and their responses (høringer og høringssvar), without building a
monolith where everything is connected in the database.

What we want from modules, in order:

1. **Different organisations pick different modules.** One organisation runs
   ilag with OKR, another with hearings, a third with neither.
2. **Other teams and suppliers can build modules**, not only the team that
   builds the core.
3. **Modules can be added and removed cleanly**, without touching the core's
   data.

Some things shape the choice:

- Each organisation runs an installation of its own. One installation never
  serves several organisations, so nothing in ilag needs access by
  organisation.
- People log in in more than one way. Entra ID, the login the organisation
  already has for its employees, is the main one (NF-02). Ansattporten is to
  be added as an alternative to Entra ID (NF-13, ADR-0001, point 3). Payload's
  own login, with a password on the Payload user, is the fallback for when
  Entra ID doesn't work (NF-12, ADR-0002). Every way ends in the same Payload
  session (ADR-0001, point 1).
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
  in the search across people, teams, units and content (FS-01, ADR-0010),
  and on the pages of teams, units and people. A team's and a unit's OKRs are
  to be shown on their pages (OK-02), and how confident teams are of reaching
  their key results is to be added up for a unit, with its subunits and the
  teams linked to it (OK-05), so a module also needs the core's structure.
- A module that reads data about people must keep the same safeguards as the
  core. A person's allocation, how their time is split between teams, may
  only be seen by the person, their team lead, their team owner and their
  line manager (AL-04). Personal data about colleagues is not passed on
  outside ilag: analytics, for example, may not record whom a user looked up
  (NF-09).
- Modules differ. OKR belongs closely to teams and units, is built by the team
  that builds the core, and is edited by the same people who edit teams
  (ADR-0005). Hearings may come with duties of their own, such as archiving
  and public access to records, may be answered by people outside the
  organisation, and may be built by a supplier.

## Options

### Two ways to run a module's backend

In both, the module is written as a Payload plugin. What differs is which app
the plugin is added to.

**An integrated module: a plugin in the core's CMS.** The module's plugin is
added to the core's `payload.config.ts`, as the search plugin is. Its
collections are tables in the core's database, its editors use the core's
admin panel, and visitors and editors are recognised by the core's session.

- It costs little: no app, admin panel or login of its own. People who edit
  both teams and OKRs do it in one place.
- Its tables are in every installation's schema, and its migrations are part
  of the core's, so organisations that don't use it still have its empty
  tables.
- It runs with the core's access to the database and the Local API. Rules can
  keep its code from reading the core directly, but the database doesn't
  stop it, so it must be trusted like the core's own code.
- It shares the core's process and Payload version: a mistake in it can slow
  down or stop the core, and the core and the module upgrade Payload
  together.

**A standalone module: a Payload app with a database of its own.** The
module's plugin is added to a Payload app of its own, with a database of its
own on the PostgreSQL server the core uses, a database role that can only
reach that database, and an admin panel of its own.

- Its data is apart from the core's. Nothing can join across, and its role
  cannot read the core's data, whatever its code does.
- It has its own migrations, deploys and Payload version, and is removed by
  dropping its database.
- It costs more: an app to deploy and run, an admin panel of its own, and it
  has to recognise the core's users (see below).

| | Integrated | Standalone |
| --- | --- | --- |
| Runs in | The core's CMS | A Payload app of its own |
| Data | Tables with the module's prefix in the core's database | A database of its own, with its own role |
| Migrations | Part of the core's | Its own |
| Admin panel | The core's | Its own |
| Login | The core's session | Asks the core, later tokens |
| Turned off | Tables stay, collections hidden and closed | Not deployed |
| Removed | A migration drops its tables | Its database is dropped |
| May read the core's data | Through the contract by rule, anything in fact | Only through the contract |
| Payload version | The core's | Its own |
| When it fails | Can affect the core | Affects only itself |

Two variants were turned down:

- **A plugin in the core's CMS with no rules**, with `relationship` fields to
  core collections and fields added to them. Foreign keys tie the module to
  the core, and it can't be removed or moved without changing the core.
- **A standalone app with its own schema in the core's database.** It depends
  on `schemaName`, which is experimental and does not yet work for several
  Payload apps in one database, since they have tables with the same names.
  A database of its own on the same server gives the same separation.

### Choosing between them

- **Every module integrated.** The cheapest, but every module is trusted with
  all of the core's data and shares its schema and process, which suits
  neither suppliers nor modules whose data must be kept apart.
- **Every module standalone.** The strongest separation, but a module that
  belongs closely to teams and is edited by the same people pays for an app,
  an admin panel and a login of its own without gaining much.
- **Both, chosen for each module (chosen).** Modules are written the same way
  against the core's contract, and each runs the way that fits it. A module
  can move from integrated to standalone later without being rewritten.

### How a standalone module recognises the visitor

- **Ask the core.** The module sends the visitor's session to the core's
  `/api/brukere/me`, as the frontend's middleware does. It works for every
  way of logging in today, since they all end in the same Payload session,
  and needs nothing new in the core. But every module depends on the core
  for every request, and gets a session it could use against the core.
- **One token from the core for every login.** The core issues a short-lived
  token for each module, whatever way the visitor logged in, and publishes
  the keys to check it with. Modules trust one issuer. But the core becomes a
  token service of its own, and Entra ID's tokens are not used where they
  could be.
- **Tokens from Entra ID, and from the other ways of logging in, checked by
  the module (chosen for the long run).** A module checks the token itself,
  against the keys its issuer publishes, without asking the core. Entra ID is
  the main issuer. Ansattporten issues tokens of its own, and a password
  login, which has no outside issuer, gets a token from the core. A module
  trusts a short list of issuers instead of one.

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
core publishes. Each module's backend runs either integrated in the core's
CMS or standalone with a database of its own, by the rules below. The
frontend is the same for both.

### Boundaries, for every module

1. **The core never refers to a module.** No core collection, page or test
   depends on one, so removing a module never touches the core.
2. **Modules refer to the core by stable IDs**, never by database ID or
   foreign key. Units and people already have IDs from the authoritative
   source (ADR-0003). Teams and roles get IDs of the same kind, which are
   never changed or reused.
3. **Modules read the core through the core's contract**, a versioned API for
   modules: units and their structure, people, teams, memberships and roles,
   and who the visitor is and what they may do. It gives a module only what
   the visitor may see in the core, and never more about a person than that
   person's own page shows. A person's allocation, for example, only reaches
   the person, their team lead, their team owner and their line manager
   (AL-04). A module passes no personal data about colleagues on outside
   ilag, such as to analytics (NF-09). The contract is versioned with SemVer,
   and each module states the version it needs.
4. **The core tells modules about changes.** When a team is renamed or ends,
   or a person leaves, the core sends an event to the modules that want it,
   through the jobs queue the imports use. A module may keep copies of what it
   shows, such as a team's name, and updates them from the events. Units and
   people are marked inactive rather than deleted, as the imports do, and
   modules do the same with what they keep about them.
5. **A module's tables are its own.** Every table of a module starts with its
   prefix, such as `okr_`, and a module never adds fields, hooks or access
   rules to a core collection.

### Two ways to run a module

6. **Every module is a Payload plugin written against the contract**,
   whichever way it runs. The contract has two implementations: through
   Payload's Local API, as the visitor and never with `overrideAccess`, for
   integrated modules, and over the core's REST API for standalone ones.
   Checks in CI stop modules from importing the core's code and from
   `relationship` fields to core collections.
7. **An integrated module** is added to the core's CMS. Its tables are in the
   core's database and its migrations in the core's, its editors use the
   core's admin panel, and it recognises visitors and editors by the core's
   session.
8. **A standalone module** runs as a Payload app of its own, with its own
   database on the PostgreSQL server the core uses, its own database role,
   its own migrations and its own admin panel.
9. **A module is standalone if any of these is true**, and integrated if none
   is:
   - its data must be kept apart from the core's, such as for archiving,
     retention, public access to records or a higher security level
   - people outside the core's users use it, such as respondents from other
     organisations
   - a team other than the core's builds and releases it, at its own pace
   - it needs something of its own at run time, such as heavy jobs or
     scaling apart from the core

   The pull request that proposes a module says which way it runs and why.
10. **A module can move from integrated to standalone** by moving its tables
    to a database of its own and switching to the other implementation of the
    contract, without rewriting the module.

### Recognising the visitor

11. **An integrated module uses the core's session**, as the core's own
    collections do.
12. **To start with, a standalone module recognises the visitor as the
    frontend does.** The frontend sends the visitor's session to the module,
    which asks the core's `/api/brukere/me` who it belongs to and keeps the
    answer for a short time. That works for every way of logging in. No module
    reads as a service account on a visitor's behalf, so each module's own
    access functions decide what the visitor may see.
13. **In the long run, standalone modules check tokens themselves.** A visitor
    who logged in with Entra ID reaches a module with an Entra ID token issued
    for that module. A visitor who logged in with Ansattporten comes with a
    token from Ansattporten, and one who logged in with a password on the
    Payload user with a token signed by the core, which publishes its keys as
    the others do. A module checks the token against its issuer's keys, and
    finds the user in the core by the issuer and subject, which are the
    `identities` users already have (ADR-0001, point 3). The list of issuers
    and the checking live in one shared package, so a new way of logging in is
    added in the core and that package, not in each module. The move to tokens
    changes ADR-0001 and gets a record of its own.

### The frontend

14. **One Astro app.** Each module has an Astro integration, which adds its
    pages with `injectRoute`. The modules in the distribution are listed in
    one file in the frontend. A module's pages read its backend through a
    client from the module, as the visitor, so they don't depend on which way
    the backend runs.
15. **The core builds its menu and pages from the manifests.** A module's
    manifest gives its menu group, its panels on the front page and on the
    pages of teams, units and people, and its search.
16. **Panels are server islands** (`server:defer`) with a fallback, so a page
    renders without waiting for a module, and a module that is slow or down
    only leaves its own panel empty.
17. **Shared layout.** The layout, header, cards, concept marking and
    Designsystemet's setup move into a package, `@ilag/ui`, which module
    pages use too.
18. **Modules add no middleware.** The core's middleware decides who is logged
    in, and makes sure no page or content can be reached without logging in
    (NF-11). A module that needs to act on every request gets a narrow
    hook from the core instead.
19. **The search asks each module.** The header search (ADR-0010) still
    searches the core's index, and also asks each module's search, as the
    visitor, in parallel and with a short time limit. Its hits are shown
    grouped by type, as the core's are. Modules do not write to the core's
    index, which would put copies of their data and their access rules in the
    core's index.

### Turning modules on

20. **One build has every module; each installation turns on its own.** The
    frontend's image holds every module in the distribution, and
    `ILAG_MODULES` says which are on. A module that is off is left out of the
    menu, the pages and the search, and its pages answer 404. An integrated
    module that is off keeps its tables, but hides its collections in the
    admin panel, refuses all access, and runs no hooks or jobs. A standalone
    module that is off is not deployed, and has no database. Each organisation
    has its own installation, so a module is never on for one organisation
    and off for another in the same installation.
21. **Modules are reviewed into the distribution**, by the team that keeps the
    core, like contributions to an open-source project. Modules from outside
    that review are not supported yet.

### The first modules

22. **OKR is the first module, and is integrated.** It is built by the core's
    team, belongs closely to teams and units, whose pages show their OKRs and
    whose confidence is added up through units and teams (OK-02, OK-05), and
    is edited by the people who edit teams, in the admin panel they already
    use (ADR-0005).
    None of the reasons in point 9 apply. Hearings look like a standalone
    module, and the first standalone module shows what logging in, access and
    a second admin panel cost in practice.

## Consequences

- Organisations can run different modules. A standalone module is deployed
  or not. An integrated module's tables are in every installation, empty
  where it is off, so the core's schema and migrations include every
  integrated module in the distribution.
- Teams other than the core's build standalone modules, with their own
  migrations and release pace, and those modules cannot read the core's data
  except through the contract.
- Removing a module leaves the core as it is: a migration drops an
  integrated module's tables, and a standalone module's database is dropped.
- The core needs a contract it has not had: a versioned API for modules, its
  events, and stable IDs for teams and roles. It has two implementations,
  which must give the same answers, so they share one set of tests. Changing
  the contract means a new version that modules move to, so what goes into it
  needs care.
- Integrated modules keep to the boundaries by checks and review, not by the
  database. A mistake in one can affect the core, and they upgrade Payload
  with the core.
- Each standalone module is another app to deploy, monitor and upgrade. They
  share one PostgreSQL server, but not one Node process.
- Each organisation runs the core, its modules and a PostgreSQL server of its
  own, and upgrades when it chooses. The distribution must be easy to install
  and upgrade, with the modules' versions known to work together.
- Each standalone module has an admin panel of its own, so people who edit in
  it and in the core switch between two. Its admin panel must recognise the
  core's users: either it is served on the same site as the core, so it gets
  the core's cookie, or it runs the login flow itself, with the same ways of
  logging in as the core. The first standalone module decides which.
- Until standalone modules check tokens, every request to one also asks the
  core who the visitor is. Keeping the answer for a short time keeps that
  cheap, but a user whose access is taken away keeps it in modules for that
  time.
- Until then, a standalone module also gets the visitor's session, so it
  could use it against the core, with the visitor's rights. That is
  acceptable for modules reviewed into the distribution. A token issued for
  one module can't be used against the core.
- With tokens, standalone modules no longer depend on the core for each
  request. A token is valid until it expires, so tokens are short-lived. For
  password logins the core becomes an issuer, with a signing key to keep safe
  and rotate.
- Copies a module keeps of the core's data can fall behind if an event is
  lost. Modules must be able to fetch again from the contract.
- Data from modules is not joined with the core's in SQL, not even an
  integrated module's, whose tables are in the same database. A report across
  core and modules goes through their APIs.
- Search hits from modules are ranked apart from the core's, since they come
  from different places.
- Modules follow the core's version of Astro for their pages. Upgrading it
  means upgrading the modules in the distribution at the same time.
- Server islands encrypt their props with a key from the build, so rolling
  deployments of the frontend need a fixed `ASTRO_KEY`.
- OKR is already required in the specification, so building it as a module
  doesn't change what it must do. Three of its requirements decide what the
  contract must give about units and teams, and where OKR's panels go: a
  team's and a unit's OKRs are shown on their pages (OK-02), confidence is
  added up for a unit with its subunits and linked teams (OK-05), and the
  total OKR status is shown on the front page and in the org chart (OK-07).
- Still open:
  - **How the frontend gets a token for each standalone module**, such as
    Entra ID's on-behalf-of flow, and how long tokens last. The record on
    tokens decides this.
  - **Modules from outside the review**, such as a supplier's product with a
    frontend of its own. They would get the contract over the network and no
    place in the frontend's build.
