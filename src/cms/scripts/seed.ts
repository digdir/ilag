import { readFileSync } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { isDeepStrictEqual } from 'util'

import { getPayload, type CollectionSlug, type GlobalSlug, type Payload, type RequiredDataFromCollectionSlug, type Where } from 'payload'
import config from '@payload-config'

import type { ImportError } from '../src/imports/csv'
import { readPeopleFile } from '../src/imports/people'
import { runImport } from '../src/imports/run'
import { readUnitFile } from '../src/imports/units'
import * as data from './seed-data'
import { enabledModules } from '../src/modules'

// Fills the database with test data: `pnpm db:seed`. Units and people come
// from the files in seed-files/ and go through the import, as Ansattmottak's
// files do; the rest is in seed-data.ts. Records that already exist are left
// as they are, except that the files are imported again: each import is a
// full snapshot, so units and people not in the files are marked inactive.
// `pnpm db:seed:reset` first deletes what the seed creates, then creates it
// again, and `pnpm db:seed:clear` only deletes it. They pass `reset` and
// `clear` without dashes, since `payload run` only hands the script arguments
// that aren't flags.

// An administrator to log in to the admin panel with.
const ADMIN = { email: 'admin@example.com', password: 'ilag' }

const dirname = path.dirname(fileURLToPath(import.meta.url))
const file = (name: string) => readFileSync(path.join(dirname, 'seed-files', name), 'utf-8')

// Stops the seed if a file has errors, which the import would refuse.
const valid = <F extends object>(name: string, read: { errors: ImportError[] } | F): F => {
  if (!('errors' in read)) return read
  console.error(`seed-files/${name} has errors:`)
  for (const { line, column, message } of read.errors) console.error(`  line ${line}, ${column}: ${message}`)
  process.exit(1)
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
const importFile = async (payload: Payload, kind: 'units' | 'people', text: string, rows: number, count: number, sender: number) => {
  const collection = kind === 'units' ? 'enheter' : 'personer'
  const { totalDocs: activeBefore } = await payload.count({ collection, where: { active: { equals: true } } })
  const run = await payload.create({
    collection: 'importkjoringer',
    data: { kind, status: 'queued', sender, rows, count, activeBefore, file: text },
    context: { importInternal: true },
  })
  await runImport(payload, run.id)
  const done = await payload.findByID({ collection: 'importkjoringer', id: run.id, depth: 0 })
  console.log(`Imported ${collection}: ${JSON.stringify(done.result)}`)
}

const seed = async (payload: Payload) => {
  const files = readFiles()
  const created: Partial<Record<CollectionSlug, number>> = {}
  const count = (collection: CollectionSlug) => (created[collection] = (created[collection] ?? 0) + 1)

  let adminId = await findId(payload, 'brukere', { email: { equals: ADMIN.email } })
  if (!adminId) {
    adminId = (await payload.create({ collection: 'brukere', data: { ...ADMIN, roles: ['admin'] } })).id
    count('brukere')
  }

  for (const location of data.locations) {
    if (!(await findId(payload, 'lokasjoner', { code: { equals: location.code } }))) {
      await payload.create({ collection: 'lokasjoner', data: location })
      count('lokasjoner')
    }
  }

  await importFile(payload, 'units', file('enheter.csv'), files.units.rows, files.units.units.length, adminId)
  await importFile(payload, 'people', file('personer.csv'), files.people.rows, files.people.people.length, adminId)

  const personIds = new Map<string, number>()
  const { docs: people } = await payload.find({
    collection: 'personer',
    where: { employeeNumber: { in: files.people.people.map((p) => p.employeeNumber) } },
    pagination: false,
    depth: 0,
  })
  for (const person of people) personIds.set(person.employeeNumber, person.id)

  // Unit leaders, which the file doesn't have. Leaders set by hand are kept.
  for (const { unit, person } of data.leaders) {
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
  for (const { unit, description } of data.unitDescriptions) {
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
  await payload.update({
    collection: 'enheter',
    where: { externalUnitId: { in: data.advisesAllOfDigdir } },
    data: { advisesAllOfDigdir: true },
    depth: 0,
  })

  const teamTypeIds = new Map<string, number>()
  for (const teamType of data.teamTypes) {
    let id = await findId(payload, 'teamtyper', { name: { equals: teamType.name } })
    if (!id) {
      id = (await payload.create({ collection: 'teamtyper', data: teamType })).id
      count('teamtyper')
    }
    teamTypeIds.set(teamType.name, id)
  }

  // The team type wizard's questions, leaves first, so each answer's
  // question exists when it is created.
  const questionIds = new Map<string, number>()
  for (const { key, answers, ...question } of data.wizardQuestions) {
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
      count('teamtype-veiviser')
    }
    questionIds.set(key, id)
  }

  const roleIds = new Map<string, number>()
  for (const role of data.roles) {
    let id = await findId(payload, 'roller', { code: { equals: role.code } })
    // A role seeded before roles had codes gets its code.
    const uncoded = !id && (await findId(payload, 'roller', { name: { equals: role.name }, code: { exists: false } }))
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
      count('roller')
    }
    roleIds.set(role.name, id)
  }

  const toolIds = new Map<string, number>()
  for (const { teamTypes, ...tool } of data.tools) {
    let id = await findId(payload, 'verktoy', { name: { equals: tool.name } })
    if (!id) {
      id = (
        await payload.create({
          collection: 'verktoy',
          data: {
            ...tool,
            resources: tool.resources.map((resource) => ({ ...resource })),
            teamTypes: teamTypes.map((name) => teamTypeIds.get(name)!),
          },
        })
      ).id
      count('verktoy')
    }
    toolIds.set(tool.name, id)
  }

  for (const principle of data.principles) {
    if (!(await findId(payload, 'prinsipper', { title: { equals: principle.title } }))) {
      await payload.create({ collection: 'prinsipper', data: { ...principle } })
      count('prinsipper')
    }
  }

  for (const concept of data.concepts) {
    if (!(await findId(payload, 'begreper', { name: { equals: concept.name } }))) {
      await payload.create({ collection: 'begreper', data: { ...concept, variants: [...concept.variants] } })
      count('begreper')
    }
  }

  for (const { members, teamType, tools, links, ...team } of data.teams) {
    let teamId = await findId(payload, 'team', { name: { equals: team.name } })
    if (!teamId) {
      teamId = (
        await payload.create({
          collection: 'team',
          data: {
            ...team,
            teamType: teamTypeIds.get(teamType)!,
            tools: tools.map((name) => toolIds.get(name)!),
            links: [...links],
          } as RequiredDataFromCollectionSlug<'team'>,
        })
      ).id
      count('team')
    } else if (links.length) {
      // A database seeded before teams had links gets them; links a team
      // already has are kept.
      const existing = await payload.findByID({ collection: 'team', id: teamId, depth: 0, select: { links: true } })
      if (!existing.links?.length) {
        await payload.update({ collection: 'team', id: teamId, data: { links: [...links] } })
        console.log(`Added links to ${team.name}`)
      }
    }
    for (const member of members) {
      const person = personIds.get(member.person)!
      const exists = await findId(payload, 'teammedlemskap', {
        team: { equals: teamId },
        person: { equals: person },
      })
      if (!exists) {
        await payload.create({
          collection: 'teammedlemskap',
          data: { team: teamId, person, roles: member.roles.map((name) => roleIds.get(name)!) },
        })
        count('teammedlemskap')
      }
    }
  }

  // Mandates, made through drafts and approval like in the admin panel. A
  // team or unit that already has a mandate keeps it.
  for (const { team, unit, approvedAt, draft, ...fields } of data.mandates) {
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
    count('mandater')
  }

  // Users for some of the people, to try the admin panel as a team editor, a
  // redaktør or someone who may not edit, linked the way an Entra ID login
  // links them.
  for (const user of data.users) {
    const { person, email } = user
    if (!(await findId(payload, 'brukere', { email: { equals: email } }))) {
      await payload.create({
        collection: 'brukere',
        data: {
          email,
          password: ADMIN.password,
          person: personIds.get(person),
          roles: 'roles' in user ? [...user.roles] : undefined,
        },
      })
      count('brukere')
    }
  }

  // Sent as the reporter, so the collection's hook stores them as it does for
  // anyone who may be contacted.
  for (const item of data.feedback) {
    if (await findId(payload, 'tilbakemeldinger', { text: { equals: item.text } })) continue
    const team = 'team' in item ? await findId(payload, 'team', { name: { equals: item.team } }) : undefined
    const unit =
      'unit' in item ? await findId(payload, 'enheter', { externalUnitId: { equals: item.unit } }) : undefined
    const page = team ? `/organisering/team/${team}` : unit ? `/organisering/linjeorganisasjon/${unit}` : 'page' in item ? item.page : undefined
    const reporter =
      'reporter' in item
        ? (await payload.find({ collection: 'brukere', where: { email: { equals: item.reporter } } })).docs[0]
        : undefined
    const { id } = await payload.create({
      collection: 'tilbakemeldinger',
      data: { category: item.category, text: item.text, status: 'ny', page: page!, team, unit, contactMe: Boolean(reporter) },
      user: reporter ? { ...reporter, collection: 'brukere' } : undefined,
    })
    if (item.status !== 'ny') await payload.update({ collection: 'tilbakemeldinger', id, data: { status: item.status } })
    count('tilbakemeldinger')
  }

  // Each module that is on seeds its own data, as the administrator (ADR-0012). EXPERIMENT.
  const admin = await payload.findByID({ collection: 'brukere', id: adminId, depth: 0 })
  for (const m of enabledModules()) await m.seed?.({ payload, user: { ...admin, collection: 'brukere' } })

  // A global can't be created or deleted, only filled in, and only while
  // nothing is there, not even a draft.
  for (const global of SEEDED_GLOBALS) {
    const state = await globalState(payload, global)
    if (state === 'empty') {
      await publishGlobal(payload, global.slug, global.data)
      console.log(`Filled in ${global.slug}`)
    } else if (state === 'edited') console.log(`Left ${global.slug} as it is: it has been edited`)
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
}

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
]

// Publishes new content for a global. Its data type depends on which global
// it is, which TypeScript can't follow through the list above.
const publishGlobal = (payload: Payload, slug: GlobalSlug, content: Record<string, unknown>) =>
  payload.updateGlobal({ slug, data: { ...content, _status: 'published' } as never })

// Whether a global's latest version, a draft included, is empty, still the
// seed's, or edited since. Only the fields the seed fills in count.
const globalState = async (payload: Payload, global: SeededGlobal): Promise<'empty' | 'seed' | 'edited'> => {
  const stored = { ...(await payload.findGlobal({ slug: global.slug, draft: true, depth: 0 })) } as Record<string, unknown>
  const pick = global.content ?? ((_key: string, value: unknown) => value)
  const content = (source: Record<string, unknown>) =>
    normalize(Object.fromEntries(Object.keys(global.data).map((key) => [key, pick(key, source[key])])))
  const current = content(stored)
  if (current === undefined) return 'empty'
  return isDeepStrictEqual(current, content(global.data)) ? 'seed' : 'edited'
}

// Deletes what the seed creates, matched on the same keys: the memberships
// that point at seeded people from other teams, the import runs the seed's
// administrator sent, and the administrator.
const removeSeed = async (payload: Payload) => {
  const files = readFiles()
  const employeeNumbers = files.people.people.map((p) => p.employeeNumber)
  const unitIds = files.units.units.map((u) => u.externalUnitId)
  // Modules first, while the administrator they delete as is still there.
  const admin = (await payload.find({ collection: 'brukere', where: { email: { equals: ADMIN.email } }, depth: 0 })).docs[0]
  if (admin) for (const m of enabledModules()) await m.unseed?.({ payload, user: { ...admin, collection: 'brukere' } })
  const deletes: [CollectionSlug, Where][] = [
    ['tilbakemeldinger', { text: { in: data.feedback.map((f) => f.text) } }],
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
    const { docs, errors } = await payload.delete({ collection, where })
    if (docs.length) console.log(`Deleted ${docs.length} from ${collection}`)
    for (const { message } of errors) console.error(`  ${collection}: ${message}`)
  }
  // Empties every field of a global while its content is still the seed's,
  // keeping the versions. Content an administrator has written is left as it is.
  for (const global of SEEDED_GLOBALS) {
    const state = await globalState(payload, global)
    if (state === 'edited') console.log(`Left ${global.slug} as it is: it has been edited`)
    if (state !== 'seed') continue
    const empty = Object.fromEntries(
      Object.entries(global.data).map(([key, value]) => [
        key,
        Array.isArray(value) ? [] : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).map((k) => [k, null])) : null,
      ]),
    )
    await publishGlobal(payload, global.slug, empty)
    console.log(`Emptied ${global.slug}`)
  }
}

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to seed: NODE_ENV is production.')
  process.exit(1)
}

const payload = await getPayload({ config })
const command = process.argv[2]

if (command === 'reset' || command === 'clear') await removeSeed(payload)

if (command !== 'clear') {
  const created = await seed(payload)
  const summary = Object.entries(created).map(([collection, n]) => `${n} ${collection}`)
  console.log(summary.length ? `Created ${summary.join(', ')}.` : 'Nothing else to create; the test data is already there.')
  console.log(`Log in to the admin panel as ${ADMIN.email} with the password «${ADMIN.password}».`)
  for (const { email, description } of data.users) console.log(`  ${email}: ${description}, same password.`)
}

await payload.destroy()
process.exit(0)
