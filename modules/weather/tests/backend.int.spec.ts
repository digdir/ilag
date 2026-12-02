import type { CoreContract } from '@ilag/contract'
import type { CollectionConfig, Payload, PayloadRequest } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { slug, weatherLocations } from '../backend/collection'

// The weather module's backend, an integrated module (ADR-0012, points 2, 5,
// 7 and 20). Run by the CMS's integration tests, against the core's
// assembled config with the module on. EXPERIMENT for ADR-0012.

process.env.ILAG_MODULES ||= 'weather'

let payload: Payload
const prefix = `int-weather-${Date.now()}`
const code = `${prefix}-OFFICE`.toUpperCase()
type AnyUser = { id: number | string; collection: 'brukere' } & Record<string, unknown>
let admin: AnyUser
let user: AnyUser

const as = (u: AnyUser) => ({ user: u, overrideAccess: false }) as const

describe('The weather module', () => {
  beforeAll(async () => {
    const { getPayload } = await import('payload')
    const config = (await import('@payload-config')).default
    payload = await getPayload({ config: await config })
    const make = async (who: string, roles: string[]) => ({
      ...(await payload.create({
        collection: 'brukere',
        data: { email: `${prefix}-${who}@example.com`, password: 'test-password', roles } as never,
      })),
      collection: 'brukere' as const,
    })
    admin = await make('admin', ['admin'])
    user = await make('user', [])
    await payload.create({ collection: 'lokasjoner', data: { code, name: 'Testkontoret' } })
  })

  afterAll(async () => {
    await payload.delete({ collection: slug, where: { locationCode: { equals: code } } })
    await payload.delete({ collection: 'lokasjoner', where: { code: { equals: code } } })
    await payload.delete({ collection: 'brukere', where: { email: { like: prefix } } })
  })

  it('keeps its data in a table of its own, with its prefix', () => {
    expect(payload.collections[slug].config.dbName).toBe('weather_locations')
  })

  it('lets an administrator place an office the core has, by its code', async () => {
    const place = await payload.create({ collection: slug, data: { locationCode: code, latitude: 60, longitude: 10 }, ...as(admin) })

    expect(place.locationCode).toBe(code)
  })

  it('refuses a code the core has no office with, asked through the contract', async () => {
    await expect(
      payload.create({ collection: slug, data: { locationCode: `${code}-NONE`, latitude: 60, longitude: 10 }, ...as(admin) }),
    ).rejects.toThrow(/lokasjonskode|Lokasjonskode|ingen lokasjon/i)
  })

  it('lets everyone signed in read the places, and only administrators change them', async () => {
    const { docs } = await payload.find({ collection: slug, where: { locationCode: { equals: code } }, ...as(user) })
    expect(docs).toHaveLength(1)

    await expect(
      payload.create({ collection: slug, data: { locationCode: code, latitude: 1, longitude: 1 }, ...as(user) }),
    ).rejects.toThrow()
  })

  describe('while off', () => {
    const contract = (() => ({})) as unknown as (req: PayloadRequest) => CoreContract
    const off: CollectionConfig = weatherLocations(false, contract)

    it('is hidden in the admin panel and closed to everyone', async () => {
      expect(off.admin?.hidden).toBe(true)
      for (const operation of ['read', 'create', 'update', 'delete'] as const) {
        const access = off.access?.[operation] as (args: unknown) => unknown
        expect(await access({ req: { user: admin } })).toBe(false)
      }
    })

    it('keeps the same table, so its data stays', () => {
      expect(off.dbName).toBe('weather_locations')
    })
  })
})
