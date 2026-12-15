import { getPayload, type CollectionSlug, type Payload, type PayloadRequest, type RequiredDataFromCollectionSlug } from 'payload'
import config from '@/payload.config'

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'

import type { User } from '@/payload-types'
import { testDataEndpoints } from '@/seed/endpoints'
import { clearTestData, RECORDS_KEY, seedTestData } from '@/seed/seed'

// The test data in a test environment: who may add and remove it, what
// removing it keeps, and when adding it refuses. The whole seed runs in
// scripts/seed.ts and by hand; here the records it remembers are made up.

let payload: Payload
let admin: User
let user: User

const prefix = `int-testdata-${Date.now()}`
const quiet = () => {}

const [seedEndpoint] = testDataEndpoints
const request = (u: User | null) => ({ payload, user: u }) as unknown as PayloadRequest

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

  it('removes only what the seed created and nobody has changed or still uses', async () => {
    const location = await payload.create({ collection: 'lokasjoner', data: { code: `${prefix}-LEI`, name: 'Leikanger' } })
    const usedType = await payload.create({ collection: 'teamtyper', data: { name: `${prefix} Brukt type` } })
    const unusedType = await payload.create({ collection: 'teamtyper', data: { name: `${prefix} Ubrukt type` } })
    const role = await payload.create({ collection: 'roller', data: { name: `${prefix} Teammedlem` } })
    const editedRole = await payload.create({ collection: 'roller', data: { name: `${prefix} Redigert` } })
    const joined = await person(1, location.code)
    const alone = await person(2, location.code)
    const team = (name: string, teamType: number) =>
      payload.create({ collection: 'team', data: { name: `${prefix} ${name}`, teamType } as RequiredDataFromCollectionSlug<'team'> })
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
})
