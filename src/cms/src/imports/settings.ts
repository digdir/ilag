// Settings for the files from the authoritative source. See
// docs/integrations/unit-import.md.

// The directorate, at the top of the organisation chart, recognised by its
// ID. The unit file may leave it out; the unit import then adds it with this
// ID and name.
export const DIRECTORATE_UNIT_ID = '10008925'
export const DIRECTORATE_NAME = 'Digitaliseringsdirektoratet'

// Units in SAP that aren't units in Digdir, such as BOD-ekstern, which groups
// contractors. The unit import skips them, and people in them get no unit.
export const SKIPPED_UNIT_IDS: readonly string[] = ['10013301']

// Units directly under the directorate that aren't divisions, though the
// file has them as divisions. The unit import gives them this level instead
// of «division»:
// - `authority`, a supervisory authority (tilsyn) such as Tilsyn for digital
//   inkludering, or `support`, a staff unit (stab). Their departments and
//   sections are found as under a division.
// - `department`, a department directly under the director, such as
//   Kommunikasjon. What the file has as its departments are its sections, and
//   nothing may be under them.
export const UNIT_LEVELS: Readonly<Record<string, 'support' | 'authority' | 'department'>> = {
  '10003925': 'department', // Kommunikasjon (KOM)
  '10004805': 'authority', // Tilsyn for digital inkludering (TDI)
}

// The largest file the import endpoints accept.
export const MAX_FILE_BYTES = 5 * 1024 * 1024

// A file with fewer units or people than this share of the active ones is
// held until an administrator confirms it, in case the file was cut off.
export const HOLD_BELOW_SHARE = 0.5

// How long the people files, which contain personal data, are kept on their
// import runs. Unit files are kept.
export const PEOPLE_FILE_RETENTION_DAYS = 90
