# Modules

> [!WARNING]
> EXPERIMENT for the proposed [ADR-0012: modules on top of the core](https://github.com/digdir/ilag/pull/110). None of
> this is on `main`. It is here so the team can try out how modules would work.

A module adds something to ilag without being part of the core: a panel on the front page, its own pages, and, if it
needs to, its own data. Each module is a package in its own folder under `modules/`, and is built on the branch
`test/modules-core`, one branch per module.

This guide says what a module can do, where it can show up, and what it must keep to. The examples are the weather
module (`test/module-weather`, frontend only) and «Dagens ord» (`test/module-daily-word`, with its own data).

## The parts of a module

```
modules/<name>/
├─ README.md           what it does and how to try it
├─ package.json        @ilag-module/<name>, with its exports
├─ manifest.ts         who the module is and where it shows up
├─ web/
│  ├─ index.ts         the manifest and the components for its panels
│  ├─ integration.mjs  the Astro integration that adds its pages (if any)
│  └─ pages/           its pages and routes (if any)
├─ backend/            a Payload plugin with its collections and endpoints (if any)
├─ lib/                its own code
└─ tests/              *.test.ts (frontend) and *.int.spec.ts (CMS)
```

`pnpm new:module` makes this skeleton (see «Adding a module»). Only `package.json`, `manifest.ts` and `web/index.ts`
are needed. The weather module has no backend; «Dagens ord» has no pages, only an endpoint.

### The manifest

```ts
import type { ModuleManifest } from '@ilag/contract'

export const manifest: ModuleManifest = {
  id: 'weather', // as in ILAG_MODULES
  name: 'Vær', // for people
  contract: 1, // the contract version it is written for
  routes: ['/vaer'], // its pages, which answer 404 while it is off
  panels: {
    frontCompact: { label: 'Været i digdir' }, // where it shows up, see below
  },
}
```

The core refuses to start with a module whose `contract` isn't the core's `CONTRACT_VERSION`.

## Where a module can show up

The core decides which places exist on its pages, where they are and what frame they get. The module only picks the
places it wants, in its manifest's `panels`, and fills them with its own component, given in `web/index.ts`:

```ts
export default { manifest, panels: { frontCompact: CompactPanel } }
```

| Placement | Where | Frame from the core | The module gives | Manifest |
| --- | --- | --- | --- | --- |
| `front` | A card first among the cards on the front page, before «Nytt i verktøykassen» and «Endringer i ilag». About 24rem wide or more | The card, with its heading and an optional link at the bottom | The card's rows: one or more `<li>` | `front: { heading, more?: { label, href } }` |
| `frontCompact` | A narrow column, 16–20rem wide, to the left of «Dit område» at the top of the front page. Stacks above «Dit område» on narrow screens. Keeps its place when the visitor has no teams or units | None: a `<section>` named by the label for screen readers | All of the panel. Keep it about as tall as «Dit område» | `frontCompact: { label }` |

Several modules can pick the same placement. They show in the order of the list in `src/web/src/modules.ts`.

Each panel is rendered as a [server island](https://docs.astro.build/en/guides/server-islands/), so the page never waits
for a module. The core shows «Henter …» until the panel is ready. A panel should catch its own errors and show a short
message, rather than fail.

**A place that isn't in the list?** Don't name a module in a core page. Add a placement to `ModulePanels` in
`src/contract/src/index.ts` with a comment on where it is and what frame it gets, render it with `ModulePanel.astro`
where it belongs, and let modules pick it. Then the core page names no module, and nothing shows when no module uses it.

## Pages and routes

A module adds its own pages and API routes with an Astro integration in `web/integration.mjs`, using `injectRoute`:

```js
export default function weather() {
  return {
    name: '@ilag-module/weather',
    hooks: {
      'astro:config:setup': ({ injectRoute }) => {
        injectRoute({ pattern: '/vaer', entrypoint: '@ilag-module/weather/pages/vaer.astro' })
      },
    },
  }
}
```

- List every path in the manifest's `routes`. The core answers 404 on them while the module is off.
- Pages use the core's layout through `@ilag/ui`, for now an alias to `src/web/src/layouts`:
  `import Layout from '@ilag/ui/Layout.astro'`.
- Use [Designsystemet](https://designsystemet.no) and `--ds-*` tokens, as the core does (NF-04).
- Write «ilag» in lowercase, and texts in bokmål.

## Reading from the core: the contract

A module reads the core only through `@ilag/contract`, never by importing the core's code or reading its collections.
Everything is read as the visitor, so the core's access rules decide what the module gets.

| Call | Gives |
| --- | --- |
| `visitor()` | `signedIn`, `admin`, `editor`, and `locationCode`: the code of the visitor's own office, or `null` |
| `locations()` | The offices the visitor may see: `code`, `name`, `latitude`, `longitude` |
| `location(code)` | One office, or `null` |

There are two implementations, which give the same answers:

- **Over REST**, for a module's pages and panels in Astro: `restContract(cookie)` from `@ilag/contract/rest`, with the
  visitor's `cookie` header. It calls `/api/contract/v1/*` in the CMS with the visitor's session.
- **Through the Local API**, for a module's backend in the CMS: the `contract(req)` the core hands the module's plugin.

A module's own collections are read through the core's REST API as the visitor, with `visitorFetch(cookie)` from
`@ilag/contract/rest`. A module never gets an API key or a service account.

**Needs more from the core?** Add it to the contract in the module's own branch, so its pull request shows what it costs
the core: the type and call in `src/contract/src/index.ts`, the REST client in `rest.ts`, one file in
`src/cms/src/contract/`, its endpoint in `endpoints.ts`, and tests in `src/cms/tests/int/contract.int.spec.ts` that run
against both implementations. Give nothing about other people. «Dagens ord» adds the catalog of named things this way.

## A module with its own data

A module that needs data of its own has a backend: a Payload plugin in `backend/index.ts`.

```ts
export default { manifest, plugin, seed, unseed }
```

- `plugin({ enabled, contract })` returns a function that adds the module's collections and endpoints to the core's
  config. While the module is off (`enabled` is `false`), keep the collections in the config but hidden and closed to
  everyone, so their tables stay.
- `seed` and `unseed` create and remove the module's test data for `pnpm db:seed`, as the administrator the core hands
  over.
- Collections follow the core's conventions: a Norwegian `slug` and `labels`, an English `dbName` and field names, and
  the admin group «Moduler».
- Access is decided in the collection's access functions, from `contract(req).visitor()`.

Ask first whether the data describes something the core owns. If it does, it belongs in the core. The offices'
coordinates started out in the weather module and moved to the core's locations.

**Migrations** aren't settled. ilag runs in push mode for now, so a new collection is a new table at the next start.
See the discussion in ADR-0012.

## The rules

`pnpm check:modules` checks these in CI:

- A module imports nothing from the core, only `@ilag/contract` and `@ilag/ui`, and no relative path out of its folder.
- A module has no relationship, upload or join field to a core collection. Refer to the core's things by their code or
  ID, as the contract gives them.
- A module never reads or writes the core's collections directly, and never uses `overrideAccess: true`.

These aren't checked, but apply too:

- No personal data about others to third parties (NF-09). The weather module sends MET Norway only the offices'
  coordinates.
- Personal data about the visitor stays on the visitor's side where possible. «Dagens ord» keeps a player's progress
  in a cookie, not in the database.

## Adding a module

1. Branch from `test/modules-core`: `test/module-<name>`.
2. Run `pnpm new:module`. It asks for the module's ID, its name and whether it needs a backend, makes the skeleton in
   `modules/<id>/` and registers it in the core. The same answers can be given as flags:
   `pnpm new:module --id lunch-menu --name Lunsjmeny --backend` (or `--no-backend`).
3. Build the module: its panels, pages and, with a backend, its collections, as described above.
4. With a backend: `pnpm generate:types` after adding collections, then `pnpm db:seed:reset` to check the seed.
5. `pnpm check:modules` and `pnpm test`. The module's tests run with the core's: `*.test.ts` with the frontend's,
   `*.int.spec.ts` with the CMS's.
6. Open a draft pull request against `test/modules-core`, marked as an experiment.

The script registers the module with one line each in:

- `src/web/src/modules.ts`: the module's `web` entry in `distribution`
- `src/web/astro.config.mjs`: its integration in `integrations`
- `src/cms/src/modules.ts`: its `backend` entry in `distribution`, if it has a backend
- `src/web/package.json`, and `src/cms/package.json` if it has a backend: `"@ilag-module/<id>": "workspace:*"`
- `src/cms/.env.example` and `src/web/.env.example`: its ID in `ILAG_MODULES`

Turn a module on or off with `ILAG_MODULES` in both `.env` files, for example `ILAG_MODULES=weather,daily-word`. While
it is off, its panels are gone, its pages answer 404, and its collections are hidden and closed.

## Trying several modules together

Merge their branches into a local branch. The registration lines conflict, one line per module, and are resolved by
keeping both. Modules that both extend the contract also conflict in the contract's files.
