// Puts unit mandates from a file into ilag as drafts (ADR-0013), matched to
// the units by name. Used by scripts/import-mandates.ts, which talks to an
// environment's REST API; the logic is here so it can be tested without one.
// How to run it is in README.md beside this file.

export type MandateText = {
  problem: string
  outcomes: string
  expectations: string
  collaboration: string
}

/** One mandate in the file, with the units it belongs to. */
export type FileMandate = MandateText & {
  /** The heading in the source, such as «Avdeling EU og regelverk». Matched by name unless `match` or `units` say otherwise. */
  title: string
  /** For a mandate shared by several units: which ones, by level and the start of their own or their parent's name. */
  match?: { level: UnitLevel; namePrefix?: string; parentNamePrefix?: string }
  /** The units' IDs from SAP (`externalUnitId`), when the names don't match. Replaces the match by name. */
  units?: string[]
  /** A remark in the source that isn't part of the mandate, such as «Felles mandat for …». Not imported. */
  note?: string
}

export type MandateFile = { source: string; mandates: FileMandate[] }

type UnitLevel = 'directorate' | 'division' | 'support' | 'authority' | 'department' | 'section'

export type ImportUnit = {
  id: number
  externalUnitId: string
  name: string
  level: UnitLevel
  parentName: string | null
}

// The level word a heading starts with.
const LEVEL_WORDS: Record<string, UnitLevel> = { divisjon: 'division', avdeling: 'department', seksjon: 'section' }
// A heading without a level word, such as «Tilsyn for digital inkludering», is a unit directly under the director.
const TOP_LEVELS: UnitLevel[] = ['division', 'support', 'authority', 'department']

const same = (a: string, b: string) => a.trim().replace(/\s+/g, ' ').toLowerCase() === b.trim().replace(/\s+/g, ' ').toLowerCase()
const startsWith = (name: string | null, prefix: string) => Boolean(name?.toLowerCase().startsWith(prefix.toLowerCase()))

/** The units a mandate in the file belongs to: by SAP ID, by its match rule, or by the name in its heading. */
export function unitsFor(mandate: FileMandate, units: ImportUnit[]): ImportUnit[] {
  if (mandate.units?.length) return units.filter((u) => mandate.units!.includes(u.externalUnitId))
  if (mandate.match) {
    const { level, namePrefix, parentNamePrefix } = mandate.match
    return units.filter(
      (u) =>
        u.level === level &&
        (!namePrefix || startsWith(u.name, namePrefix)) &&
        (!parentNamePrefix || startsWith(u.parentName, parentNamePrefix)),
    )
  }
  const [first, ...rest] = mandate.title.split(/\s+/)
  const level = LEVEL_WORDS[first!.toLowerCase()]
  const name = level ? rest.join(' ') : mandate.title
  return units.filter((u) => (level ? u.level === level : TOP_LEVELS.includes(u.level)) && same(u.name, name))
}

export type Match = { mandate: FileMandate; units: ImportUnit[] }

export type MatchReport = {
  matched: Match[]
  /** Mandates in the file with no unit. */
  unmatched: FileMandate[]
  /** Units that got more than one mandate from the file; none of them is imported for these. */
  conflicts: { unit: ImportUnit; titles: string[] }[]
  /** Active units below the directorate that get no mandate from the file. */
  withoutMandate: ImportUnit[]
}

export function matchMandates(file: MandateFile, units: ImportUnit[]): MatchReport {
  const all = file.mandates.map((mandate) => ({ mandate, units: unitsFor(mandate, units) }))
  const titles = new Map<number, string[]>()
  for (const { mandate, units: found } of all)
    for (const u of found) titles.set(u.id, [...(titles.get(u.id) ?? []), mandate.title])
  const conflicts = units
    .filter((u) => (titles.get(u.id)?.length ?? 0) > 1)
    .map((unit) => ({ unit, titles: titles.get(unit.id)! }))
  const conflicting = new Set(conflicts.map((c) => c.unit.id))
  return {
    matched: all
      .map(({ mandate, units: found }) => ({ mandate, units: found.filter((u) => !conflicting.has(u.id)) }))
      .filter((m) => m.units.length > 0),
    unmatched: all.filter((m) => m.units.length === 0).map((m) => m.mandate),
    conflicts,
    withoutMandate: units.filter((u) => u.level !== 'directorate' && !titles.has(u.id)),
  }
}

/** What the import needs from ilag. The script implements it with the REST API, the tests with the Local API. */
export type MandateClient = {
  /** The unit's mandate, if it has one, with its latest version: a draft or the approved one. */
  findMandate(unitId: number): Promise<{ id: number; latest: Partial<MandateText> & { publishDraft?: boolean | null } } | null>
  /** Creates the unit's mandate as a draft. */
  createDraft(unitId: number, data: MandateText & { publishDraft: boolean }): Promise<void>
  /** Saves a new draft of the mandate; the approved version, if any, stays as it is. */
  saveDraft(mandateId: number, data: MandateText & { publishDraft: boolean }): Promise<void>
}

export type Outcome = { unit: ImportUnit; title: string; action: 'created' | 'new draft' | 'unchanged' }

const FIELDS = ['problem', 'outcomes', 'expectations', 'collaboration'] as const

/**
 * Saves each matched mandate as a draft of its unit's mandate, shown in ilag
 * unless `publishDraft` is false. A unit without a mandate gets one; one with
 * a mandate gets a new draft on top, which leaves an approved version as it
 * is. A unit whose latest version already has the same text is left alone,
 * so running the import again changes nothing. With `dryRun` nothing is
 * saved.
 */
export async function importMandates(
  matches: Match[],
  client: MandateClient,
  { publishDraft = true, dryRun = false }: { publishDraft?: boolean; dryRun?: boolean } = {},
): Promise<Outcome[]> {
  const outcomes: Outcome[] = []
  for (const { mandate, units } of matches) {
    const text = Object.fromEntries(FIELDS.map((f) => [f, mandate[f]])) as MandateText
    for (const unit of units) {
      const existing = await client.findMandate(unit.id)
      if (!existing) {
        if (!dryRun) await client.createDraft(unit.id, { ...text, publishDraft })
        outcomes.push({ unit, title: mandate.title, action: 'created' })
      } else if (FIELDS.every((f) => existing.latest[f] === text[f]) && Boolean(existing.latest.publishDraft) === publishDraft) {
        outcomes.push({ unit, title: mandate.title, action: 'unchanged' })
      } else {
        if (!dryRun) await client.saveDraft(existing.id, { ...text, publishDraft })
        outcomes.push({ unit, title: mandate.title, action: 'new draft' })
      }
    }
  }
  return outcomes
}
