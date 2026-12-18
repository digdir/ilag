# Unit import

How Ansattmottak sends Digdir's units (the directorate, divisions,
departments and sections) to ilag. The file is an export from SAP, with SAP's
field names in the header. The design behind it is in
[ADR-0003](../adr/0003-imports-from-the-authoritative-source.md).

> **Status:** built. The columns are the ones in SAP's export of the
> organisation as it is from 2026, with divisjon, avdeling and seksjon. The
> format of Ansattmottak's first example file, with `orgEnhet` and `gruppe`, is
> no longer accepted.

## In short

- Send **all** units every time, as one CSV file, in an HTTP POST.
- ilag checks every row and answers at once: `202` when the file is accepted,
  `400` with every error when it isn't.
- ilag applies an accepted file shortly after, usually within seconds.
- A unit missing from the file is marked as closed in ilag. It is not deleted.
- The directorate may be left out; ilag then adds it.
- A file with fewer than half as many units as ilag has active is held
  until an administrator confirms it, in case it was cut off.
- The unit file and the [people file](people-import.md) can come in any
  order. Whichever comes second links people to their units.

## Request

```
POST https://<ilag>/api/enheter/import
Authorization: brukere API-Key <key>
Content-Type: text/csv; charset=utf-8

<the CSV file>
```

- **The key** belongs to ilag's integration user. Keep it on the sending
  server, for example in Windows Credential Manager, never in the script.
- **The body** is the file itself, not a form upload.
- **The file** may be at most 5 MB.

## The file

- UTF-8 or UTF-16, with or without a byte order mark. UTF-16 is what
  Windows calls «Unicode». ilag works out which from the bytes, not from
  `charset` in `Content-Type`.
- The first line is the header, with SAP's field names. ilag matches them
  without regard to case or surrounding spaces, in any order. A leading
  `#TYPE …` line from older versions of `Export-Csv` is ignored.
- Comma or semicolon as separator; ilag detects which from the header. A
  value that contains the separator must be quoted. Semicolon, as in the
  [people file](people-import.md), avoids that for names with a comma.
- Values may be quoted, as `Export-Csv` does.
- One unit per line, all units in every file.

### Columns

| Column | Required | Content | Field in ilag |
| --- | --- | --- | --- |
| `SapKode` | yes | The unit's ID in SAP. Unique in the file. The same ID as `0001ORGEH` in the people file | `externalUnitId` |
| `Navn` | yes | The unit's name, such as `Avdeling TDID - Data` | `name`, without the level and code |
| `Divisjon` | yes | The code of the division the unit is, or is in, such as `TDI` | `code`, `level` and `parent` |
| `Avdeling` | yes | The code of the department the unit is, or is in, such as `TDID`. Empty for a division | `code`, `level` and `parent` |
| `Seksjon` | yes | The section's code, such as `VIDA`. Empty for a division or department | `code` and `level` |

All five columns must be in the header; `Avdeling` and `Seksjon` may be empty
on a line. Other columns are ignored, as is an empty column after a separator
at the end of each line, as SAP writes it.

### Levels and parents

The file has no level or parent column. ilag works out each unit's level,
code and parent from the three code columns:

| The line has | Level | Code | Parent |
| --- | --- | --- | --- |
| `SapKode` `10008925` | Direktorat | none | none |
| only `Divisjon` | Divisjon | `Divisjon` | the directorate |
| `Divisjon` and `Avdeling` | Avdeling | `Avdeling` | the division with that `Divisjon` |
| `Divisjon`, `Avdeling` and `Seksjon` | Seksjon | `Seksjon` | the department with that `Divisjon` and `Avdeling` |

### The directorate

The directorate is recognised by its ID, `10008925`, and its code columns may
be empty. The file may leave it out, as SAP's export does: ilag then adds the
directorate with that ID and the name `Digitaliseringsdirektoratet`, both
settings in ilag, and puts the divisions under it. When the file has the
directorate, ilag takes its name from the file. Either way, `units` in the
response counts the directorate.

### Names

SAP's names start with the level, and often the code, which ilag shows on
their own. ilag stores the name without them:

| `Navn` | Name in ilag |
| --- | --- |
| `Divisjon Kommunikasjon` | `Kommunikasjon` |
| `Divisjon KI Norge` | `KI Norge` |
| `Avdeling TDID - Data` | `Data` |
| `Avdeling VØIA - Økonomi, innkjøp og arkiv` | `Økonomi, innkjøp og arkiv` |
| `Seksjon VITD IT-drift` | `IT-drift` |

- A leading `Divisjon`, `Avdeling` or `Seksjon` is removed.
- A code is then removed when a dash follows it, such as `TDID - `. A code is
  capital letters and digits.
- Without a dash, the first word is removed if it is the unit's code. ilag
  reads `Ø` as `O`, `Æ` as `AE` and `Å` as `A` when comparing, so `VØIA` in a
  name is the code `VOIA`.
- A name that would be left empty is kept as it is.

### Units directly under the directorate that aren't divisions

Two units directly under the directorate aren't divisions, though the file has
them as divisions. ilag gives them their level by ID, a setting in ilag:

| `SapKode` | Unit | Level | The units under it in the file |
| --- | --- | --- | --- |
| `10003925` | Kommunikasjon (KOM) | Avdeling | Sections. A line with a `Seksjon` under KOM is refused, since a section has nothing under it |
| `10004805` | Tilsyn for digital inkludering (TDI) | Tilsyn | Departments and sections, as under a division |

The setting can also give a unit the level Stab, whose units are found as
under a division.

### Lines ilag skips

`10013301` (BOD-ekstern) groups contractors in SAP. It is not a unit in
Digdir, so ilag skips the line if it is there, and people whose `0001ORGEH`
is `10013301` get no unit. The IDs of skipped units are a setting in ilag. If one of them
should later be shown as a unit, an administrator handles it in ilag.

### The leader

The file has no leader. An administrator or HR sets each unit's leader in
ilag's admin panel, and the import never changes it. The leader may later come from
the people file or a new column in this file.

### Units that advise all of Digdir

The file doesn't say which units advise and support all of Digdir rather
than just their own division (LO-06). An administrator or HR marks them in
ilag's admin panel, and the import never changes the marking.

### Example

From SAP's export.

```csv
SapKode;Divisjon;Avdeling;Seksjon;Navn;
10002026;VSU;;;Divisjon Virksomhetsstyring og utvikling;
10010526;VSU;VOIA;;Avdeling VØIA - Økonomi, innkjøp og arkiv;
10003803;VSU;VOIA;VIDA;Seksjon VIDA - Innkjøp, drift og arkiv;
10003925;KOM;;;Divisjon Kommunikasjon;
10014625;KOM;KAOP;;Seksjon KAOP - Arrangement og produksjon;
```

This gives the division VSU, Virksomhetsstyring og utvikling, under the
directorate that ilag adds; the department VOIA, Økonomi, innkjøp og arkiv,
under VSU; and the section VIDA, Innkjøp, drift og arkiv, under VOIA.
Kommunikasjon becomes a department directly under the directorate, and
KAOP, Arrangement og produksjon, a section under it.

### What makes ilag refuse a file

The whole file is refused, and nothing changes, if a header lacks a column,
or if any line that isn't skipped:

- has an empty `SapKode` or `Navn`
- has an empty `Divisjon`, unless it is the directorate
- has a `Seksjon` but an empty `Avdeling`
- repeats a `SapKode` already in the file
- repeats the codes of another unit at the same level: two divisions with the
  same `Divisjon`, two departments with the same `Divisjon` and `Avdeling`, or
  two sections with the same `Divisjon`, `Avdeling` and `Seksjon`
- is a department whose `Divisjon` has no division in the file
- is a section whose `Divisjon` and `Avdeling` have no department in the file
- is under a section of a department directly under the directorate, such as
  a line with a `Seksjon` under KOM

## Responses

**`202 Accepted`**: the file is valid. `status` is `queued`, or `held` if it
has fewer than half as many units as ilag has active; an administrator then
has to confirm it. `units` doesn't count skipped lines, and counts the
directorate whether the file has it or ilag adds it.

```json
{
  "importRunId": 42,
  "status": "queued",
  "rows": 50,
  "units": 49,
  "statusUrl": "https://<ilag>/api/enheter/import/42"
}
```

**`400 Bad Request`**: the file has errors. All of them are listed.

```json
{
  "errors": [
    { "line": 3, "column": "Divisjon", "message": "No division in the file has the code «TDT»" },
    { "line": 7, "column": "SapKode", "message": "«10003276» is already on line 5" }
  ]
}
```

| Status | Meaning |
| --- | --- |
| `401` | The key is missing or wrong |
| `403` | The key belongs to a user that may not import |
| `413` | The file is larger than 5 MB |
| `415` | The body isn't `text/csv` |

### Status of an import

`GET https://<ilag>/api/enheter/import/<importRunId>`, with the same
`Authorization` header, returns the run's status:

| Status | Meaning |
| --- | --- |
| `queued` | Waiting to be applied, usually for a few seconds |
| `held` | Far fewer rows than ilag has active; waits for an administrator |
| `running` | Being applied |
| `succeeded` | Applied. The result says what changed |
| `failed` | Nothing changed. The run has an `error`, and is tried again up to three times |
| `superseded` | A newer file arrived before this one was applied |

A finished run also has its result:

```json
{
  "importRunId": 42,
  "status": "succeeded",
  "result": {
    "created": 2,
    "updated": 46,
    "deactivated": 1,
    "skipped": ["10013301"]
  }
}
```

Polling is optional. Administrators see the same in ilag's admin panel.

## Example script

[`Send-IlagImport.ps1`](Send-IlagImport.ps1) is a ready-made script for both
imports. It sends the file, waits until ilag has applied it and prints the
result, and lists every error when the file is refused:

```powershell
.\Send-IlagImport.ps1 -Kind units -Path C:\eksport\enheter.csv -BaseUrl https://<ilag>
```

It reads the key from `ILAG_API_KEY`, or asks for it. A file saved in
Windows-1252 («ANSI»), which ilag doesn't read, is sent converted to UTF-8.
The shortest version,
for a script of your own, is below. Both work in Windows PowerShell 5.1 and
PowerShell 7.

```powershell
$ErrorActionPreference = 'Stop'

$uri  = 'https://<ilag>/api/enheter/import'
$file = 'C:\eksport\enheter.csv'
$key  = $env:ILAG_API_KEY   # or read it from Windows Credential Manager

# Write the file as UTF-8. Windows PowerShell 5.1 otherwise writes ASCII,
# and æ, ø and å turn into question marks.
$units | Export-Csv -Path $file -NoTypeInformation -Encoding UTF8 -Delimiter ';'

try {
    # -InFile sends the file's bytes as they are. A string in -Body can be
    # re-encoded by Windows PowerShell 5.1.
    $result = Invoke-RestMethod -Method Post -Uri $uri `
        -Headers @{ Authorization = "brukere API-Key $key" } `
        -ContentType 'text/csv; charset=utf-8' `
        -InFile $file
    Write-Output "Accepted: import run $($result.importRunId), $($result.rows) units"
}
catch {
    # A 400 response lists every error in the file.
    Write-Error "ilag refused the file: $($_.ErrorDetails.Message)"
    exit 1
}
```
