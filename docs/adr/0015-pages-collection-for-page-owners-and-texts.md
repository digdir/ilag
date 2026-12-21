# ADR-0015: A collection of pages holds each page's content owner and text

- **Status:** Accepted (2026-12-21)
- **Requirements:** NF-15 (proposed: innholdsansvarlig per side), NF-06
- **Related:** VK-09 and VK-10, the responsible person for a tool

## Context

Every page in ilag should show who is responsible for keeping it and its
information up to date: its innholdsansvarlig. Nothing records this today. The
footer says only that ilag is maintained by VSU, and administrators get the
feedback on every page that isn't about a team or a unit (TB-02).

Pages about one thing already have owners in their own data: a team has its
teameier and teamleder, a unit its leader, and a tool its responsible person.
The fixed pages, such as Prinsipper, Teamoversikt, Begreper and Portefølje,
have none. Their texts are spread over several globals. The global
«Sidetekster» (`sidetekster`) has a group with an intro for each of nine list
pages. Styringsfundament, Portefølje, Innsatsområder, the front page and the
two statements each have their own global.

Later we may want pages to be put together from blocks in the admin panel. A
page would then need a record of its own anyway.

## Options

- **Add an owner field to each group in «Sidetekster».** This needs the least
  code. But a global has one access rule for the whole document, so an owner
  could edit every page's intro or none of them. It also doesn't cover the
  pages that have their own global, and it gives a later page builder nothing
  to grow from.
- **A collection of pages beside «Sidetekster».** Each page gets an entry with
  its owner, and access can be set per entry. But the intro and its owner
  would live in two places, and editors would have to look in both.
- **A collection of pages that takes over «Sidetekster» (chosen).** Each page
  gets one entry, with its owner and its intro, and access is set per entry.
  This is the natural place for metadata and blocks later.
- **Owners on every route, detail pages included.** One person would be
  responsible for, say, all team pages. This competes with the owners the
  entities already have, and it would change who gets feedback (TB-02).

## Decision

A collection `sider` (`dbName: 'pages'`) has one entry per page that isn't
about one team, unit, role, team type, tool or person. An entry has:

- `key`: a fixed key from a list in the code (`prinsipper`, `team`,
  `portefolje` …). The page looks up its entry by this key. The pages are
  defined in the code, so their entries come from migrations and the seed:
  no one creates or deletes an entry, or changes its key, in the admin panel
  or the API.
- `title`: the page's name in the admin panel.
- `intro`: the text under the heading, moved from «Sidetekster».
- `contentOwner`: one person (`personer`), as for a tool (VK-09).

Administrators and redaktører choose the owner. The owner may change the
entry's text but not who owns it or its key, as VK-10 does for tools. Where a
page's text lives in a global of its own, the owner of that page may also
change that global. The owner gets access to the admin panel to do this.

Each such page shows «Innholdsansvarlig» with the person's name at the end of
its content, linked to their page. It shows nothing when there is no owner.
Detail pages keep their owners and show nothing new.

«Sidetekster» is removed. Its intros move to `sider` in the same migration
that creates the collection.

Feedback routing (TB-02) is unchanged: feedback on these pages still goes to
the administrators.

## Consequences

- Each page has one place for its owner and its text. Page metadata and blocks
  can be added to the same entry later.
- A new page in the frontend needs a new key in the list and a migration that
  adds its entry, and a removed page a migration that deletes it.
- Access to the globals with their own texts now depends on an entry in
  `sider`. A global that a page owner may edit has to say so.
- More people get the admin panel. As with tools, they see only what they may
  edit.
- Sending feedback to the page's owner is a natural next step, but it needs a
  change to TB-02 first.
