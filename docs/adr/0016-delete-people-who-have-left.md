# ADR-0016: Delete people 90 days after they have left

- **Status:** Proposed
- **Requirements:** NF-16 (new), NF-07, FO-02
- **Related:** [ADR-0002](0002-password-login-only-for-break-glass-accounts.md),
  [ADR-0003](0003-imports-from-the-authoritative-source.md),
  [ADR-0007](0007-mandates-with-versions-and-approval.md),
  [people import contract](../integrations/people-import.md)

## Context

The people import marks a person missing from the file as inactive (ADR-0003).
Nothing happens after that. Their name, email, mobile, photo, team memberships
and login account stay in ilag for good. They were kept on purpose, so that a
team's history survived when someone left. But ilag has no view of that
history: a team's page lists former members among the current ones, without a
link and without saying that they have left. That doesn't justify keeping the
data indefinitely.

A person's data is also in more places than their own document: memberships,
their user, the search index, uploaded photos, references from other content
and its versions, and the people files on the import runs.

## Options

**What happens to the data**

- **Delete the person and what is only about them (chosen).** Simple to
  explain and to check: nothing is left.
- **Anonymise the person.** Teams keep a nameless former member with a role.
  In a small team it can still be possible to tell who it was, and every new
  field has to be remembered in the anonymisation.

**When**

- **After 90 days (chosen).** The people files are already kept for 90 days, so
  a person and the last file that names them go at about the same time. It
  leaves time to discover a faulty import, and to add a contractor who became
  an employee to their teams again.
- **After 30 days.** Keeps the data for a shorter time, but the files would
  have to go sooner too, and there is less time to correct a mistake.

**What starts the deletion**

- **A nightly job (chosen).** Data is deleted on time even if the files stop
  coming.
- **The import itself.** A fresh file would confirm that the person is still
  gone, but without new files nothing would ever be deleted.

## Decision

1. **The import records when a person left**, in a new field, `inactiveSince`,
   and clears it when they come back. Someone who is already inactive without
   a date gets one at the next import, and so has the full period from then.
2. **A nightly job deletes people who have been inactive for 90 days.** Each
   person is deleted in a transaction of their own, under the same lock as the
   imports, after checking again that they are still inactive.
3. **What is deleted, and what is kept:**

   | Data | What happens |
   | --- | --- |
   | The person and their search document | Deleted |
   | Their team memberships | Deleted |
   | Their photo | Deleted with its file, unless something else uses it. A photo that is replaced is deleted the same way |
   | The user linked to the person | Deleted. If exactly one active person has the same email, the user is linked to that person instead, so a contractor who became an employee keeps their roles |
   | References to the person: who approved a mandate, a unit's leader, who is responsible for a tool, a page or a focus area, a manager | Emptied, in earlier versions too. The content and its dates stay |
   | Feedback they sent | Stays, without a sender |
   | People files on import runs | Removed after the same period, now with the employee numbers in the run's result. The counts stay |

4. **One environment variable sets the period**, for both people and people
   files: `PERSONAL_DATA_RETENTION_DAYS`, a whole number of days from 0. It is
   90 when not set, and is there so that a test environment can use a short
   period. The CMS doesn't start with any other value, so a typo never deletes
   too early. A file that hasn't been applied yet is never removed.
5. **Users who aren't linked to a person are left alone**, such as the
   break-glass administrator (ADR-0002) and the integration user (ADR-0003).

## Consequences

- Someone who comes back within the period is restored with everything, as
  today. After that they are a new person in ilag, and have to be added to
  their teams again.
- Former members disappear from their teams' pages, and from the number of
  members, when they are deleted. Until then they are listed as today.
- A contractor who becomes an employee is still two people in ilag (open
  question 7). The memberships of the first are deleted after the period, so
  the teams have to add the second before then.
- A mandate no longer says who approved it once that person is deleted, only
  when.
- A faulty file can lead to people being deleted by mistake, but only if no
  correct file arrives during the whole period. A file with under half the
  active people is held already (ADR-0003). The next correct file would create
  the people again, but not their memberships, roles or photo.
- A low value for the variable in production removes that margin.
- A new field or collection that refers to a person has to say what happens
  when the person is deleted. A required reference stops the deletion, since
  the database can't empty it.
- The job doesn't find names in free text, such as in a mandate or feedback,
  or a user who was never linked to their person.
- Database backups keep the data until they expire. How long that is has to be
  decided with the infrastructure.
- The published personvernerklæring should state the period.
