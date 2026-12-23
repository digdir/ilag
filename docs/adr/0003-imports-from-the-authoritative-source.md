# ADR-0003: Imports from the authoritative source

- **Status:** Accepted (2026-11-10)
- **Requirements:** NF-07, LO-01, LO-02, FO-02
- **Related:** [ADR-0001](0001-login-and-sessions.md),
  [ADR-0002](0002-password-login-only-for-break-glass-accounts.md),
  [ADR-0016](0016-delete-people-who-have-left.md) (deleting people who have left),
  [unit import contract](../integrations/unit-import.md),
  [people import contract](../integrations/people-import.md),
  [architecture overview](../diagrams/architecture.md), #30

## Context

Units and people come from Digdir's authoritative source (NF-07), and nobody
can change them in ilag. Units come in a file of their own. The collections
exist (#30), but nothing fills them yet. Locations are not in the source:
administrators register them in ilag, and people refer to them by code.

The sending system sets the limits:

- It runs a PowerShell script on a server in Digdir's server room in
  Leikanger, and can make an HTTP POST to an endpoint ilag provides.
- The data is a CSV file.
- The script should not have to wait while ilag updates the database.

Units come first. People will follow the same pattern, so the choices here
apply to both.

## Options

**How the file is handled**

- **Accept, validate and queue (chosen).** The endpoint checks the file,
  stores it and answers at once. A job in Payload's jobs queue updates the
  database moments later.
- **Import during the request.** Simplest, but the script waits for every
  database update, and a timeout halfway leaves it unclear what happened.
- **A separate pipeline**, such as Blob Storage with a triggered function.
  More infrastructure to run, for a few hundred rows.

**What a file contains**

- **Everything, every time (chosen).** Each file is a full snapshot. The
  import corrects any drift by itself, and a unit missing from the file has
  been closed.
- **Only changes.** Smaller files, but a lost or failed file leaves ilag
  wrong until someone notices, and closing a unit needs its own signal.

**How the file is sent**

- **The CSV file as the request body (chosen)**, with
  `Content-Type: text/csv`. One line in PowerShell
  (`Invoke-RestMethod -InFile`).
- **Multipart form data.** Awkward in Windows PowerShell 5.1.
- **JSON.** Ruled out: the sender produces CSV.

**Where the file is kept**

- **In an import run document (chosen).** A collection of its own, readable
  by administrators, with the file, the result and any errors. The job only
  gets the run's ID.
- **In the job's input.** Payload hides its jobs collection and deletes jobs
  when they finish, so there would be no record of what came in.

**How the sender authenticates**

- **A Payload API key on a dedicated integration user (chosen)**, as the
  architecture overview already describes for Ansattmottak.
- **An Entra ID app with client credentials.** Keeps every credential in
  Entra ID, but the CMS would need a second authentication strategy that
  validates Entra ID access tokens. It can replace the API key later without
  changing anything else here.

**When the job runs**

- **Payload's `autoRun` in the CMS, every 10 seconds (chosen).** One way to
  start jobs, which also covers retries.
- **Start the job right after the response**, with Next.js `after()`. Faster,
  but a second way for jobs to start. Worth adding only if 10 seconds is too
  slow.
- **A separate worker process** (`payload jobs:run`). Can replace `autoRun`
  once the hosting needs it, without changing the jobs.

## Decision

1. **An endpoint per kind of data**: `POST /api/enheter/import` for units and
   `POST /api/personer/import` for people.
   The body is the CSV file. The [contract](../integrations/unit-import.md)
   describes the format, the responses and an example script. The files come
   from SAP with SAP's field names, and each contract maps them to ilag's
   fields.
2. **Only the integration user may call it.** `brukere` gets API keys, and a
   new role, `integration`, that may call the import endpoints and nothing
   else: no admin panel, no content, no password login.
3. **Every row is validated before the file is accepted**: the columns,
   required values, unique IDs and codes, and a parent in the file for every
   unit below the directorate. A file with errors is refused as a
   whole with `400`, listing every error with its line number, and nothing is
   queued.
4. **An accepted file becomes an import run** (`importkjoringer`): the kind of
   data, the time, the sender, the file, the number of rows, the status and
   the result. The endpoint answers `202 Accepted` with the run's ID and a
   status URL, which the script may poll.
5. **A job, `importUnits`, applies the file** in one database transaction:
   - create or update each unit, matched on `externalUnitId`
   - set `parent` from the codes in the file, once all units exist. The
     leader is set by an administrator, and the import leaves it alone
   - mark units missing from the file as inactive, never delete them
   - link people's `units` and `location` again from their `externalUnitIds`
     and `locationCode` (see 8)
   - write the result to the import run: created, updated, deactivated and
     skipped

   If anything fails, nothing changes.
6. **One unit import at a time.** The task uses Payload's concurrency control
   with the key `units`, `exclusive` and `supersedes`: two imports never run
   together, and a newer file replaces an older one that hasn't started.
7. **Retries.** A failed job is retried up to 3 times with backoff. The import
   is idempotent, so a retry is safe.
8. **The files can come in any order.** The unit file and the people file are
   sent independently, and either may come first, come alone, or come several
   times before the other. Neither import is an error because the other file
   is missing or older:
   - the unit import links people's `units` from the `externalUnitIds` the
     people already have
   - the people import links `units` to the units already in ilag, `manager`
     to the people in the same file, and `location` to the locations
     administrators have registered
   - a unit or location that isn't there yet is listed in the result, and is
     linked by the next import of either kind

   Each import holds the same database lock while it applies a file, so a
   unit import and a people import never run at the same time, and the second
   one sees everything the first one wrote. Concurrency control (6) still
   works per kind, so a newer people file never supersedes a unit file.

### Still to agree

- [x] **Protection against a truncated file.** Every row is checked, but a
  file that is cut off or nearly empty is still valid row by row, and as a
  full snapshot it would deactivate the units it lacks. Decided 2026-11-10: a
  file with fewer than half as many units or people as are active is accepted
  but held, and applied only when an administrator confirms it.
- [x] **How long files are kept.** Decided 2026-11-10: people files, which
  contain personal data, are removed from their runs after 90 days. Unit files
  are kept, since they have no personal data and may come months apart, only
  when the organisation changes.
- [ ] **The network path** from Leikanger to the CMS, an open question in the
  architecture overview.

## Consequences

- The sender gets an answer in milliseconds, and every error in the file at
  once.
- Administrators can see in the admin panel what came in, when, and what it
  changed.
- A failed or partial import never leaves a half-updated organisation chart.
- Closed units stay in ilag, marked inactive, with their history.
- The people import reuses the endpoint pattern, the import runs, the
  integration user and the job setup.
- The API key is a way into ilag that doesn't go through Entra ID. It is
  limited to the import endpoints, kept on the sending server, and each use is
  recorded on an import run. Changing `PAYLOAD_SECRET` makes it unreadable, so
  the sender then needs a new key.
- Jobs run inside the CMS process. With several CMS replicas, each runs
  `autoRun`; the concurrency control keeps them from running the same import
  twice.
