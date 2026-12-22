import { getPayload, type CollectionSlug, type Payload, type PayloadRequest, type RequiredDataFromCollectionSlug } from 'payload'
import config from '@/payload.config'

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import type { User } from '@/payload-types'
import { testDataEndpoints, testDataRunFinished } from '@/seed/endpoints'
import { withDependents, withNeeds } from '@/seed/parts'
import { clearTestData, RECORDS_KEY, seedTestData } from '@/seed/seed'

// The test data in a test environment: who may add and remove it, what
// removing it keeps, and when adding it refuses. The whole seed runs in
// scripts/seed.ts and by hand; here the records it remembers are made up.

let payload: Payload
let admin: User
let user: User

const prefix = `int-testdata-${Date.now()}`
const quiet = () => {}

const [seedEndpoint, clearEndpoint, statusEndpoint] = testDataEndpoints
const request = (u: User | null, body?: unknown) =>
  ({ payload, user: u, json: async () => body }) as unknown as PayloadRequest

const person = (n: number, locationCode: string) =>
  payload.create({
    collection: 'personer',
    data: {
      firstName: 'Kari',
      lastName: `Nordmann ${n}`,
      email: `${prefix}-${n}@example.com`,
      externalId: `${prefix}-person-${n}`,
      employeeNumber: `${prefix}-${n}`,
      locationCode,
    } as RequiredDataFromCollectionSlug<'personer'>,
  })

// Remembers these records as the seed's, as they are now.
const remember = (docs: [CollectionSlug, { id: number; updatedAt: string }][]) =>
  payload.kv.set(RECORDS_KEY, { records: docs.map(([collection, { id, updatedAt }]) => ({ collection, id, updatedAt })) })

const exists = async (collection: CollectionSlug, id: number) =>
  (await payload.count({ collection, where: { id: { equals: id } } })).totalDocs === 1

describe('Test data', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    admin = await payload.create({
      collection: 'brukere',
      data: { email: `${prefix}-admin@example.com`, password: 'test-password', roles: ['admin'] },
    })
    user = await payload.create({
      collection: 'brukere',
      data: { email: `${prefix}@example.com`, password: 'test-password' },
    })
  })

  // Whatever the .env says.
  beforeEach(() => {
    delete process.env.TEST_DATA
  })

  afterEach(async () => {
    delete process.env.TEST_DATA
    await payload.kv.delete(RECORDS_KEY)
  })

  afterAll(async () => {
    await payload.delete({ collection: 'team', where: { name: { like: prefix } } })
    await payload.delete({ collection: 'roller', where: { name: { like: prefix } } })
    await payload.delete({ collection: 'teamtyper', where: { name: { like: prefix } } })
    await payload.delete({ collection: 'personer', where: { externalId: { like: prefix } } })
    await payload.delete({ collection: 'lokasjoner', where: { code: { like: prefix } } })
    await payload.delete({ collection: 'brukere', where: { email: { like: prefix } } })
  })

  it('exists only where TEST_DATA is on, and only for administrators', async () => {
    expect((await seedEndpoint.handler(request(admin))).status).toBe(404)
    process.env.TEST_DATA = 'on'
    expect((await seedEndpoint.handler(request(null))).status).toBe(401)
    expect((await seedEndpoint.handler(request(user))).status).toBe(403)
  })

  it('takes only parts it knows', async () => {
    process.env.TEST_DATA = 'on'
    expect((await seedEndpoint.handler(request(admin))).status).toBe(400)
    expect((await seedEndpoint.handler(request(admin, { parts: [] }))).status).toBe(400)
    expect((await seedEndpoint.handler(request(admin, { parts: ['brukere'] }))).status).toBe(400)
  })

  it('runs in the background and tells how it went', async () => {
    process.env.TEST_DATA = 'on'
    const started = await seedEndpoint.handler(request(admin, { parts: ['begreper'] }))
    expect(started.status).toBe(202)
    expect((await seedEndpoint.handler(request(admin, { parts: ['begreper'] }))).status).toBe(409)
    await testDataRunFinished()
    const status = async () => (await (await statusEndpoint.handler(request(admin))).json()).run
    expect(await status()).toMatchObject({ action: 'seed', parts: ['begreper'], status: 'done' })
    expect((await status()).log.at(-1)).toMatch(/^Created|^Nothing else/)

    expect((await clearEndpoint.handler(request(admin, { parts: ['begreper'] }))).status).toBe(202)
    await testDataRunFinished()
    expect(await status()).toMatchObject({ action: 'clear', status: 'done' })
    expect((await statusEndpoint.handler(request(user))).status).toBe(403)
  })

  it('NF-15: makes the pages that have no entry, and deletes them again', async () => {
    process.env.TEST_DATA = 'on'
    const find = async () => (await payload.find({ collection: 'sider', where: { key: { equals: 'prinsipper' } } })).docs[0]
    const existing = await find()
    if (existing) await payload.delete({ collection: 'sider', id: existing.id })

    try {
      await seedEndpoint.handler(request(admin, { parts: ['sider'] }))
      await testDataRunFinished()
      expect((await find())?.intro).toMatch(/^Grunnleggende prinsipper/)

      await clearEndpoint.handler(request(admin, { parts: ['sider'] }))
      await testDataRunFinished()
      expect(await find()).toBeUndefined()
    } finally {
      if (existing && !(await find())) {
        const { id: _id, ...data } = existing
        await payload.create({ collection: 'sider', data })
      }
    }
  })

  it('adds a part with what it needs, and removes it with what needs it', () => {
    expect(withNeeds(['teammedlemskap'])).toEqual(['team', 'teammedlemskap', 'teamtyper', 'verktoy', 'enheter', 'lokasjoner', 'roller'])
    expect(withNeeds(['begreper', 'forside'])).toEqual(['begreper', 'forside'])
    expect(withDependents(['lokasjoner'])).toEqual(['mandater', 'teammedlemskap', 'enheter', 'lokasjoner', 'tilbakemeldinger'])
    expect(withDependents(['verktoy'])).toEqual(['mandater', 'team', 'teammedlemskap', 'verktoy', 'tilbakemeldinger'])
  })

  it('removes only what the seed created and nobody has changed or still uses', async () => {
    const location = await payload.create({ collection: 'lokasjoner', data: { code: `${prefix}-LEI`, name: 'Leikanger' } })
    const usedType = await payload.create({ collection: 'teamtyper', data: { name: `${prefix} Brukt type` } })
    const unusedType = await payload.create({ collection: 'teamtyper', data: { name: `${prefix} Ubrukt type` } })
    const role = await payload.create({ collection: 'roller', data: { name: `${prefix} Teammedlem` } })
    const editedRole = await payload.create({ collection: 'roller', data: { name: `${prefix} Redigert` } })
    const joined = await person(1, location.code)
    const alone = await person(2, location.code)
    const team = (name: string, teamType: number) =>
      payload.create({ collection: 'team', data: { name: `${prefix} ${name}`, teamType, userGroups: ['interne' as const] } as RequiredDataFromCollectionSlug<'team'> })
    const withHandMember = await team('Med håndlagt medlem', usedType.id)
    const seededOnly = await team('Bare fra seed', unusedType.id)
    const membership = await payload.create({
      collection: 'teammedlemskap',
      data: { team: seededOnly.id, person: alone.id, roles: [role.id] },
    })
    await remember([
      ['teamtyper', usedType],
      ['teamtyper', unusedType],
      ['roller', role],
      ['roller', editedRole],
      ['personer', joined],
      ['personer', alone],
      ['team', withHandMember],
      ['team', seededOnly],
      ['teammedlemskap', membership],
    ])

    // What people do by hand afterwards.
    const handTeam = await team('Håndlagt', usedType.id)
    const handMembership = await payload.create({
      collection: 'teammedlemskap',
      data: { team: withHandMember.id, person: joined.id, roles: [role.id] },
    })
    await payload.update({ collection: 'roller', id: editedRole.id, data: { name: `${prefix} Redigert for hånd` } })

    const lines: string[] = []
    await clearTestData(payload, (line) => lines.push(line))

    for (const [collection, id] of [
      ['teamtyper', usedType.id],
      ['roller', editedRole.id],
      ['roller', role.id],
      ['personer', joined.id],
      ['team', withHandMember.id],
      ['team', handTeam.id],
      ['teammedlemskap', handMembership.id],
    ] as const) {
      expect(await exists(collection, id), `${collection} ${id} kept`).toBe(true)
    }
    for (const [collection, id] of [
      ['teamtyper', unusedType.id],
      ['personer', alone.id],
      ['team', seededOnly.id],
      ['teammedlemskap', membership.id],
    ] as const) {
      expect(await exists(collection, id), `${collection} ${id} deleted`).toBe(false)
    }
    expect(lines).toContain(`Kept roller ${prefix} Redigert for hånd: edited since it was seeded`)
    // The kept ones are remembered, for a later clear.
    const { records } = (await payload.kv.get<{ records: { id: number }[] }>(RECORDS_KEY))!
    expect(records.map((r) => r.id).sort()).toEqual([usedType.id, role.id, editedRole.id, joined.id, withHandMember.id].sort())
  })

  it('refuses to seed where there are people it did not create, before creating anything', async () => {
    const location = await payload.create({ collection: 'lokasjoner', data: { code: `${prefix}-OSL`, name: 'Oslo' } })
    await person(3, location.code)
    await expect(seedTestData(payload, admin.id, quiet)).rejects.toThrow("the seed didn't create")
    expect((await payload.kv.get<{ records: unknown[] }>(RECORDS_KEY))?.records).toEqual([])
  })

  it('adds and removes only the parts chosen', async () => {
    // People it didn't create don't matter when units and people aren't chosen.
    const location = await payload.create({ collection: 'lokasjoner', data: { code: `${prefix}-BGO`, name: 'Bergen' } })
    await person(4, location.code)
    const type = await payload.create({ collection: 'teamtyper', data: { name: `${prefix} Annen del` } })
    await remember([['teamtyper', type]])

    await seedTestData(payload, admin.id, quiet, ['begreper'])
    const seeded = (await payload.kv.get<{ records: { collection: string; id: number }[] }>(RECORDS_KEY))!.records
    expect(new Set(seeded.map((r) => r.collection))).toEqual(new Set(['teamtyper', 'begreper']))
    const concepts = seeded.filter((r) => r.collection === 'begreper').map((r) => r.id)

    await clearTestData(payload, quiet, ['begreper'])
    expect((await payload.count({ collection: 'begreper', where: { id: { in: concepts } } })).totalDocs).toBe(0)
    expect(await exists('teamtyper', type.id)).toBe(true)
    const { records } = (await payload.kv.get<{ records: { id: number }[] }>(RECORDS_KEY))!
    expect(records.map((r) => r.id)).toEqual([type.id])
  })

  it('IO-01: fills in the innsatsområder with who is responsible, and empties them again', async () => {
    const slug = 'innsatsomrader'
    await payload.updateGlobal({ slug, data: { intro: null, text: null, areas: [], _status: 'published' } })
    const location = await payload.create({ collection: 'lokasjoner', data: { code: `${prefix}-SVG`, name: 'Stavanger' } })
    // The first area's in the seed data.
    const kari = await person(5, location.code)
    await payload.update({ collection: 'personer', id: kari.id, data: { employeeNumber: '1009' } })

    await seedTestData(payload, admin.id, quiet, [slug])
    expect((await payload.findGlobal({ slug, depth: 0 })).areas?.[0].responsible).toBe(kari.id)

    await clearTestData(payload, quiet, [slug])
    expect((await payload.findGlobal({ slug, depth: 0 })).areas).toEqual([])
  })

  it('PS-02: empties a global with groups inside groups', async () => {
    const slug = 'portefoljestyring'
    await seedTestData(payload, admin.id, quiet, [slug])
    const lines: string[] = []
    await clearTestData(payload, (line) => lines.push(line), [slug])
    expect(lines).toContain(`Emptied ${slug}`)
  })

  it('IO-01: keeps a person who is responsible for an innsatsområde', async () => {
    const slug = 'innsatsomrader'
    const location = await payload.create({ collection: 'lokasjoner', data: { code: `${prefix}-TRD`, name: 'Trondheim' } })
    const responsible = await person(6, location.code)
    await payload.updateGlobal({
      slug,
      data: { areas: [{ name: prefix, responsible: responsible.id }], _status: 'published' },
      user: { ...admin, collection: 'brukere' },
    })
    await remember([['personer', responsible]])
    try {
      await clearTestData(payload, quiet)
      expect(await exists('personer', responsible.id)).toBe(true)
    } finally {
      await payload.updateGlobal({ slug, data: { areas: [], _status: 'published' } })
    }
  })
})
