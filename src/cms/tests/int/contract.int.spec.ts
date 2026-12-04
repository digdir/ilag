import type { CoreContract } from '@ilag/contract'
import { restContract } from '@ilag/contract/rest'
import { createLocalReq, getPayload, type Payload } from 'payload'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { contractEndpoints } from '@/contract/endpoints'
import { localContract } from '@/contract/local'
import config from '@/payload.config'
import type { User } from '@/payload-types'

// The core's contract with modules (ADR-0012, points 3 and 6). One suite runs
// against both implementations: the Local API, and REST through the
// endpoints the core publishes. EXPERIMENT for ADR-0012.

let payload: Payload
const users: Record<string, User> = {}
const prefix = `int-contract-${Date.now()}`.toUpperCase()
const codes = [`${prefix}-A`, `${prefix}-B`]
let conceptId: string

type Who = 'anonymous' | 'user' | 'member' | 'editor' | 'admin' | 'integration'
const userOf = (who: Who) => (who === 'anonymous' ? null : { ...users[who], collection: 'brukere' as const })

const viaLocalAPI = async (who: Who): Promise<CoreContract> =>
  localContract(await createLocalReq({ user: userOf(who) ?? undefined }, payload))

// Routes the REST client's requests to the core's endpoints, as the user the
// token names, without an HTTP server.
const viaREST = async (who: Who): Promise<CoreContract> => {
  vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
    const url = new URL(input)
    const token = new Headers(init?.headers).get('Authorization')?.replace(/^JWT /, '')
    const user = token ? userOf(token as Who) : null
    for (const endpoint of contractEndpoints) {
      const pattern = new RegExp(`^/api${endpoint.path.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`)
      const match = url.pathname.match(pattern)
      if (!match) continue
      const req = await createLocalReq({ user: user ?? undefined }, payload)
      req.routeParams = Object.fromEntries(Object.entries(match.groups ?? {}).map(([k, v]) => [k, decodeURIComponent(v)]))
      return endpoint.handler(req)
    }
    return new Response('Not found', { status: 404, statusText: 'Not Found' })
  })
  return restContract(who === 'anonymous' ? null : `payload-token=${who}`)
}

describe('The contract with modules', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    for (const [who, roles] of [
      // The administrator first: the first user in an empty database becomes one.
      ['admin', ['admin']],
      ['user', []],
      ['editor', ['editor']],
      ['integration', ['integration']],
    ] as const) {
      users[who] = await payload.create({
        collection: 'brukere',
        data: { email: `${prefix.toLowerCase()}-${who}@example.com`, password: 'test-password', roles: [...roles] },
      })
    }
    // A has coordinates, B has none.
    const officeA = await payload.create({
      collection: 'lokasjoner',
      data: { code: codes[0], name: `Kontor ${codes[0]}`, latitude: 60.5, longitude: 10.25 },
    })
    await payload.create({ collection: 'lokasjoner', data: { code: codes[1], name: `Kontor ${codes[1]}` } })
    conceptId = String(
      (await payload.create({ collection: 'begreper', data: { name: `${prefix} begrep`, definition: 'Til testen.', autoLink: false } })).id,
    )
    // A user whose own person belongs to office A.
    const person = await payload.create({
      collection: 'personer',
      data: {
        firstName: 'Kari',
        lastName: 'Kontrakt',
        email: `${prefix.toLowerCase()}-member@example.com`,
        externalId: `${prefix}-member`,
        employeeNumber: `${prefix}-member`,
        locationCode: codes[0],
        location: officeA.id,
        isEmployee: true,
        active: true,
      },
    })
    users.member = await payload.create({
      collection: 'brukere',
      data: { email: `${prefix.toLowerCase()}-member@example.com`, password: 'test-password', roles: [], person: person.id },
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  afterAll(async () => {
    await payload.delete({ collection: 'personer', where: { externalId: { equals: `${prefix}-member` } } })
    await payload.delete({ collection: 'lokasjoner', where: { code: { in: codes } } })
    await payload.delete({ collection: 'begreper', where: { name: { like: prefix } } })
    await payload.delete({ collection: 'brukere', where: { email: { like: prefix.toLowerCase() } } })
  })

  describe.each([
    ['the Local API', viaLocalAPI],
    ['REST', viaREST],
  ])('through %s', (_name, contractAs) => {
    it('says who the visitor is', async () => {
      expect(await (await contractAs('anonymous')).visitor()).toEqual({ signedIn: false, admin: false, editor: false, locationCode: null })
      expect(await (await contractAs('user')).visitor()).toEqual({ signedIn: true, admin: false, editor: false, locationCode: null })
      expect(await (await contractAs('editor')).visitor()).toEqual({ signedIn: true, admin: false, editor: true, locationCode: null })
      expect(await (await contractAs('admin')).visitor()).toEqual({ signedIn: true, admin: true, editor: true, locationCode: null })
      // The integration user may only call the import endpoints (ADR-0003).
      expect(await (await contractAs('integration')).visitor()).toEqual({ signedIn: false, admin: false, editor: false, locationCode: null })
    })

    it("gives the code of the visitor's own office, and nothing else about their person", async () => {
      expect(await (await contractAs('member')).visitor()).toEqual({ signedIn: true, admin: false, editor: false, locationCode: codes[0] })
    })

    it('gives the offices by code, name and where they are, and nothing about the people at them', async () => {
      const locations = await (await contractAs('user')).locations()

      const ours = locations.filter((l) => codes.includes(l.code))
      expect(ours).toEqual([
        { code: `${prefix}-A`, name: `Kontor ${prefix}-A`, latitude: 60.5, longitude: 10.25 },
        { code: `${prefix}-B`, name: `Kontor ${prefix}-B`, latitude: null, longitude: null },
      ])
      for (const location of locations) expect(Object.keys(location).sort()).toEqual(['code', 'latitude', 'longitude', 'name'])
    })

    it('finds one office by its code, and null for a code there is none with', async () => {
      const contract = await contractAs('user')

      expect(await contract.location(`${prefix}-A`)).toEqual({ code: `${prefix}-A`, name: `Kontor ${prefix}-A`, latitude: 60.5, longitude: 10.25 })
      expect(await contract.location(`${prefix}-NONE`)).toBeNull()
    })

    it('gives a visitor who is not signed in no offices', async () => {
      const contract = await contractAs('anonymous')

      expect(await contract.locations()).toEqual([])
      expect(await contract.location(`${prefix}-A`)).toBeNull()
    })

    it('gives named things by kind with their name and page, and nothing more', async () => {
      const concepts = await (await contractAs('user')).catalog('concept')

      expect(concepts).toContainEqual({ kind: 'concept', id: conceptId, title: `${prefix} begrep`, href: '/verktoy/begreper' })
      for (const item of concepts) expect(Object.keys(item).sort()).toEqual(['href', 'id', 'kind', 'title'])
    })

    it('finds one named thing by kind and ID, and null for an ID there is none with', async () => {
      const contract = await contractAs('user')

      expect(await contract.catalogItem('concept', conceptId)).toEqual({
        kind: 'concept',
        id: conceptId,
        title: `${prefix} begrep`,
        href: '/verktoy/begreper',
      })
      expect(await contract.catalogItem('concept', '999999999')).toBeNull()
      expect(await contract.catalogItem('concept', 'not-an-id')).toBeNull()
    })

    it('gives a visitor who is not signed in no named things', async () => {
      const contract = await contractAs('anonymous')

      expect(await contract.catalog('concept')).toEqual([])
      expect(await contract.catalogItem('concept', conceptId)).toBeNull()
    })
  })
})
