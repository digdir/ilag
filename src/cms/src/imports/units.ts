import type { PayloadRequest } from 'payload'

import type { Unit } from '../payload-types'
import { columns, parseCsv, type ImportError } from './csv'
import { DIRECTORATE_NAME, DIRECTORATE_UNIT_ID, SKIPPED_UNIT_IDS, UNIT_LEVELS } from './settings'
import { idOf } from '../utils/ids'

// The unit file from SAP (docs/integrations/unit-import.md), with one column
// for each of ilag's levels below the directorate: Divisjon, Avdeling and
// Seksjon.

export type FileUnit = {
  externalUnitId: string
  name: string
  code: string | null
  level: Unit['level']
  // The parent's externalUnitId. Null for the directorate.
  parentId: string | null
}

export type UnitFile = { units: FileUnit[]; skipped: string[]; rows: number }

export type UnitsResult = {
  created: number
  updated: number
  deactivated: number
  skipped: string[]
}

const COLUMNS = {
  id: { name: 'SapKode', required: true },
  name: { name: 'Navn', required: true },
  division: { name: 'Divisjon', required: true },
  department: { name: 'Avdeling', required: true },
  section: { name: 'Seksjon', required: true },
} as const

// The order the levels are created in, so a parent always exists first.
const LEVELS: Unit['level'][] = ['directorate', 'division', 'support', 'authority', 'department', 'section']

// For comparing a code in a name with the code column, where SAP's codes have
// no æ, ø or å: «VØIA» in a name is the code «VOIA».
const plain = (code: string) =>
  code.toUpperCase().replace(/Æ/g, 'AE').replace(/Ø/g, 'O').replace(/Å/g, 'A')

// The name without the level and code ilag shows on their own: «Avdeling TDID
// - Data» is «Data», «Seksjon VITD IT-drift» is «IT-drift» and «Divisjon KI
// Norge» is «KI Norge». A code is removed when a dash follows it, or when it
// is the unit's code. A name that would be left empty is kept as it is.
export const unitName = (name: string, code: string | null): string => {
  const withoutLevel = name.replace(/^(divisjon|avdeling|seksjon)\s+/i, '')
  const dashed = withoutLevel.match(/^[A-ZÆØÅ0-9]+(?:\s+[-–]\s*|\s*[-–]\s+)(\S.*)$/)
  if (dashed) return dashed[1]!.trim()
  const [first, ...rest] = withoutLevel.split(/\s+/)
  if (code && rest.length > 0 && plain(first!) === plain(code)) return rest.join(' ')
  return withoutLevel || name
}

export const readUnitFile = (text: string): { errors: ImportError[] } | UnitFile => {
  const file = parseCsv(text)
  const { get, errors } = columns(file, COLUMNS)
  if (errors.length > 0) return { errors }

  type Line = FileUnit & { line: number; key: string }
  const lines: Line[] = []
  const skipped: string[] = []
  const firstLineOfId = new Map<string, number>()

  for (const row of file.rows) {
    const id = get(row, 'id')
    if (SKIPPED_UNIT_IDS.includes(id)) {
      skipped.push(id)
      continue
    }

    const name = get(row, 'name')
    const division = get(row, 'division')
    const department = get(row, 'department')
    const section = get(row, 'section')
    const isDirectorate = id === DIRECTORATE_UNIT_ID

    const missing = [
      ['id', id],
      ['name', name],
      ...(isDirectorate ? [] : [['division', division]]),
      // A section is in a department.
      ...(section ? [['department', department]] : []),
    ].filter(([, value]) => !value)
    for (const [key] of missing) {
      const column = COLUMNS[key as keyof typeof COLUMNS].name
      errors.push({ line: row.line, column, message: `«${column}» is empty` })
    }
    if (missing.length > 0) continue

    const seen = firstLineOfId.get(id)
    if (seen !== undefined) {
      errors.push({ line: row.line, column: COLUMNS.id.name, message: `«${id}» is already on line ${seen}` })
      continue
    }
    firstLineOfId.set(id, row.line)

    const level: Unit['level'] = isDirectorate
      ? 'directorate'
      : section
        ? 'section'
        : department
          ? 'department'
          : 'division'
    const code = level === 'directorate' ? null : level === 'section' ? section : level === 'department' ? department : division
    // What identifies the unit at its level, and is its children's parent key.
    const key = [division, department, section].filter(Boolean).join('/')
    lines.push({ line: row.line, externalUnitId: id, name: unitName(name, code), code, level, parentId: null, key })
  }

  // The file may leave the directorate out: ilag then adds it, with its ID and
  // name from the settings, so the divisions have it as their parent.
  if (!lines.some((l) => l.level === 'directorate')) {
    lines.unshift({
      line: file.headerLine,
      externalUnitId: DIRECTORATE_UNIT_ID,
      name: DIRECTORATE_NAME,
      code: null,
      level: 'directorate',
      parentId: null,
      key: '',
    })
  }

  const COLUMN_OF_LEVEL: Partial<Record<Unit['level'], string>> = {
    division: COLUMNS.division.name,
    department: COLUMNS.department.name,
    section: COLUMNS.section.name,
  }
  const byLevel = new Map(LEVELS.map((level) => [level, new Map<string, Line>()]))
  for (const l of lines) {
    if (l.level === 'directorate') continue
    const units = byLevel.get(l.level)!
    const other = units.get(l.key)
    if (other) {
      errors.push({
        line: l.line,
        column: COLUMN_OF_LEVEL[l.level],
        message: `«${l.code}» is already the code of line ${other.line}`,
      })
    } else {
      units.set(l.key, l)
    }
  }

  const parentKey = (key: string) => key.split('/').slice(0, -1).join('/')
  for (const l of lines) {
    if (l.level === 'division') l.parentId = DIRECTORATE_UNIT_ID
    if (l.level === 'department') {
      const parent = byLevel.get('division')!.get(parentKey(l.key))
      if (parent) l.parentId = parent.externalUnitId
      else
        errors.push({
          line: l.line,
          column: COLUMNS.division.name,
          message: `No division in the file has the code «${parentKey(l.key)}»`,
        })
    }
    if (l.level === 'section') {
      const [division, department] = l.key.split('/')
      const parent = byLevel.get('department')!.get(parentKey(l.key))
      if (parent) l.parentId = parent.externalUnitId
      else
        errors.push({
          line: l.line,
          column: COLUMNS.department.name,
          message: `No department in the file has the codes «${division}» and «${department}»`,
        })
    }
  }

  // A department directly under the director (UNIT_LEVELS) is a division in
  // the file, so what the file has as its departments are its sections, which
  // can have nothing under them.
  const asDepartment = new Set(
    lines.filter((l) => l.level === 'division' && UNIT_LEVELS[l.externalUnitId] === 'department').map((l) => l.externalUnitId),
  )
  const byId = new Map(lines.map((l) => [l.externalUnitId, l]))
  for (const l of lines) {
    const parent = l.level === 'section' && l.parentId ? byId.get(l.parentId) : undefined
    if (parent?.parentId && asDepartment.has(parent.parentId))
      errors.push({
        line: l.line,
        column: COLUMNS.section.name,
        message: `«${l.key.split('/')[0]}» is a department in ilag, so «${parent.code}» is a section, which can have no units under it`,
      })
  }

  if (errors.length > 0) return { errors: errors.sort((a, b) => a.line - b.line) }
  return {
    units: lines.map(({ externalUnitId, name, code, level, parentId }) => ({
      externalUnitId,
      name,
      code,
      // The structure above uses the levels from the file; units directly
      // under the directorate that aren't divisions, and the sections of a
      // department there, only get theirs here.
      level:
        level === 'division'
          ? (UNIT_LEVELS[externalUnitId] ?? level)
          : level === 'department' && parentId && asDepartment.has(parentId)
            ? 'section'
            : level,
      parentId,
    })),
    skipped,
    rows: file.rows.length,
  }
}

// Links every person's `units` and `location` from the IDs and code they came
// with, against the units and locations in ilag now, so a unit or location
// that arrives later is linked by the next import of either kind (ADR-0003,
// 8). The unit import calls it after applying its file.
export const linkPeople = async (req: PayloadRequest): Promise<void> => {
  const { payload } = req
  const [units, locations, people] = await Promise.all([
    payload.find({ collection: 'enheter', pagination: false, depth: 0, req }),
    payload.find({ collection: 'lokasjoner', pagination: false, depth: 0, req }),
    payload.find({ collection: 'personer', pagination: false, depth: 0, req }),
  ])
  const unitIdOf = new Map(units.docs.map((u) => [u.externalUnitId, u.id]))
  const locationIdOf = new Map(locations.docs.map((l) => [l.code, l.id]))

  for (const person of people.docs) {
    const wanted = (person.externalUnitIds ?? []).flatMap((id) => unitIdOf.get(id) ?? [])
    const current = (person.units ?? []).map(idOf)
    const location = locationIdOf.get(person.locationCode) ?? null
    if (wanted.join() !== current.join() || location !== idOf(person.location)) {
      await payload.update({ collection: 'personer', id: person.id, data: { units: wanted, location }, depth: 0, req })
    }
  }
}

// Applies a valid unit file. Runs inside the import's transaction.
export const applyUnits = async (file: UnitFile, req: PayloadRequest): Promise<UnitsResult> => {
  const { payload } = req
  const existing = await payload.find({ collection: 'enheter', pagination: false, depth: 0, req })
  const byExternalId = new Map(existing.docs.map((u) => [u.externalUnitId, u]))
  const idByUnitId = new Map<string, number>()
  const result: UnitsResult = { created: 0, updated: 0, deactivated: 0, skipped: file.skipped }

  const ordered = [...file.units].sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level))
  for (const unit of ordered) {
    const data = {
      externalUnitId: unit.externalUnitId,
      name: unit.name,
      code: unit.code,
      level: unit.level,
      parent: unit.parentId ? (idByUnitId.get(unit.parentId) ?? null) : null,
      active: true,
    }
    const found = byExternalId.get(unit.externalUnitId)
    const saved = found
      ? await payload.update({ collection: 'enheter', id: found.id, data, depth: 0, req })
      : // advisesAllOfDigdir is the administrator's to set: a new unit starts without it.
        await payload.create({ collection: 'enheter', data: { ...data, advisesAllOfDigdir: false }, depth: 0, req })
    idByUnitId.set(unit.externalUnitId, saved.id)
    result[found ? 'updated' : 'created']++
  }

  for (const unit of existing.docs) {
    if (unit.active && !idByUnitId.has(unit.externalUnitId)) {
      await payload.update({ collection: 'enheter', id: unit.id, data: { active: false }, depth: 0, req })
      result.deactivated++
    }
  }

  await linkPeople(req)
  return result
}
