# Architecture decision records

Why ilag is built the way it is. Each record describes one technical decision:
the situation, the options, what we chose and what follows from it.

The requirements specification has its own log,
[`docs/specification/decisions.md`](../specification/decisions.md), for why a
*requirement* changed. A record here is about *how* we build something. A
decision can need both: a changed requirement goes in the log, and the design
that implements it goes here.

## When to write one

Write a record when a decision:

- is hard or expensive to reverse, such as how users log in or where data lives
- picks one of several reasonable options, so someone will later ask "why not X?"
- sets a rule that future code has to follow

Small, local choices belong in code comments and PR descriptions.

## How

1. Copy the template below to `NNNN-short-title.md`, with the next free number.
2. Open a pull request with the status **Proposed**. The discussion happens as
   review comments on the pull request.
3. When the decision is made, set the status to **Accepted** or **Rejected**,
   with the date, and merge. Implement it in its own pull request.

Records are not rewritten afterwards. When a decision changes, write a new
record and set the old one's status to **Superseded by [ADR-NNNN](…)**.

The repository is public. Describe designs and their trade-offs, but not how to
exploit a weakness that hasn't been fixed yet.

## Records

| ADR | Title | Status |
| --- | --- | --- |
| [0001](0001-login-and-sessions.md) | Login and sessions | Accepted |
| [0002](0002-password-login-only-for-break-glass-accounts.md) | Password login only for break-glass accounts | Accepted |
| [0003](0003-imports-from-the-authoritative-source.md) | Imports from the authoritative source | Accepted |
| [0004](0004-payload-sdk-for-cms-reads.md) | Payload's SDK for reading the CMS | Accepted |
| [0005](0005-team-editors-use-the-admin-panel.md) | People who edit a team's content use the admin panel | Accepted |
| [0006](0006-team-type-wizard-in-the-cms.md) | The team type wizard's questions live in the CMS | Accepted |
| [0007](0007-mandates-with-versions-and-approval.md) | Mandates as a versioned collection with approval | Accepted |
| [0008](0008-unit-memberships-with-roles.md) | Unit memberships with roles | Accepted |
| [0009](0009-automatic-concept-marking.md) | Concepts are explained automatically where they are used | Accepted |
| [0010](0010-search-with-payloads-search-plugin.md) | Search with Payload's search plugin | Accepted |
| [0011](0011-changes-in-ilag-as-markdown.md) | The changes in ilag are markdown files, written with each feature | Accepted |
| [0012](0012-silent-login-with-entra-id.md) | Silent login with Entra ID | Accepted |
| [0013](0013-mandate-drafts-shown-to-readers.md) | Mandate drafts shown to readers when chosen | Accepted |
| [0014](0014-usage-analytics-with-posthog.md) | Usage analytics with PostHog, cookieless until the visitor accepts | Accepted |
| [0015](0015-pages-collection-for-page-owners-and-texts.md) | A collection of pages holds each page's content owner and text | Accepted |
| [0017](0017-break-glass-login-on-its-own-page.md) | The break-glass login gets its own page | Accepted |
| [0018](0018-trash-with-purge-after-30-days.md) | Deleted content goes to a trash and is purged after 30 days | Accepted |

## Template

```markdown
# ADR-NNNN: Title

- **Status:** Proposed | Accepted (YYYY-MM-DD) | Rejected (YYYY-MM-DD) | Superseded by ADR-NNNN
- **Requirements:** the requirement IDs this concerns
- **Related:** other records, pull requests

## Context

The situation and the forces at play: requirements, constraints, what makes
this a decision at all.

## Options

What we considered, with the main arguments for and against each.

## Decision

What we do, in plain words.

## Consequences

What becomes easier, what becomes harder, and what we now have to remember.
```
