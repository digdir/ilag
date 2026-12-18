# Unit mandates from a file

`mandater-0.5.json` has the mandates for the divisions, departments and
sections in Digdir 2.0, version 0.5 from November 2026, as markdown in
ilag's four mandate fields. The text is as in the source document; only
line breaks, lists and bold are turned into markdown. Remarks outside the
four fields, such as «Felles mandat for avdelingene Utvikling og drift 1, 2
og 3», are in `note` and aren't imported.

`pnpm import-mandates` puts them into an ilag environment through its REST
API, as drafts that are shown in ilag (`publishDraft`, ADR-0013). Approving
a mandate is still done in the admin panel.

## Running it

```bash
# Shows which units each mandate matches, and what it would save.
ILAG_API_KEY=<key> pnpm import-mandates --url https://<the CMS>

# Saves.
ILAG_API_KEY=<key> pnpm import-mandates --url https://<the CMS> --apply
```

- **Where.** `--url` is the CMS's address, such as
  `https://ilag.tt02.dis.altinn.cloud`. A copied address that ends in
  `/admin` works too.
- **Who.** Only administrators work on unit mandates (ADR-0007). Give an
  administrator's API key in `ILAG_API_KEY` (Brukere → the user → «Enable API
  Key»), or the `payload-token` cookie from a browser where an administrator
  is logged in, in `ILAG_TOKEN`. Not on the command line, where it is kept in
  the shell's history.
- **`--hidden`** saves the drafts without showing them in ilag.
- **`--file <path>`** imports another file of the same shape.

## Matching

A mandate goes to the active unit with the same level and name, without
regard to case: «Avdeling EU og regelverk» to the department «EU og
regelverk». A heading without a level, such as «Tilsyn for digital
inkludering», matches a unit directly under the director. A mandate shared by
several units has a `match` rule instead, as the ones for utvikling og drift.
Each unit gets its own mandate.

The script lists the mandates that match no unit, and the units that get no
mandate. To choose the units yourself, add their IDs from SAP (`SapKode`) to
the mandate in the file:

```json
{ "title": "Avdeling arkitektur, informasjonsforvaltning og standardisering", "units": ["10009528"], ... }
```

In `mandater-0.5.json`, six mandates name their unit this way, as confirmed
against SAP's file for Digdir 2.0: Avdeling arkitektur, informasjonsforvaltning
og standardisering (SAIS), Seksjon produkt- og tjenesteoppfølging (PPOT),
Seksjon gevinstrealisering og styringsunderlag (PUON), Avdeling
teknologiutforsking og dataforvaltning (TTOD), Avdeling økonomi, innkjøp og
arkiv (VOIA) and Seksjon innkjøp, drift og arkiv (VIDA). Seksjon økonomi,
Seksjon mennesker og organisasjon and Seksjon virksomhetssikkerhet have no
unit in that file, and are not imported.

## Running it again

A unit without a mandate gets one, as a draft. A unit with a mandate gets a
new draft on top; an approved version stays as it is and is still the one
that counts. A unit whose latest version already has the same text is left
alone, so the script can be run again.
