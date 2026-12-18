# ADR-0013: Mandate drafts shown to readers when chosen

- **Status:** Accepted (2026-12-18)
- **Requirements:** TO-19 (show a mandate draft to everyone when chosen,
  marked as a draft, and compare it side by side with the approved mandate),
  TO-16 and LO-04 (the mandate's status), TO-17 (every version kept), TO-04
  and LO-02 (the mandate on the team's and the unit's page)
- **Related:** [ADR-0007](0007-mandates-with-versions-and-approval.md), which
  this amends: there, a draft is never shown to readers

## Context

In ADR-0007 a draft is seen only by those who may edit the mandate. Readers
see the approved version, or nothing when the mandate has never been
approved.

The mandates for the units in Digdir 2.0 are drafts (version 0.5 from
November 2026). They will be approved by the management later, and
approving is what publishing means in ilag (ADR-0007), so they go in as
drafts. Still, everyone should be able to read them and give input before
then. And when an approved mandate gets a draft of its next version, readers
should be able to see what would change.

So a draft has to be visible to readers, but only when someone decides it
should be, and never so that it can be mistaken for the approved mandate.

## Options

1. **Publish the drafts and mark them as drafts in the text.** No change to
   ilag, but «Gjeldende» and the approval date would be wrong, and the
   approval would no longer mean approved.
2. **A separate field for the draft text, outside the versions.** Duplicates
   the four fields and the version history, and needs its own access rules.
3. **A choice on the draft, `publishDraft`, that lets readers read the
   latest version when it is a draft.** Uses the versions Payload already
   keeps; the access functions decide who reads what, as for everything
   else.

## Decision

Option 3.

- **The field.** `publishDraft`, a checkbox «Vis utkastet i ilag» on the
  mandate, saved with each version like the rest. Those who may save drafts
  of the mandate set it: teameier and teamleder for a team, administrators
  for a unit (ADR-0007). Showing a draft doesn't change the approved mandate,
  so it doesn't take an approver.
- **Cleared on approval.** Approving a mandate sets `publishDraft` to false,
  so the next draft is hidden until someone ticks it again. A restored
  version is a new draft, and hidden, whatever the old version had.
- **Access.** `readVersions` lets everyone signed in read a version that is
  the latest (`latest`), a draft and has `publishDraft`. Only the latest: a
  draft that was shown once and then replaced, or hidden again, is hidden
  with it. Approved versions and the editors' own drafts are as in ADR-0007.
  `read` on the collection is unchanged, so the team's and the unit's
  `mandate` join still gives readers only the approved mandate.
- **The frontend** asks for the latest version of the team's or unit's
  mandate as the visitor (`/api/mandater/versions` with `version.team` or
  `version.unit`, `latest` and `_status: draft`), beside the join:
  - Only a draft: shown on its own, with the tag «Utkast», a warning that it
    isn't approved, and a coloured edge along it.
  - Only an approved mandate: as before.
  - Both: the approved mandate, with a notice that there is a draft of the
    next version and a link to compare them. The comparison,
    `?mandat=sammenlign`, shows the two side by side, field by field, with
    «Uendret» on the fields that are the same, and below each other on
    narrow screens. It is a page address rather than a script, so it works
    without JavaScript and can be shared. On the team page it takes the
    page's whole width.
  An editor also sees a hidden draft this way, told that only those who edit
  the mandate see it, the same as before for a mandate never approved.
- **Importing mandates.** `scripts/import-mandates.ts` puts unit mandates
  from a file into an environment through the REST API, as drafts with
  `publishDraft`, matched to the units by name.

## Consequences

- «Utkast» on a page no longer means that only editors see it; the status
  line says who does.
- A unit's mandate draft is shown by an administrator's choice until unit
  leaders edit their own mandates (LO-03).
- The frontend makes one more request per team and unit page.
- Payload's `latest` flag on versions is part of the access rule. If Payload
  stops keeping it, readers see no drafts, which fails safe.
