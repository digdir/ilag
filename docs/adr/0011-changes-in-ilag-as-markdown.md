# ADR-0011: The changes in ilag are markdown files, written with each feature

- **Status:** Accepted (2026-11-30)
- **Requirements:** FS-06
- **Related:** the front page in #103

## Context

The front page has a card, «Endringer i ilag», that lists the five newest
changes (FS-06). Until now an administrator wrote each change by hand, in a
list on the global «Forside» in the admin panel.

We want the list to show new functionality that readers can use, not edits to
the content (see `docs/specification/decisions.md`, 2026-11-30). New
functionality reaches readers only when a pull request is merged and
deployed, and the people who know what changed are the ones who wrote the
pull request. A list in the admin panel depends on someone remembering to
update it afterwards, on a different day, in a different tool.

## Options

- **Keep the list in the admin panel.** Anyone with admin rights can write and
  fix an entry, with drafts before publishing. But nothing ties an entry to
  the feature, so entries come late, are forgotten, or describe something
  that isn't deployed yet.
- **Generate the list from merged pull requests.** Always complete, but pull
  request titles are written for developers, with requirement IDs and
  technical terms, and most pull requests change nothing readers see.
- **A markdown file per change in the frontend, written in the pull request
  (chosen).** The entry is written by whoever builds the feature, read by the
  reviewer with the code, and goes live with it.

## Decision

Each change is a markdown file in `src/web/src/content/endringer/`, named
`YYYY-MM-DD-short-name.md`, read by an Astro content collection
(`src/web/src/content.config.ts`). Its frontmatter has:

- `date`: the day the change reaches readers
- `title`: one sentence in plain Norwegian saying what the reader can now do
- `href` (optional): the page in ilag, or an `https://` address, where it is

The body is optional, for a longer explanation. Nothing shows it yet; a full
list of changes on its own page can later.

The front page shows the five newest by date. The list on the global «Forside»
is removed.

A pull request that adds or changes something readers see or use on the site
adds a file in the same pull request. One that only changes the admin panel,
the backend, dependencies, tests or documentation doesn't. The rule is in
`CLAUDE.md`, so Claude writes the entry when it builds the feature, and the
reviewer checks the wording.

## Consequences

- An entry can't be forgotten or arrive before its feature: it is in the
  same pull request, and it is reviewed with the code.
- Only people who can make a pull request can add or fix an entry. VSU and
  other administrators ask a developer, or make a pull request on GitHub.
- An entry has no draft step and is shown as soon as it is deployed. Its date
  is written in the pull request; if the pull request waits, the reviewer
  moves the date.
- The frontmatter is checked when the site is built, so a missing date or a
  malformed link fails the build rather than the page.
- The entries are in Norwegian and written for readers, unlike the rest of
  the repository's text.
