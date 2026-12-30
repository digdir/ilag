# ADR-0018: Deleted content goes to a trash and is purged after 30 days

- **Status:** Accepted (2026-12-30)
- **Requirements:** NF-17 (restore deleted content for 30 days), TO-16 and
  TO-17 (approval and history of mandates), RO-07 (who may delete roles)
- **Related:** [ADR-0003](0003-imports-from-the-authoritative-source.md),
  [ADR-0007](0007-mandates-with-versions-and-approval.md)

## Context

Deleting something in the admin panel removes it from the database at once.
Deleting a team also deletes its memberships and its mandate with all its
versions. Someone who deletes the wrong team can only get it back from a
database backup, which also takes everything else back in time.

Payload has a trash per collection (`trash: true`). «Slett» then sets
`deletedAt` instead of removing the row, and the admin panel gets a view where
the document can be restored or deleted for good. Payload has no setting for
emptying the trash after a time.

To Payload, moving to the trash and restoring are updates. That has
consequences a collection must handle: `beforeDelete` hooks don't run, whoever
may update a document could restore it, and anyone who may read the collection
can ask the API for what is in its trash.

## Options

- **Payload's trash, with a nightly job that purges it (chosen).** Little code,
  the admin panel already has the views, and the CMS already runs scheduled
  jobs (ADR-0003).
- **Payload's trash without a purge.** Simpler, but deleted content, including
  photos of employees, would stay until someone remembers to empty it.
- **Database backups only.** Nothing to build, but restoring one team means
  restoring the whole database or picking rows out by hand.
- **Deactivating instead of deleting**, as teams do with `active`. Right for a
  team that has closed, but it doesn't help with a mistake, and most
  collections have no such field.

For which collections:

- **All of them.** One rule, but it goes wrong for the ones listed in point 2.
- **Content that can be deleted by mistake (chosen).**

## Decision

1. **These collections have a trash:** team, prinsipper, begreper, verktoy,
   teamtype-veiviser, roller, lokasjoner and medier. Each sets Payload's
   `trash: true`, and the plugin `trashRules` in `src/cms/src/trash/plugin.ts`
   adds points 4 and 5 to every collection that does.
2. **These don't, and are deleted at once:**
   - *Mandater.* Restoring a document with drafts in Payload also sets whether
     it is published. A mandate would lose its approval, or get a new one with
     today's date, outside the rules in ADR-0007. Only administrators delete
     mandates. The plugin refuses a trash for a collection with versions.
   - *Teamtyper.* Every team must have one. A team type in use can't be
     deleted, and the message says how many teams use it, including those in
     the trash.
   - *Teammedlemskap.* People join and leave teams often. A membership in the
     trash would stop the same person from being added to the team again.
   - *Brukere and tilbakemeldinger.* They hold personal data, which should be
     gone when it is deleted.

   Pages, people, units and import runs can't be deleted in the admin panel.
3. **A job purges the trash every night**, deleting what has been there for
   more than 30 days in every collection with a trash. It is a normal delete,
   so `beforeDelete` hooks run then, and files are removed. The number of days
   is `TRASH_RETENTION_DAYS`, the same for all collections.
4. **Only those who may delete a document can see it in the trash, change it
   or restore it.** The plugin adds this to the collections' access functions,
   so it covers the API too.
5. **Unique values stay taken while a document is in the trash.** Saving
   another document with the same value gives a message that names the one in
   the trash.
6. **A team in the trash keeps its memberships and its mandate**, so restoring
   it brings everything back. They are deleted when the team is purged.

## Consequences

- A mistake can be undone in the admin panel for 30 days, without a developer.
- The admin panel still offers to delete for good, with a checkbox when
  deleting and a button in the trash. `DELETE` in the API and
  `payload.delete` always delete for good.
- A link to a document in the trash comes back from the API as null for those
  who may see the trash, and as only the ID for everyone else, also where the
  field is required. The generated types don't say so. The frontend checks
  with `isPopulated` before it uses a linked document.
- A rule about who may delete which document belongs in `access.delete`, as for
  the roles that decide who edits a team. Payload checks it both for the trash
  and for deleting for good, while a `beforeDelete` hook only covers the last.
- The people import doesn't find a location in the trash, and leaves its people
  without one. After a restore, the next import links them again.
- A role in the trash gives no rights until it is restored. If an
  administrator trashes «teamleder», team leads can't edit their teams
  meanwhile.
- Photos and other files stay on disk for up to 30 days after they are deleted,
  readable only for administrators. Someone who needs a file gone at once must
  delete it for good.
- A new collection with content people can delete should set `trash: true`,
  unless one of the reasons in point 2 applies.
