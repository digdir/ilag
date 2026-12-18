import { authHeaders, PayloadSDKError, sdk, type Mandate, type Person, type Unit } from '@ilag/shared'

import type { MyUnit, OrgUnit, SubUnit, UnitDetail, UnitPerson } from '../../types/unit'
import { getMandateDraft, mandateFrom } from './mandates'

// The queries the line organisation pages use. Reads as the visitor, so
// Payload's access control decides what comes back.

/**
 * The organisation chart: the directorate with the active units under it,
 * each with its leader and how many people work there (LO-01). Null if there
 * is no directorate.
 */
export async function getOrgChart(cookie: string | null): Promise<OrgUnit | null> {
  const headers = authHeaders(cookie)
  const [{ docs: units }, { docs: people }] = await Promise.all([
    sdk.find(
      {
        collection: 'enheter',
        where: { active: { equals: true } },
        select: { name: true, code: true, level: true, parent: true, leader: true },
        populate: { personer: { fullName: true } },
        depth: 1,
        sort: 'name',
        pagination: false,
      },
      { headers },
    ),
    sdk.find(
      {
        collection: 'personer',
        where: { active: { equals: true } },
        select: { units: true },
        depth: 0,
        pagination: false,
      },
      { headers },
    ),
  ])
  return buildChart(units, people)
}

// The fields the queries above select.
type SelectedUnit = Pick<Unit, 'id' | 'name' | 'code' | 'level' | 'parent' | 'leader'>
type SelectedPerson = Pick<Person, 'id' | 'units'>

const idOf = (ref: number | { id: number } | null | undefined) =>
  ref == null ? null : typeof ref === 'object' ? ref.id : ref

/** The tree under the directorate, sorted by name at each level as the query returns them. */
export function buildChart(units: SelectedUnit[], people: SelectedPerson[]): OrgUnit | null {
  const childrenOf = new Map<number | null, SelectedUnit[]>()
  for (const unit of units) {
    const parent = idOf(unit.parent)
    childrenOf.set(parent, [...(childrenOf.get(parent) ?? []), unit])
  }
  // The people in each unit itself; a person can be in more than one.
  const peopleIn = new Map<number, Set<number>>()
  for (const person of people) {
    for (const unit of person.units ?? []) {
      const id = idOf(unit)!
      peopleIn.set(id, (peopleIn.get(id) ?? new Set()).add(person.id))
    }
  }

  // Also returns everyone in the subtree, so a person in two units under the
  // same division counts once there.
  const build = (unit: SelectedUnit, seen: Set<number>): [OrgUnit, Set<number>] => {
    seen.add(unit.id)
    const everyone = new Set(peopleIn.get(unit.id))
    const children = (childrenOf.get(unit.id) ?? [])
      .filter((child) => !seen.has(child.id))
      .map((child) => {
        const [node, inChild] = build(child, seen)
        inChild.forEach((id) => everyone.add(id))
        return node
      })
    const leader = typeof unit.leader === 'object' ? (unit.leader?.fullName ?? null) : null
    return [
      {
        id: unit.id,
        name: unit.name,
        code: unit.code || null,
        level: unit.level,
        leader,
        size: everyone.size,
        children,
      },
      everyone,
    ]
  }

  const root = units.find((u) => u.level === 'directorate' && idOf(u.parent) === null)
  return root ? build(root, new Set())[0] : null
}

/** The name of each level, as the unit page shows it. */
export const levelLabels: Record<Unit['level'], string> = {
  directorate: 'Direktorat',
  division: 'Divisjon',
  support: 'Stab',
  authority: 'Tilsyn',
  department: 'Avdeling',
  section: 'Seksjon',
}

// How many units above a unit the page fetches: each level of depth populates
// one more parent. The deepest unit today is a section, three below the
// directorate; the rest is room to grow.
const MAX_DEPTH = 5

// What the unit page shows of a person.
const contact = { fullName: true, title: true, email: true, mobile: true, active: true } as const

/**
 * One active unit with its leader, the active people who work in the unit
 * itself and the active units directly under it (LO-02), or null if it doesn't exist, is closed or the visitor may
 * not see it.
 */
export async function getUnit(id: string, cookie: string | null): Promise<UnitDetail | null> {
  if (!/^\d+$/.test(id)) return null
  const headers = authHeaders(cookie)
  try {
    const [unit, { docs: people }, { docs: children }, draft] = await Promise.all([
      sdk.findByID(
        {
          collection: 'enheter',
          id: Number(id),
          select: {
            name: true,
            code: true,
            level: true,
            description: true,
            parent: true,
            leader: true,
            advisesAllOfDigdir: true,
            active: true,
            // The join to the unit's mandate (LO-02), with its read access.
            mandate: true,
          },
          // The parent's own parent, and so on up to the directorate, for the
          // breadcrumbs.
          populate: { enheter: { name: true, parent: true }, personer: contact },
          depth: MAX_DEPTH,
        },
        { headers },
      ),
      sdk.find(
        {
          collection: 'personer',
          where: { units: { in: [Number(id)] }, active: { equals: true } },
          select: contact,
          depth: 0,
          pagination: false,
        },
        { headers },
      ),
      sdk.find(
        {
          collection: 'enheter',
          where: { parent: { equals: Number(id) }, active: { equals: true } },
          select: { name: true, code: true, level: true, leader: true },
          populate: { personer: { fullName: true, active: true } },
          depth: 1,
          sort: 'name',
          pagination: false,
        },
        { headers },
      ),
      // The latest draft of the mandate (TO-19), beside the approved one.
      getMandateDraft({ unit: Number(id) }, cookie),
    ])
    return unit.active ? toDetail(unit, people, children, draft) : null
  } catch (err) {
    if (err instanceof PayloadSDKError && err.status === 404) return null
    throw err
  }
}

// The fields the query above selects.
type SelectedContact = Pick<Person, 'id' | 'fullName' | 'title' | 'email' | 'mobile' | 'active'>
type SelectedChild = Pick<Unit, 'id' | 'name' | 'code' | 'level' | 'leader'>
type SelectedDetail = Pick<
  Unit,
  | 'id'
  | 'name'
  | 'code'
  | 'level'
  | 'description'
  | 'parent'
  | 'leader'
  | 'advisesAllOfDigdir'
  | 'active'
> &
  Partial<Pick<Unit, 'mandate'>>

const toPerson = ({ id, fullName, title, email, mobile }: SelectedContact): UnitPerson => ({
  id,
  name: fullName ?? '',
  title: title || null,
  email,
  mobile: mobile || null,
})

/** The unit page's shape: an inactive leader counts as none, and the leader is not among the employees. */
export function toDetail(
  unit: SelectedDetail,
  people: SelectedContact[],
  children: SelectedChild[] = [],
  draft: Mandate | null = null,
): UnitDetail {
  const leader =
    typeof unit.leader === 'object' && unit.leader?.active ? toPerson(unit.leader) : null
  // Follow the populated parents up to the directorate, or until one is not
  // populated (the visitor may not see it) or the chain loops.
  const ancestors: { id: number; name: string }[] = []
  const seen = new Set([unit.id])
  let above = unit.parent
  while (typeof above === 'object' && above && !seen.has(above.id)) {
    seen.add(above.id)
    ancestors.unshift({ id: above.id, name: above.name })
    above = above.parent
  }
  return {
    id: unit.id,
    name: unit.name,
    code: unit.code || null,
    level: unit.level,
    description: unit.description ?? null,
    ancestors,
    advisesAllOfDigdir: unit.advisesAllOfDigdir,
    mandate: mandateFrom(unit.mandate, draft),
    leader,
    employees: people
      .filter((p) => p.id !== leader?.id)
      .map(toPerson)
      .sort((a, b) => a.name.localeCompare(b.name, 'nb')),
    children: children.map(toSubUnit),
  }
}

const toSubUnit = ({ id, name, code, level, leader }: SelectedChild): SubUnit => ({
  id,
  name,
  code: code || null,
  level,
  leader: typeof leader === 'object' && leader?.active ? (leader.fullName ?? null) : null,
})

// What the front page needs of a unit.
const myUnitFields = { name: true, level: true, active: true } as const

/**
 * The visitor's units (FS-08): the units they belong to and the units they
 * lead. Empty without a person.
 */
export async function getMyUnits(personId: number | null, cookie: string | null): Promise<MyUnit[]> {
  if (personId === null) return []
  const headers = authHeaders(cookie)
  const [person, { docs: led }] = await Promise.all([
    sdk.findByID(
      {
        collection: 'personer',
        id: personId,
        select: { units: true },
        populate: { enheter: myUnitFields },
        depth: 1,
      },
      { headers },
    ),
    sdk.find(
      {
        collection: 'enheter',
        where: { leader: { equals: personId }, active: { equals: true } },
        select: myUnitFields,
        depth: 0,
        pagination: false,
      },
      { headers },
    ),
  ])
  return toMyUnits(person.units ?? [], led)
}

type SelectedMyUnit = Pick<Unit, 'id' | 'name' | 'level' | 'active'>

// The levels from the top, as levelLabels lists them.
const levelOrder = Object.keys(levelLabels)

/**
 * The active units the visitor belongs to or leads, each once, from the top
 * level down and by name. Not the units above them.
 */
export function toMyUnits(memberOf: (number | SelectedMyUnit)[], led: SelectedMyUnit[]): MyUnit[] {
  const leads = new Set(led.map((u) => u.id))
  const shown = new Map<number, MyUnit>()
  for (const unit of [...memberOf, ...led]) {
    if (typeof unit !== 'object' || !unit.active || shown.has(unit.id)) continue
    shown.set(unit.id, { id: unit.id, name: unit.name, level: unit.level, leads: leads.has(unit.id) })
  }
  return [...shown.values()].sort(
    (a, b) => levelOrder.indexOf(a.level) - levelOrder.indexOf(b.level) || a.name.localeCompare(b.name, 'nb'),
  )
}
