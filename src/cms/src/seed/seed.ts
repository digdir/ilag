import { readFileSync } from 'fs'
import path from 'path'
import { isDeepStrictEqual } from 'util'

import type { CollectionSlug, GlobalSlug, Payload, RequiredDataFromCollectionSlug, Where } from 'payload'

import * as data from '../../scripts/seed-data'
import { PAGES } from '../collections/Pages'
import type { ImportError } from '../imports/csv'
import { readPeopleFile } from '../imports/people'
import { runImport } from '../imports/run'
import { readUnitFile } from '../imports/units'
import { idOf } from '../utils/ids'
import { partCollections, TEST_DATA_PARTS, withDependents, withNeeds } from './parts'

// The test data: `pnpm db:seed` on a developer machine (scripts/seed.ts), and
// the Testdata page in a test environment's admin panel (endpoints.ts).
// Units and people come from the files in scripts/seed-files/ and go through
// the import, as Ansattmottak's files do; the rest is in scripts/seed-data.ts.
// Records that already exist are left as they are, except that the files are
// imported again: each import is a full snapshot, so units and people not in
// the files are marked inactive.
//
// In a test environment the seed creates no users, imports units and people
// only while all of them are its own, and remembers what it created in
// Payload's key-value store. Clearing it deletes only those records, and
// keeps the ones edited since and the ones that records not from the seed
// still use.

export type Log = (line: string) => void

// An administrator to log in to the admin panel with.
export const ADMIN = { email: 'admin@example.com', password: 'ilag' }

// Relative to the CMS's folder, where the CLI, the dev server, the tests and
// the image all run; the Dockerfile copies the files there.
const file = (name: string) => readFileSync(path.join(process.cwd(), 'scripts', 'seed-files', name), 'utf-8')

// Stops the seed if a file has errors, which the import would refuse.
const valid = <F extends object>(name: string, read: { errors: ImportError[] } | F): F => {
  if (!('errors' in read)) return read
  const lines = read.errors.map(({ line, column, message }) => `  line ${line}, ${column}: ${message}`)
  throw new Error([`seed-files/${name} has errors:`, ...lines].join('\n'))
}

const readFiles = () => ({
  units: valid('enheter.csv', readUnitFile(file('enheter.csv'))),
  people: valid('personer.csv', readPeopleFile(file('personer.csv'))),
})

const findId = async (payload: Payload, collection: CollectionSlug, where: Where) => {
  const { docs } = await payload.find({ collection, where, limit: 1, depth: 0 })
  return docs[0]?.id
}

// Creates an import run for a file and applies it, the way the import job
// does, so the run shows in the admin panel.
const importFile = async (
  payload: Payload,
  kind: 'units' | 'people',
  text: string,
  rows: number,
  count: number,
  sender: number,
  log: Log,
  track?: (collection: CollectionSlug, id: number) => void,
) => {
  const collection = kind === 'units' ? 'enheter' : 'personer'
  const { totalDocs: activeBefore } = await payload.count({ collection, where: { active: { equals: true } } })
  const run = await payload.create({
    collection: 'importkjoringer',
    data: { kind, status: 'queued', sender, rows, count, activeBefore, file: text },
    context: { importInternal: true },
  })
  // What the import creates is the units or people that weren't there before.
  const before = track && (await payload.find({ collection, pagination: false, depth: 0, select: {} })).docs.map(({ id }) => id)
  await runImport(payload, run.id)
  if (track) {
    track('importkjoringer', run.id)
    const { docs } = await payload.find({ collection, where: { id: { not_in: before } }, pagination: false, depth: 0, select: {} })
    for (const { id } of docs) track(collection, id)
  }
  const done = await payload.findByID({ collection: 'importkjoringer', id: run.id, depth: 0 })
  log(`Imported ${collection}: ${JSON.stringify(done.result)}`)
  return run.id
}

// What a test environment's seed created, with its updatedAt then, to tell whether it has
// been edited since.
interface SeedRecord {
  collection: CollectionSlug
  id: number
  updatedAt: string
}

export const RECORDS_KEY = 'seed:test-data'

const readRecords = async (payload: Payload) =>
  (await payload.kv.get<{ records: SeedRecord[] }>(RECORDS_KEY))?.records ?? []

// Adds what a seed created to what earlier ones did, with updatedAt as
// it is now. Drafts count, so an edited draft of a mandate counts as an edit.
const saveRecords = async (payload: Payload, previous: SeedRecord[], createdIds: [CollectionSlug, number][]) => {
  const records = [...previous]
  for (const collection of new Set(createdIds.map(([c]) => c))) {
    const ids = createdIds.filter(([c]) => c === collection).map(([, id]) => id)
    const { docs } = await payload.find({ collection, where: { id: { in: ids } }, pagination: false, depth: 0, draft: true })
    for (const { id, updatedAt } of docs as { id: number; updatedAt: string }[]) records.push({ collection, id, updatedAt })
  }
  await payload.kv.set(RECORDS_KEY, { records })
}

interface SeedOptions {
  log?: Log
  // The parts of the test data to add (parts.ts), with what they need; all
  // of them by default.
  parts?: string[]
  // A test environment's seed, sent by this administrator.
  testEnvironment?: { sender: number; previous: SeedRecord[]; createdIds: [CollectionSlug, number][] }
}

export const seed = async (payload: Payload, { log = console.log, parts, testEnvironment }: SeedOptions = {}) => {
  const inTestEnvironment = Boolean(testEnvironment)
  const want = (part: string) => !parts || parts.includes(part)
  const previous = testEnvironment?.previous ?? []
  const files = readFiles()
  const created: Partial<Record<CollectionSlug, number>> = {}
  const count = (collection: CollectionSlug, id: number) => {
    created[collection] = (created[collection] ?? 0) + 1
    testEnvironment?.createdIds.push([collection, id])
  }

  let adminId = testEnvironment?.sender ?? (await findId(payload, 'brukere', { email: { equals: ADMIN.email } }))

  // Each import is a full snapshot that marks the units and people not in
  // the file inactive, so a test environment imports only while all of them
  // are its own.
  if (inTestEnvironment && want('enheter')) {
    for (const collection of ['enheter', 'personer'] as const) {
      const ours = previous.filter((r) => r.collection === collection).map((r) => r.id)
      const { totalDocs: others } = await payload.count({ collection, where: { id: { not_in: ours } } })
      if (others) throw new Error(`There are ${collection} the seed didn't create, which the import would mark inactive.`)
    }
  }
  if (!adminId) {
    adminId = (await payload.create({ collection: 'brukere', data: { ...ADMIN, roles: ['admin'] } })).id
    count('brukere', adminId)
  }

  for (const location of want('lokasjoner') ? data.locations : []) {
    if (!(await findId(payload, 'lokasjoner', { code: { equals: location.code } }))) {
      count('lokasjoner', (await payload.create({ collection: 'lokasjoner', data: location })).id)
    }
  }

  // Importing again updates the seed's own units and people, and the seed
  // then sets their leaders again. The ones nobody had edited still count as
  // unedited afterwards.
  const unedited: SeedRecord[] = []
  for (const collection of want('enheter') ? (['enheter', 'personer'] as const) : []) {
    const ours = previous.filter((r) => r.collection === collection)
    const { docs } = await payload.find({ collection, where: { id: { in: ours.map((r) => r.id) } }, pagination: false, depth: 0 })
    for (const record of ours) {
      if (docs.find((d) => d.id === record.id)?.updatedAt === record.updatedAt) unedited.push(record)
    }
  }
  const track = inTestEnvironment ? count : undefined
  if (want('enheter')) {
    await importFile(payload, 'units', file('enheter.csv'), files.units.rows, files.units.units.length, adminId, log, track)
    await importFile(payload, 'people', file('personer.csv'), files.people.rows, files.people.people.length, adminId, log, track)
  }

  const personIds = new Map<string, number>()
  const { docs: people } = await payload.find({
    collection: 'personer',
    where: { employeeNumber: { in: files.people.people.map((p) => p.employeeNumber) } },
    pagination: false,
    depth: 0,
  })
  for (const person of people) personIds.set(person.employeeNumber, person.id)

  // Unit leaders, which the file doesn't have. Leaders set by hand are kept.
  for (const { unit, person } of want('enheter') ? data.leaders : []) {
    const { docs } = await payload.find({
      collection: 'enheter',
      where: { externalUnitId: { equals: unit } },
      limit: 1,
      depth: 0,
    })
    if (docs[0] && !docs[0].leader) {
      await payload.update({ collection: 'enheter', id: docs[0].id, data: { leader: personIds.get(person) } })
    }
  }

  // Unit descriptions, which the file doesn't have either. Descriptions set by
  // hand are kept.
  for (const { unit, description } of want('enheter') ? data.unitDescriptions : []) {
    const { docs } = await payload.find({
      collection: 'enheter',
      where: { externalUnitId: { equals: unit } },
      limit: 1,
      depth: 0,
    })
    if (docs[0] && !docs[0].description) {
      await payload.update({ collection: 'enheter', id: docs[0].id, data: { description } })
    }
  }

  // Units that advise all of Digdir, which the file doesn't have either.
  if (want('enheter')) {
    await payload.update({
      collection: 'enheter',
      where: { externalUnitId: { in: data.advisesAllOfDigdir } },
      data: { advisesAllOfDigdir: true },
      depth: 0,
    })
  }

  const teamTypeIds = new Map<string, number>()
  for (const teamType of want('teamtyper') ? data.teamTypes : []) {
    let id = await findId(payload, 'teamtyper', { name: { equals: teamType.name } })
    if (!id) {
      id = (await payload.create({ collection: 'teamtyper', data: teamType })).id
      count('teamtyper', id)
    }
    teamTypeIds.set(teamType.name, id)
  }

  // The team type wizard's questions, leaves first, so each answer's
  // question exists when it is created.
  const questionIds = new Map<string, number>()
  for (const { key, answers, ...question } of want('teamtype-veiviser') ? data.wizardQuestions : []) {
    let id = await findId(payload, 'teamtype-veiviser', { title: { equals: question.title } })
    if (!id) {
      const data = {
        ...question,
        answers: answers.map(({ to, ...answer }) => ({
          ...answer,
          leadsTo: !to
            ? null
            : 'question' in to
              ? { relationTo: 'teamtype-veiviser' as const, value: questionIds.get(to.question)! }
              : { relationTo: 'teamtyper' as const, value: teamTypeIds.get(to.teamType)! },
        })),
      }
      id = (await payload.create({ collection: 'teamtype-veiviser', data })).id
      count('teamtype-veiviser', id)
    }
    questionIds.set(key, id)
  }

  const roleIds = new Map<string, number>()
  for (const role of want('roller') ? data.roles : []) {
    let id = await findId(payload, 'roller', { code: { equals: role.code } })
    // A role seeded before roles had codes gets its code.
    const uncoded = !inTestEnvironment && !id && (await findId(payload, 'roller', { name: { equals: role.name }, code: { exists: false } }))
    if (uncoded) {
      await payload.update({ collection: 'roller', id: uncoded, data: { code: role.code } })
      id = uncoded
    }
    if (!id) {
      const { teamTypes, ...fields } = role
      id = (
        await payload.create({
          collection: 'roller',
          data: { ...fields, teamTypes: teamTypes.map((name) => teamTypeIds.get(name)!) },
        })
      ).id
      count('roller', id)
    }
    roleIds.set(role.name, id)
  }

  const toolIds = new Map<string, number>()
  for (const { teamTypes, ...fields } of want('verktoy') ? data.tools : []) {
    const { responsible: employeeNumber, ...tool } = { responsible: undefined, ...fields }
    // Nobody when the people aren't there, such as in a test environment
    // without that part.
    const responsible = employeeNumber && personIds.get(employeeNumber)
    let id = await findId(payload, 'verktoy', { name: { equals: tool.name } })
    if (!id) {
      id = (
        await payload.create({
          collection: 'verktoy',
          data: {
            ...tool,
            resources: tool.resources.map((resource) => ({ ...resource })),
            teamTypes: teamTypes.map((name) => teamTypeIds.get(name)!),
            responsible,
          },
        })
      ).id
      count('verktoy', id)
    } else if (!inTestEnvironment && responsible) {
      // A database seeded before tools had someone responsible gets them;
      // anyone already chosen is kept.
      const existing = await payload.findByID({ collection: 'verktoy', id, depth: 0, select: { responsible: true } })
      if (!existing.responsible) {
        await payload.update({ collection: 'verktoy', id, data: { responsible } })
        log(`Added who is responsible for ${tool.name}`)
      }
    }
    toolIds.set(tool.name, id)
  }

  for (const principle of want('prinsipper') ? data.principles : []) {
    // The number is unique within the area, so a principle renamed by hand still counts.
    const where: Where = {
      or: [
        { title: { equals: principle.title } },
        { and: [{ area: { equals: principle.area } }, { number: { equals: principle.number } }] },
      ],
    }
    if (!(await findId(payload, 'prinsipper', where))) {
      count('prinsipper', (await payload.create({ collection: 'prinsipper', data: { ...principle } })).id)
    }
  }

  for (const concept of want('begreper') ? data.concepts : []) {
    if (!(await findId(payload, 'begreper', { name: { equals: concept.name } }))) {
      const { id } = await payload.create({ collection: 'begreper', data: { ...concept, sources: [...concept.sources], variants: [...concept.variants] } })
      count('begreper', id)
    }
  }

  for (const { members, teamType, userGroups, tools, links, ...team } of want('team') ? data.teams : []) {
    let teamId = await findId(payload, 'team', { name: { equals: team.name } })
    if (!teamId) {
      teamId = (
        await payload.create({
          collection: 'team',
          data: {
            ...team,
            teamType: teamTypeIds.get(teamType)!,
            userGroups: [...userGroups],
            tools: tools.map((name) => toolIds.get(name)!),
            links: [...links],
          } as RequiredDataFromCollectionSlug<'team'>,
        })
      ).id
      count('team', teamId)
    } else if (!inTestEnvironment) {
      // A database seeded before teams had links or user groups gets them;
      // what a team already has is kept.
      const existing = await payload.findByID({
        collection: 'team',
        id: teamId,
        depth: 0,
        select: { links: true, userGroups: true },
      })
      const added = {
        ...(!existing.links?.length && links.length && { links: [...links] }),
        ...(!existing.userGroups?.length && { userGroups: [...userGroups] }),
      }
      if (Object.keys(added).length) {
        await payload.update({ collection: 'team', id: teamId, data: added })
        log(`Added ${Object.keys(added).join(' and ')} to ${team.name}`)
      }
    }
    for (const member of want('teammedlemskap') ? members : []) {
      const person = personIds.get(member.person)!
      const exists = await findId(payload, 'teammedlemskap', {
        team: { equals: teamId },
        person: { equals: person },
      })
      if (!exists) {
        const { id } = await payload.create({
          collection: 'teammedlemskap',
          data: {
            team: teamId,
            person,
            roles: member.roles.map((name) => roleIds.get(name)!),
            contributesToTeamWith: 'contributesToTeamWith' in member ? member.contributesToTeamWith : null,
          },
        })
        count('teammedlemskap', id)
      }
    }
  }

  // Mandates, made through drafts and approval like in the admin panel. A
  // team or unit that already has a mandate keeps it.
  for (const { team, unit, approvedAt, draft, ...fields } of want('mandater') ? data.mandates : []) {
    const ownerId = team
      ? await findId(payload, 'team', { name: { equals: team } })
      : await findId(payload, 'enheter', { externalUnitId: { equals: unit } })
    if (!ownerId) continue
    const owner = team ? { team: ownerId } : { unit: ownerId }
    if (await findId(payload, 'mandater', team ? { team: { equals: ownerId } } : { unit: { equals: ownerId } })) continue
    const mandate = await payload.create({
      collection: 'mandater',
      data: { ...owner, ...fields } as RequiredDataFromCollectionSlug<'mandater'>,
      draft: true,
    })
    if (approvedAt) {
      await payload.update({
        collection: 'mandater',
        id: mandate.id,
        data: { _status: 'published', approvedAt: new Date(approvedAt).toISOString() },
      })
    }
    if (draft) {
      await payload.update({ collection: 'mandater', id: mandate.id, data: draft, draft: true })
    }
    count('mandater', mandate.id)
  }

  // An entry for every page (NF-15), with the intros and content owners in
  // the seed data. Deployed databases got theirs from the migration.
  for (const page of want('sider') ? PAGES : []) {
    const seeded = data.pages.find((p) => p.key === page.key)
    const employeeNumber = seeded && 'contentOwner' in seeded ? seeded.contentOwner : undefined
    // Nobody when the people aren't there, as for tools.
    const contentOwner = employeeNumber && personIds.get(employeeNumber)
    const id = await findId(payload, 'sider', { key: { equals: page.key } })
    if (!id) {
      const created = await payload.create({
        collection: 'sider',
        data: {
          key: page.key,
          title: page.label,
          intro: seeded && 'intro' in seeded ? seeded.intro : undefined,
          contentOwner,
        },
      })
      count('sider', created.id)
    } else if (!inTestEnvironment && contentOwner) {
      // Anyone already chosen is kept.
      const existing = await payload.findByID({ collection: 'sider', id, depth: 0, select: { contentOwner: true } })
      if (!existing.contentOwner) {
        await payload.update({ collection: 'sider', id, data: { contentOwner } })
        log(`Added the content owner of ${page.label}`)
      }
    }
  }

  // Users for some of the people, to try the admin panel as a team editor, a
  // redaktør or someone who may not edit, linked the way an Entra ID login
  // links them.
  for (const user of inTestEnvironment ? [] : data.users) {
    const { person, email } = user
    if (!(await findId(payload, 'brukere', { email: { equals: email } }))) {
      const { id } = await payload.create({
        collection: 'brukere',
        data: {
          email,
          password: ADMIN.password,
          person: personIds.get(person),
          roles: 'roles' in user ? [...user.roles] : undefined,
        },
      })
      count('brukere', id)
    }
  }

  // Sent as the reporter, so the collection's hook stores them as it does for
  // anyone who may be contacted.
  for (const item of want('tilbakemeldinger') ? data.feedback : []) {
    if (await findId(payload, 'tilbakemeldinger', { text: { equals: item.text } })) continue
    const team = 'team' in item ? await findId(payload, 'team', { name: { equals: item.team } }) : undefined
    const unit =
      'unit' in item ? await findId(payload, 'enheter', { externalUnitId: { equals: item.unit } }) : undefined
    const page = team ? `/organisering/team/${team}` : unit ? `/organisering/linjeorganisasjon/${unit}` : 'page' in item ? item.page : undefined
    const reporter =
      'reporter' in item
        ? (await payload.find({ collection: 'brukere', where: { email: { equals: item.reporter } } })).docs[0]
        : undefined
    const newTeam =
      'newTeam' in item
        ? {
            ...item.newTeam,
            owner: personIds.get(item.newTeam.owner)!,
            lead: personIds.get(item.newTeam.lead),
            members: item.newTeam.members.map((person) => personIds.get(person)!),
            teamType: await findId(payload, 'teamtyper', { name: { equals: item.newTeam.teamType } }),
            userGroups: [...item.newTeam.userGroups],
          }
        : undefined
    const newTool =
      'newTool' in item ? { ...item.newTool, responsible: personIds.get(item.newTool.responsible) } : undefined
    const { id } = await payload.create({
      collection: 'tilbakemeldinger',
      data: {
        category: item.category,
        subject: 'subject' in item ? item.subject : undefined,
        text: item.text,
        status: 'ny',
        page: page!,
        team,
        unit,
        newTeam,
        newTool,
        contactMe: Boolean(reporter),
      },
      user: reporter ? { ...reporter, collection: 'brukere' } : undefined,
    })
    if (item.status !== 'ny') await payload.update({ collection: 'tilbakemeldinger', id, data: { status: item.status } })
    count('tilbakemeldinger', id)
  }

  // A global can't be created or deleted, only filled in, and only while
  // nothing is there, not even a draft.
  for (const global of SEEDED_GLOBALS.filter((g) => want(g.slug))) {
    const state = await globalState(payload, global)
    if (state === 'empty') {
      await publishGlobal(payload, global.slug, (await global.withPeople?.(payload)) ?? global.data, adminId)
      log(`Filled in ${global.slug}`)
    } else if (state === 'edited') log(`Left ${global.slug} as it is: it has been edited`)
  }

  for (const record of unedited) {
    const doc = await payload.findByID({ collection: record.collection as 'enheter' | 'personer', id: record.id, depth: 0 })
    record.updatedAt = doc.updatedAt
  }

  return created
}

// Leaves out what Payload adds and what is empty, so that the global can be
// compared with the seed: the ids of array rows, and nulls, empty strings,
// empty arrays and empty groups.
const normalize = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    const items = value.map(normalize).filter((item) => item !== undefined)
    return items.length ? items : undefined
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value)
      .filter(([key]) => key !== 'id')
      .map(([key, item]) => [key, normalize(item)] as const)
      .filter(([, item]) => item !== undefined)
    return entries.length ? Object.fromEntries(entries) : undefined
  }
  return value === null || value === '' ? undefined : value
}

// The globals the seed fills in, with what it fills in. `content` picks out
// what counts when comparing a global with the seed; by default, the fields
// the seed fills in.
interface SeededGlobal {
  slug: GlobalSlug
  data: Record<string, unknown>
  content?: (key: string, value: unknown) => unknown
  // The same data with the people in it, who may not be there in a test
  // environment.
  withPeople?: (payload: Payload) => Promise<Record<string, unknown>>
}

const focusAreasWithPeople = async (payload: Payload) => ({
  ...data.focusAreas,
  areas: await Promise.all(
    data.focusAreas.areas.map(async (area) => ({
      ...area,
      responsible: await findId(payload, 'personer', { employeeNumber: { equals: area.responsible } }),
    })),
  ),
})

const SEEDED_GLOBALS: SeededGlobal[] = [
  {
    slug: 'styringsfundament',
    data: data.governanceFoundation,
    // Payload fills in the plan's default title even when nothing is saved,
    // and the seed uses the same title, so it doesn't count.
    content: (key, value) => {
      if (key !== 'plan' || !value || typeof value !== 'object') return value
      const { title: _title, ...plan } = value as Record<string, unknown>
      return plan
    },
  },
  { slug: 'forside', data: data.frontPage },
  { slug: 'portefoljestyring', data: data.portfolioManagement },
  {
    slug: 'innsatsomrader',
    data: { ...data.focusAreas, areas: data.focusAreas.areas.map(({ responsible: _responsible, ...area }) => area) },
    withPeople: focusAreasWithPeople,
  },
  { slug: 'personvernerklaering', data: data.privacyStatement },
  { slug: 'tilgjengelighetserklaering', data: data.accessibilityStatement },
]

// Publishes new content for a global. Its data type depends on which global
// it is, which TypeScript can't follow through the list above.
// Sent as `sender` when there are people in it: Payload checks the choice of a
// person in a global with the user's access, even in the Local API.
const publishGlobal = async (payload: Payload, slug: GlobalSlug, content: Record<string, unknown>, sender?: number) => {
  const user = sender ? await payload.findByID({ collection: 'brukere', id: sender, depth: 0 }) : undefined
  return payload.updateGlobal({
    slug,
    data: { ...content, _status: 'published' } as never,
    user: user && { ...user, collection: 'brukere' },
  })
}

// Whether a global's latest version, a draft included, is empty, still the
// seed's, or edited since. Only the fields the seed fills in count.
const globalState = async (payload: Payload, global: SeededGlobal): Promise<'empty' | 'seed' | 'edited'> => {
  const stored = { ...(await payload.findGlobal({ slug: global.slug, draft: true, depth: 0 })) } as Record<string, unknown>
  const pick = global.content ?? ((_key: string, value: unknown) => value)
  const content = (source: Record<string, unknown>) =>
    normalize(Object.fromEntries(Object.keys(global.data).map((key) => [key, pick(key, source[key])])))
  const current = content(stored)
  if (current === undefined) return 'empty'
  const seeded = [global.data, ...(global.withPeople ? [await global.withPeople(payload)] : [])]
  return seeded.some((source) => isDeepStrictEqual(current, content(source))) ? 'seed' : 'edited'
}

// Deletes what the seed creates, matched on the same keys: the memberships
// that point at seeded people from other teams, the import runs the seed's
// administrator sent, and the administrator.
export const removeSeed = async (payload: Payload, log: Log = console.log) => {
  const files = readFiles()
  const employeeNumbers = files.people.people.map((p) => p.employeeNumber)
  const unitIds = files.units.units.map((u) => u.externalUnitId)
  const deletes: [CollectionSlug, Where][] = [
    ['tilbakemeldinger', { text: { in: data.feedback.map((f) => f.text) } }],
    ['sider', { key: { in: PAGES.map((p) => p.key) } }],
    // Deleting a team deletes its memberships and its mandate.
    ['team', { name: { in: data.teams.map((t) => t.name) } }],
    ['mandater', { 'unit.externalUnitId': { in: unitIds } }],
    ['teammedlemskap', { 'person.employeeNumber': { in: employeeNumbers } }],
    ['verktoy', { name: { in: data.tools.map((t) => t.name) } }],
    ['prinsipper', { title: { in: data.principles.map((p) => p.title) } }],
    ['begreper', { name: { in: data.concepts.map((c) => c.name) } }],
    ['roller', { code: { in: data.roles.map((r) => r.code) } }],
    ['teamtype-veiviser', { title: { in: data.wizardQuestions.map((q) => q.title) } }],
    ['teamtyper', { name: { in: data.teamTypes.map((t) => t.name) } }],
    ['personer', { employeeNumber: { in: employeeNumbers } }],
    // Children before parents, so no unit is left pointing at a deleted one.
    ...(['section', 'department', 'support', 'authority', 'division', 'directorate'] as const).map(
      (level): [CollectionSlug, Where] => ['enheter', { externalUnitId: { in: unitIds }, level: { equals: level } }],
    ),
    ['lokasjoner', { code: { in: data.locations.map((l) => l.code) } }],
    ['importkjoringer', { 'sender.email': { equals: ADMIN.email } }],
    ['brukere', { email: { in: [ADMIN.email, ...data.users.map((u) => u.email)] } }],
  ]
  for (const [collection, where] of deletes) {
    const { docs, errors } = await payload.delete({ collection, where, trash: true })
    if (docs.length) log(`Deleted ${docs.length} from ${collection}`)
    for (const { message } of errors) log(`  ${collection}: ${message}`)
  }
  await emptyGlobals(payload, log)
}

// The same fields with nothing in them; a group keeps its fields, also inside
// another group, since Payload can't save a group that is null.
const emptied = (value: unknown): unknown => {
  if (Array.isArray(value)) return []
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, emptied(item)]))
  return null
}

// Empties every field of a global while its content is still the seed's,
// keeping the versions. Content an administrator has written is left as it is.
const emptyGlobals = async (payload: Payload, log: Log, slugs?: string[]) => {
  for (const global of SEEDED_GLOBALS.filter((g) => !slugs || slugs.includes(g.slug))) {
    const state = await globalState(payload, global)
    if (state === 'edited') log(`Left ${global.slug} as it is: it has been edited`)
    if (state !== 'seed') continue
    await publishGlobal(payload, global.slug, emptied(global.data) as Record<string, unknown>)
    log(`Emptied ${global.slug}`)
  }
}

// What a test environment's seed records, in the order to delete it: what points at a
// record before the record, and units below their parents first.
const CLEAR_ORDER: CollectionSlug[] = [
  'tilbakemeldinger',
  'sider',
  'teammedlemskap',
  'mandater',
  'team',
  'verktoy',
  'prinsipper',
  'begreper',
  'roller',
  'teamtype-veiviser',
  'teamtyper',
  'personer',
  'enheter',
  'lokasjoner',
  'importkjoringer',
]
const UNIT_LEVELS = ['section', 'department', 'support', 'authority', 'division', 'directorate']

// Kept while a record that isn't deleted points at them: deleting a team
// deletes its memberships and mandate, and the rest would lose the link.
const IN_USE: Partial<Record<CollectionSlug, [CollectionSlug, string][]>> = {
  team: [
    ['teammedlemskap', 'team'],
    ['mandater', 'team'],
  ],
  personer: [
    ['teammedlemskap', 'person'],
    ['verktoy', 'responsible'],
    ['sider', 'contentOwner'],
    ['tilbakemeldinger', 'newTeam.owner'],
    ['tilbakemeldinger', 'newTeam.lead'],
    ['tilbakemeldinger', 'newTeam.members'],
    ['tilbakemeldinger', 'newTool.responsible'],
  ],
  roller: [['teammedlemskap', 'roles']],
  teamtyper: [
    ['team', 'teamType'],
    ['tilbakemeldinger', 'newTeam.teamType'],
  ],
  verktoy: [['team', 'tools']],
  enheter: [
    ['enheter', 'parent'],
    ['personer', 'units'],
    ['mandater', 'unit'],
    ['tilbakemeldinger', 'unit'],
  ],
  lokasjoner: [['personer', 'location']],
}

// The people who are områdeansvarlig, in the published innsatsområder or a draft.
const focusAreaPeople = async (payload: Payload) => {
  const versions = await Promise.all(
    [false, true].map((draft) => payload.findGlobal({ slug: 'innsatsomrader', draft, depth: 0 })),
  )
  return new Set(versions.flatMap(({ areas }) => (areas ?? []).map((area) => idOf(area.responsible))))
}

// Deletes what a test environment's seeds created and nobody has touched
// since, in the parts chosen and the parts that need them; all of it by
// default. The records it keeps stay remembered, so a later clear can take
// them when they are no longer in use.
export const clearTestData = async (payload: Payload, log: Log = console.log, chosen?: string[]) => {
  const parts = chosen ? withDependents(chosen) : TEST_DATA_PARTS.map((p) => p.key)
  const collections = partCollections(parts)
  const records = await readRecords(payload)
  const kept: SeedRecord[] = records.filter((r) => !collections.includes(r.collection))
  const deleted: Partial<Record<CollectionSlug, number>> = {}
  // First, so the seed's own innsatsområder don't keep the people in them.
  await emptyGlobals(payload, log, parts)
  const responsible = await focusAreaPeople(payload)
  for (const collection of CLEAR_ORDER.filter((c) => collections.includes(c))) {
    const ours = records.filter((r) => r.collection === collection)
    if (!ours.length) continue
    const { docs } = await payload.find({
      collection,
      where: { id: { in: ours.map((r) => r.id) } },
      pagination: false,
      depth: 0,
      draft: true,
    })
    const found = (docs as { id: number; updatedAt: string; name?: string; title?: string; level?: string }[]).sort(
      (a, b) => UNIT_LEVELS.indexOf(a.level ?? '') - UNIT_LEVELS.indexOf(b.level ?? ''),
    )
    for (const doc of found) {
      const record = ours.find((r) => r.id === doc.id)!
      const keep = (reason: string) => {
        kept.push(record)
        log(`Kept ${collection} ${doc.name ?? doc.title ?? doc.id}: ${reason}`)
      }
      if (doc.updatedAt !== record.updatedAt) {
        keep('edited since it was seeded')
        continue
      }
      let usedBy: CollectionSlug | GlobalSlug | undefined
      if (collection === 'personer' && responsible.has(doc.id)) usedBy = 'innsatsomrader'
      for (const [other, field] of IN_USE[collection] ?? []) {
        if ((await payload.count({ collection: other, where: { [field]: { equals: doc.id } }, trash: true })).totalDocs) usedBy = other
      }
      if (usedBy) {
        keep(`still used in ${usedBy}`)
        continue
      }
      try {
        await payload.delete({ collection, id: doc.id })
        deleted[collection] = (deleted[collection] ?? 0) + 1
      } catch (error) {
        keep(`could not be deleted: ${(error instanceof Error ? error.message : String(error)).split('\n')[0]}`)
      }
    }
  }
  if (kept.length) await payload.kv.set(RECORDS_KEY, { records: kept })
  else await payload.kv.delete(RECORDS_KEY)
  const summary = Object.entries(deleted).map(([collection, n]) => `${n} ${collection}`)
  log(summary.length ? `Deleted ${summary.join(', ')}.` : 'Nothing to delete.')
  const keptHere = kept.filter((r) => collections.includes(r.collection)).length
  if (keptHere) log(`Kept ${keptHere} seeded records, listed above.`)
}

// Seeds the parts chosen of a test environment, with what they need, as this
// administrator, and remembers what it created, also when it stops halfway.
export const seedTestData = async (payload: Payload, sender: number, log: Log = console.log, chosen?: string[]) => {
  const previous = await readRecords(payload)
  const createdIds: [CollectionSlug, number][] = []
  const parts = chosen && withNeeds(chosen)
  try {
    return await seed(payload, { log, parts, testEnvironment: { sender, previous, createdIds } })
  } finally {
    await saveRecords(payload, previous, createdIds)
  }
}

// How many records the test environment's seeds have created that are still
// remembered, per collection.
export const countTestData = async (payload: Payload) => {
  const counts: Record<string, number> = {}
  for (const { collection } of await readRecords(payload)) counts[collection] = (counts[collection] ?? 0) + 1
  return counts
}

// Whether each seeded global is empty, still the seed's, or edited since.
export const testDataGlobals = async (payload: Payload) =>
  Object.fromEntries(await Promise.all(SEEDED_GLOBALS.map(async (g) => [g.slug, await globalState(payload, g)] as const)))
